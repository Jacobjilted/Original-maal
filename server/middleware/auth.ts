import type { Request, Response, NextFunction } from 'express';
import { db } from '../db/database.ts';
import { verifySessionToken } from '../utils/security.ts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  phone: string;
  status: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  fullName: string;
  permissions: Record<
    string,
    { canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }
  >;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function loadUserWithPermissions(userId: string): AuthenticatedUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.phone, u.status, u.role_id,
              r.slug AS role_slug, r.name AS role_name,
              COALESCE(up.full_name, '') AS full_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        phone: string;
        status: string;
        role_id: string;
        role_slug: string;
        role_name: string;
        full_name: string;
      }
    | undefined;

  if (!row || row.status === 'suspended') {
    return null;
  }

  const permRows = db
    .prepare(
      `SELECT module, can_view, can_create, can_edit, can_delete
       FROM permissions
       WHERE role_id = ?`
    )
    .all(row.role_id) as Array<{
    module: string;
    can_view: number;
    can_create: number;
    can_edit: number;
    can_delete: number;
  }>;

  const permissions: AuthenticatedUser['permissions'] = {};
  for (const p of permRows) {
    permissions[p.module] = {
      canView: Boolean(p.can_view),
      canCreate: Boolean(p.can_create),
      canEdit: Boolean(p.can_edit),
      canDelete: Boolean(p.can_delete),
    };
  }

  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    status: row.status,
    roleId: row.role_id,
    roleSlug: row.role_slug,
    roleName: row.role_name,
    fullName: row.full_name,
    permissions,
  };
}

export function authenticateOptional(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const raw = header.slice(7).trim();
    const payload = verifySessionToken(raw);
    if (payload) {
      const user = loadUserWithPermissions(payload.sub);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  authenticateOptional(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }
    next();
  });
}

const ADMIN_ROLE_SLUGS = new Set([
  'super_admin',
  'store_manager',
  'product_manager',
  'order_manager',
  'content_manager',
  'customer_support',
]);

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.user || !ADMIN_ROLE_SLUGS.has(req.user.roleSlug)) {
      res.status(403).json({ error: 'Access denied. Staff role required.' });
      return;
    }
    next();
  });
}

export function requirePermission(
  moduleName: string,
  action: 'canView' | 'canCreate' | 'canEdit' | 'canDelete'
) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    requireAdmin(req, res, () => {
      if (!req.user) return;
      if (req.user.roleSlug === 'super_admin') {
        next();
        return;
      }
      const modPerm = req.user.permissions[moduleName];
      if (!modPerm || !modPerm[action]) {
        res.status(403).json({
          error: `Insufficient role permissions: '${req.user.roleName}' cannot perform this action on '${moduleName}'.`,
        });
        return;
      }
      next();
    });
  };
}
