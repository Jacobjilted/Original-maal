import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { SEOHead } from '../components/SEOHead';

const DEMO_CREDENTIAL_PRESETS = [
  {
    label: 'Super Admin',
    roleDesc: 'Full platform, RBAC, catalog, orders, CMS, analytics & payment gateway settings',
    email: 'admin@originalmaal.com',
    password: 'Admin@123',
    destination: '/admin',
  },
  {
    label: 'Store Manager',
    roleDesc: 'Catalog, inventory, coupons, orders, customers, analytics & store settings',
    email: 'manager@originalmaal.com',
    password: 'Manager@123',
    destination: '/admin',
  },
  {
    label: 'Content Manager',
    roleDesc: 'Visual Tiptap CMS, blog posts, static pages, media library & SEO metadata',
    email: 'editor@originalmaal.com',
    password: 'Editor@123',
    destination: '/admin/cms',
  },
  {
    label: 'Support Specialist',
    roleDesc: 'Customer support ticket inbox, order inspection & CRM notes',
    email: 'support@originalmaal.com',
    password: 'Support@123',
    destination: '/admin/support',
  },
  {
    label: 'Registered Customer',
    roleDesc: 'Customer portal with live orders, 7-step tracking, invoices & support threads',
    email: 'claire@example.com',
    password: 'Customer@123',
    destination: '/account',
  },
];

// ============================================================================
// 1. Sign In + Quick Role Switcher + Password Setup Link Request (/login)
// ============================================================================
export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { settings, loginWithToken, notify } = useStore();

  const redirectParam = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [generatedSetupLink, setGeneratedSetupLink] = useState<string | null>(null);

  const performLogin = async (targetEmail: string, targetPassword: string, fallbackRedirect?: string) => {
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      loginWithToken(res.token, res.user);
      notify(`Signed in as ${res.user.fullName || res.user.email}`, 'success', res.user.roleName);

      if (redirectParam) {
        navigate(redirectParam);
      } else if (fallbackRedirect) {
        navigate(fallbackRedirect);
      } else if (res.user.roleSlug !== 'customer') {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    } catch (err: any) {
      notify(err.message || 'Sign in failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  const handleRequestSetupLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotLoading(true);
    setGeneratedSetupLink(null);
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      notify(res.message || 'Password setup link dispatched', 'info');
      if (res.setupLink) {
        setGeneratedSetupLink(res.setupLink);
      }
    } catch (err: any) {
      notify(err.message || 'Could not generate setup link', 'error');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SEOHead title={`Sign In — ${settings.storeName}`} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Primary Login / Password Setup Request */}
        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#1B6B99] mb-1">Original Maal Customer &amp; Staff Access</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
              {showForgot ? 'Request Password Setup Link' : 'Sign In to Your Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {showForgot
                ? 'Checked out as a guest or forgot your password? Enter your order email to receive a secure one-time password setup link.'
                : 'Access your orders, live shipment tracking, printable tax invoices, support tickets, or staff console.'}
            </p>
          </div>

          {!showForgot ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#132235]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setShowForgot(true);
                    }}
                    className="text-xs font-medium text-[#1B6B99] hover:underline cursor-pointer"
                  >
                    Forgot or need post-checkout setup link?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2] text-[#132235] text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? 'Authenticating...' : 'Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-4 border-t border-[#D6E6F2] flex items-center justify-between text-xs text-slate-600">
                <span>Prefer to create an account before shopping?</span>
                <Link to="/register" className="font-semibold text-[#1B6B99] hover:underline">
                  Create Account
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRequestSetupLink} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1.5">Account or Checkout Email</label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Enter email used during checkout"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>

              <button
                type="submit"
                disabled={forgotLoading}
                className="w-full py-3 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                {forgotLoading ? 'Generating Secure Token...' : 'Send Secure Password Setup Link'}
              </button>

              {generatedSetupLink && (
                <div className="p-4 rounded-xl bg-[#D6E6F2]/55 border border-[#6EB8E1] space-y-2 text-xs text-[#132235]">
                  <div className="flex items-center gap-2 font-semibold">
                    <KeyRound className="w-4 h-4 text-[#1B6B99]" />
                    <span>One-Time Token Generated (Valid 2 Hours)</span>
                  </div>
                  <p className="text-slate-700">
                    No plain-text password was generated or transmitted. Follow the secure token link below to set your password:
                  </p>
                  <Link
                    to={generatedSetupLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#6EB8E1] text-[#132235] font-bold rounded-lg"
                  >
                    Open Password Setup Page
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="text-xs font-semibold text-slate-600 hover:text-[#132235] cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>

        {/* Right Column: One-Click Demo Role Access */}
        <div className="lg:col-span-6 bg-[#D6E6F2]/45 border border-[#D6E6F2] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1B6B99]">Seeded Evaluation Accounts (Demo)</p>
              <h2 className="font-display text-lg font-bold text-[#132235] mt-0.5">
                Instant One-Click Role Switcher
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Test RBAC permissions across Super Admin, Store Manager, CMS Editor, Support, and Customer Portal.
              </p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[#1B6B99] shrink-0" />
          </div>

          <div className="space-y-2.5">
            {DEMO_CREDENTIAL_PRESETS.map((preset) => (
              <div
                key={preset.email}
                className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#6EB8E1] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#132235]">{preset.label}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500 truncate">{preset.email}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{preset.roleDesc}</p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setEmail(preset.email);
                    setPassword(preset.password);
                    performLogin(preset.email, preset.password, preset.destination);
                  }}
                  className="px-3.5 py-2 text-xs font-bold bg-[#C8ABE6]/60 hover:bg-[#6EB8E1] text-[#132235] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Enter {preset.label}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. Optional Pre-Purchase Customer Registration (/register)
// ============================================================================
export function RegisterPage() {
  const navigate = useNavigate();
  const { settings, loginWithToken, notify } = useStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      loginWithToken(res.token, res.user);
      notify('Account created! Any past orders with this email are now linked.', 'success');
      navigate('/account');
    } catch (err: any) {
      notify(err.message || 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <SEOHead title={`Create Account — ${settings.storeName}`} />

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D6E6F2] text-[#1B6B99] flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#132235]">Create Customer Account</h1>
            <p className="text-xs text-slate-500 mt-1">
              Note: You can always shop and check out immediately as a guest—an account will be prepared automatically after your first order.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#132235] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Claire Vance"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#132235] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#132235] mb-1">Phone (Optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 315 5768121"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132235] mb-1">Choose Password (min. 6 characters)</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2] text-[#132235] text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Create Account & Open Portal'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-500 pt-2 border-t border-[#D6E6F2]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#1B6B99] hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// 3. Post-Checkout Account Activation & Password Reset (/activate-account, /reset-password)
// ============================================================================
export function ActivateAccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { settings, loginWithToken, notify } = useStore();

  const isReset = location.pathname.includes('reset-password');
  const token = searchParams.get('token') || '';
  const emailHint = searchParams.get('email') || '';

  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      notify('Missing security token in URL.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      notify('Passwords do not match.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isReset ? '/api/auth/reset-password' : '/api/auth/activate-account';
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ token, password, fullName: fullName.trim() || undefined }),
      });
      loginWithToken(res.token, res.user);
      notify('Password configured securely! Welcome to your Customer Portal.', 'success');
      navigate('/account');
    } catch (err: any) {
      notify(err.message || 'Token verification failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <SEOHead title={`Secure Password Setup — ${settings.storeName}`} />

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-[#1B6B99]">Zero Plain-Text Password Security</p>
            <h1 className="font-display text-2xl font-bold text-[#132235] mt-0.5">
              {isReset ? 'Reset Your Password' : 'Activate Your Customer Portal'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {emailHint ? (
                <>
                  Choose a password for <strong>{emailHint}</strong> to view your order history, live tracking, and tax invoices.
                </>
              ) : (
                'Choose a secure password to unlock your order history, live tracking, and support tickets.'
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isReset && (
            <div>
              <label className="block text-xs font-semibold text-[#132235] mb-1">Confirm Display Name (Optional)</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#132235] mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132235] mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !token}
            className="w-full py-3 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2] text-[#132235] text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            {submitting ? 'Activating Account...' : 'Save Password & Enter Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}
