import { Router } from 'express';
import { db } from '../db/database.ts';
import { authenticateOptional, type AuthRequest, loadUserWithPermissions, requireAuth } from '../middleware/auth.ts';
import { dispatchNotification } from '../services/integrations.ts';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  newId,
  signSessionToken,
  verifyPassword,
} from '../utils/security.ts';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = db.prepare(`SELECT id, status FROM users WHERE email = ?`).get(email) as
      | { id: string; status: string }
      | undefined;

    if (existing && existing.status !== 'pending_activation') {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const customerRole = db.prepare(`SELECT id FROM roles WHERE slug = 'customer'`).get() as { id: string };
    const passwordHash = hashPassword(password);
    let userId = existing?.id || newId();

    const tx = db.transaction(() => {
      if (existing) {
        db.prepare(
          `UPDATE users
           SET password_hash = ?, phone = COALESCE(NULLIF(?, ''), phone), status = 'active',
               activation_token_hash = NULL, activation_expires_at = NULL, last_login_at = datetime('now')
           WHERE id = ?`
        ).run(passwordHash, phone, userId);
        db.prepare(
          `UPDATE user_profiles SET full_name = COALESCE(NULLIF(?, ''), full_name), updated_at = datetime('now') WHERE user_id = ?`
        ).run(fullName, userId);
      } else {
        db.prepare(
          `INSERT INTO users (id, email, password_hash, phone, role_id, status, last_login_at)
           VALUES (?, ?, ?, ?, ?, 'active', datetime('now'))`
        ).run(userId, email, passwordHash, phone, customerRole.id);
        db.prepare(
          `INSERT INTO user_profiles (id, user_id, full_name) VALUES (?, ?, ?)`
        ).run(newId(), userId, fullName || email.split('@')[0]);
      }

      // Link any previous guest orders placed with the same email
      db.prepare(`UPDATE orders SET user_id = ? WHERE lower(customer_email) = ? AND user_id IS NULL`).run(userId, email);
    });
    tx();

    await dispatchNotification({
      audience: 'admin',
      type: 'customer_registered',
      title: 'New Customer Registered',
      body: `${fullName || email} (${email}) created a store account.`,
      linkUrl: '/admin/customers',
    });

    const user = loadUserWithPermissions(userId)!;
    const token = signSessionToken({ sub: user.id, email: user.email, roleSlug: user.roleSlug });
    res.status(201).json({ token, user });
  } catch (err: any) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

authRouter.post('/login', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT u.id, u.email, u.password_hash, u.status, r.slug AS role_slug
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE lower(u.email) = ?`
      )
      .get(email) as
      | { id: string; email: string; password_hash: string | null; status: string; role_slug: string }
      | undefined;

    if (!row) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (row.status === 'suspended') {
      res.status(403).json({ error: 'This account has been deactivated. Please contact customer support.' });
      return;
    }

    if (row.status === 'pending_activation' || !row.password_hash) {
      res.status(403).json({
        error: 'Your account was created at checkout and awaits password setup. Use your activation link or request a password setup link below.',
      });
      return;
    }

    if (!verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(row.id);
    const user = loadUserWithPermissions(row.id)!;
    const token = signSessionToken({ sub: user.id, email: user.email, roleSlug: user.roleSlug });
    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

authRouter.get('/me', requireAuth, (req: AuthRequest, res) => {
  const profile = db
    .prepare(
      `SELECT full_name, avatar_url, default_billing_address, default_shipping_address, total_spent, orders_count
       FROM user_profiles WHERE user_id = ?`
    )
    .get(req.user!.id) as any;

  res.json({
    user: req.user,
    profile: profile
      ? {
          fullName: profile.full_name,
          avatarUrl: profile.avatar_url,
          defaultBillingAddress: JSON.parse(profile.default_billing_address || '{}'),
          defaultShippingAddress: JSON.parse(profile.default_shipping_address || '{}'),
          totalSpent: Number(profile.total_spent || 0),
          ordersCount: Number(profile.orders_count || 0),
        }
      : null,
  });
});

// Post-purchase secure account activation & password setup (no plain-text passwords ever emailed)
authRouter.post('/activate-account', (req, res) => {
  try {
    const rawToken = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();

    if (!rawToken || password.length < 6) {
      res.status(400).json({ error: 'Valid activation token and a password of at least 6 characters are required.' });
      return;
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const userRow = db
      .prepare(
        `SELECT id, email, activation_expires_at FROM users
         WHERE activation_token_hash = ?`
      )
      .get(tokenHash) as { id: string; email: string; activation_expires_at: string | null } | undefined;

    if (!userRow) {
      res.status(400).json({ error: 'Activation link is invalid or has already been used.' });
      return;
    }

    if (userRow.activation_expires_at && new Date(userRow.activation_expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Activation link has expired. Please request a fresh password setup link.' });
      return;
    }

    const pwdHash = hashPassword(password);
    db.prepare(
      `UPDATE users
       SET password_hash = ?, status = 'active', activation_token_hash = NULL, activation_expires_at = NULL, last_login_at = datetime('now')
       WHERE id = ?`
    ).run(pwdHash, userRow.id);

    if (fullName) {
      db.prepare(`UPDATE user_profiles SET full_name = ?, updated_at = datetime('now') WHERE user_id = ?`).run(
        fullName,
        userRow.id
      );
    }

    const user = loadUserWithPermissions(userRow.id)!;
    const sessionToken = signSessionToken({ sub: user.id, email: user.email, roleSlug: user.roleSlug });
    res.json({ token: sessionToken, user });
  } catch (err) {
    console.error('Activate account error:', err);
    res.status(500).json({ error: 'Failed to activate account.' });
  }
});

authRouter.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const userRow = db.prepare(`SELECT id, email FROM users WHERE lower(email) = ?`).get(email) as
      | { id: string; email: string }
      | undefined;

    if (!userRow) {
      // Do not leak email existence
      res.json({ message: 'If an account matches that email, a secure password setup link has been dispatched.' });
      return;
    }

    const { rawToken, tokenHash } = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    db.prepare(`UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?`).run(
      tokenHash,
      expiresAt,
      userRow.id
    );

    const resetPath = `/reset-password?token=${rawToken}`;
    await dispatchNotification({
      recipientUserId: userRow.id,
      audience: 'customer',
      type: 'password_reset',
      title: 'Password Setup / Reset Link Requested',
      body: `Use your secure password reset link within 2 hours: ${resetPath}`,
      linkUrl: resetPath,
      customerEmail: userRow.email,
    });

    res.json({
      message: 'Secure password setup link generated and sent.',
      setupLink: resetPath,
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

authRouter.post('/reset-password', (req, res) => {
  try {
    const rawToken = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');

    if (!rawToken || password.length < 6) {
      res.status(400).json({ error: 'Valid reset token and a password of at least 6 characters are required.' });
      return;
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const userRow = db
      .prepare(`SELECT id, reset_expires_at FROM users WHERE reset_token_hash = ?`)
      .get(tokenHash) as { id: string; reset_expires_at: string | null } | undefined;

    if (!userRow || (userRow.reset_expires_at && new Date(userRow.reset_expires_at).getTime() < Date.now())) {
      res.status(400).json({ error: 'Reset link is invalid or expired.' });
      return;
    }

    db.prepare(
      `UPDATE users
       SET password_hash = ?, status = 'active', reset_token_hash = NULL, reset_expires_at = NULL, last_login_at = datetime('now')
       WHERE id = ?`
    ).run(hashPassword(password), userRow.id);

    const user = loadUserWithPermissions(userRow.id)!;
    const token = signSessionToken({ sub: user.id, email: user.email, roleSlug: user.roleSlug });
    res.json({ token, user });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

authRouter.get('/demo-accounts', authenticateOptional, (_req, res) => {
  const demoUsers = db
    .prepare(
      `SELECT u.email, r.name AS role_name, r.slug AS role_slug, COALESCE(up.full_name, '') AS full_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE u.is_demo = 1 AND u.status = 'active'
       ORDER BY r.slug ASC`
    )
    .all();
  res.json({ demoUsers });
});
