import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Mail, MessageCircle, UserPlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, buildWhatsAppChatUrl } from '../lib/api';
import { SEOHead } from '../components/SEOHead';

// ============================================================================
// 1. Sign In + Password Recovery Request (/login)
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
  const [forgotSent, setForgotSent] = useState(false);

  const supportWhatsAppUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName} Support! I need assistance with my store account.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      loginWithToken(res.token, res.user);
      notify(`Signed in as ${res.user.fullName || res.user.email}`, 'success', res.user.roleName);

      if (redirectParam) {
        navigate(redirectParam);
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

  const handleRequestSetupLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotLoading(true);
    setForgotSent(false);
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      setForgotSent(true);
      notify(res.message || 'If an account matches that email, reset instructions have been sent.', 'info');
    } catch (err: any) {
      notify(err.message || 'Could not process password recovery request', 'error');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
      <SEOHead title={`Sign In — ${settings.storeName}`} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left Column: Primary Sign In / Password Recovery */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#1B6B99] mb-1">{settings.storeName} Account Portal</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
              {showForgot ? 'Reset Your Password' : 'Sign In to Your Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {showForgot
                ? 'Enter the email address associated with your account or recent order to request password reset instructions.'
                : 'Sign in with your registered email and password to view orders, shipment updates, invoices, or your authorized workspace.'}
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
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label className="text-xs font-semibold text-[#132235]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotSent(false);
                      setShowForgot(true);
                    }}
                    className="text-xs font-medium text-[#1B6B99] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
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

              <div className="pt-4 border-t border-[#D6E6F2] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>New to {settings.storeName}?</span>
                <Link to="/register" className="font-semibold text-[#1B6B99] hover:underline">
                  Create Customer Account
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRequestSetupLink} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1.5">Registered Email Address</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Enter your account email"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>

              <button
                type="submit"
                disabled={forgotLoading}
                className="w-full py-3 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                {forgotLoading ? 'Submitting Request...' : 'Send Password Reset Instructions'}
              </button>

              {forgotSent && (
                <div className="p-4 rounded-xl bg-[#D6E6F2]/45 border border-[#D6E6F2] space-y-1.5 text-xs text-[#132235]">
                  <p className="font-semibold">Password recovery request received</p>
                  <p className="text-slate-600 leading-relaxed">
                    If an account is registered with <strong>{forgotEmail}</strong>, reset instructions have been dispatched to your inbox. For immediate assistance, contact our support team on WhatsApp at {settings.contactPhone}.
                  </p>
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

        {/* Right Column: Customer Account Benefits & Guest Order Lookup */}
        <div className="lg:col-span-5 bg-[#D6E6F2]/40 border border-[#D6E6F2] rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#1B6B99]">Customer Benefits</p>
            <h2 className="font-display text-xl font-bold text-[#132235]">
              Everything in One Place
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Manage your {settings.storeName} purchases, warranty records, and delivery updates from any device.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#D6E6F2] text-xs">
            <div>
              <p className="font-semibold text-[#132235]">01. Live Courier &amp; Dispatch Updates</p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                Follow every order stage from serial verification and packing to doorstep Cash on Delivery or courier handoff.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#132235]">02. Printable Invoices &amp; Order History</p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                Download itemized invoices for genuine AirPods, Bluetooth headphones, speakers, power banks, and original adapters.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#132235]">03. Direct Warranty &amp; Support Desk</p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                Open priority support threads linked directly to your order number for fast assistance.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D6E6F2] space-y-3">
            <p className="text-xs text-slate-600">
              Checked out without creating a password? You can still check your parcel status anytime with your order number.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/track-order"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#FFFFFF] hover:bg-[#6EB8E1] text-[#132235] border border-[#D6E6F2] rounded-xl transition-colors"
              >
                Track an Order
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              {supportWhatsAppUrl && (
                <a
                  href={supportWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#132235] hover:bg-[#C8ABE6]/50 rounded-xl transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#1B6B99]" />
                  WhatsApp Support
                </a>
              )}
            </div>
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
    <div className="max-w-lg mx-auto px-4 py-8 sm:py-12">
      <SEOHead title={`Create Account — ${settings.storeName}`} />

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 sm:p-8 space-y-6">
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
              placeholder="Your Full Name"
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
    <div className="max-w-md mx-auto px-4 py-8 sm:py-14">
      <SEOHead title={`Secure Password Setup — ${settings.storeName}`} />

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-[#1B6B99]">Account Security</p>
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
