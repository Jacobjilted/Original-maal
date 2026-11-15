import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  CheckCheck,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  Settings,
  Shield,
  ShoppingCart,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { apiFetch } from '../../lib/api';
import { BrandLogo, SEOHead } from '../../components/SEOHead';
import { ToastViewport } from '../../components/StorefrontLayout';

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  module?: string;
  end?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/admin/products', label: 'Products & Catalog', icon: <Package className="w-4 h-4" />, module: 'catalog' },
  { to: '/admin/inventory', label: 'Inventory & Stock', icon: <Boxes className="w-4 h-4" />, module: 'inventory' },
  { to: '/admin/coupons', label: 'Coupons & Offers', icon: <Tag className="w-4 h-4" />, module: 'coupons' },
  { to: '/admin/orders', label: 'Orders & Shipments', icon: <ShoppingCart className="w-4 h-4" />, module: 'orders' },
  { to: '/admin/customers', label: 'Customers CRM', icon: <Users className="w-4 h-4" />, module: 'customers' },
  { to: '/admin/cms', label: 'CMS, Blog & SEO', icon: <FileText className="w-4 h-4" />, module: 'cms' },
  { to: '/admin/support', label: 'Support Inbox', icon: <LifeBuoy className="w-4 h-4" />, module: 'support' },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: <BarChart3 className="w-4 h-4" />, module: 'analytics' },
  { to: '/admin/settings', label: 'Payments & Settings', icon: <Settings className="w-4 h-4" />, module: 'settings' },
  { to: '/admin/roles', label: 'Roles & Audit Logs', icon: <Shield className="w-4 h-4" />, module: 'roles' },
];

export function AdminLayout() {
  const { settings, user, authLoading, isStaff, logout, notify } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!isStaff) return;
    try {
      const res = await apiFetch('/api/admin/notifications');
      setNotifications(res.notifications || []);
    } catch {
      // Ignore silent poll errors
    }
  }, [isStaff]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/api/admin/notifications/mark-all-read', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      notify('All admin alerts marked as read', 'info');
    } catch (err: any) {
      notify(err.message || 'Could not update notifications', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#D6E6F2]/40 text-[#132235] flex items-center justify-center text-sm font-medium">
        Initializing Original Maal Admin Console...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login?redirect=/admin" replace />;
  }

  if (!isStaff) {
    return <Navigate to="/account" replace />;
  }

  const canAccessModule = (mod?: string) => {
    if (!mod || user.roleSlug === 'super_admin') return true;
    return Boolean(user.permissions?.[mod]?.canView);
  };

  const visibleNav = ADMIN_NAV_ITEMS.filter((item) => canAccessModule(item.module));
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const activeNavLabel =
    ADMIN_NAV_ITEMS.find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)))?.label ||
    'Operations';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#D6E6F2]/75 border-r border-[#6EB8E1]/35 text-[#132235]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#6EB8E1]/30 bg-[#FFFFFF]/70 shrink-0">
        <Link to="/admin" className="min-w-0">
          <BrandLogo
            storeName={settings.storeName}
            logoUrl={settings.logoUrl}
            size="sm"
            subtitle="Admin Console"
          />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-[#132235]/70 hover:text-[#132235] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors ${
                isActive
                  ? 'bg-[#6EB8E1] text-[#132235] font-bold shadow-xs'
                  : 'text-[#132235]/80 font-semibold hover:text-[#132235] hover:bg-[#FFFFFF]/80'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-[#6EB8E1]/30 bg-[#FFFFFF]/55 space-y-3 shrink-0">
        <div className="px-2">
          <p className="text-xs font-bold text-[#132235] truncate">{user.fullName || user.email}</p>
          <p className="text-[11px] text-[#132235]/70 truncate">
            {user.roleName} · {user.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#6EB8E1]/40 hover:bg-[#6EB8E1] text-xs font-semibold text-[#132235] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#C8ABE6]/60 hover:bg-[#C8ABE6] text-xs font-semibold text-[#132235] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#132235] flex">
      <SEOHead title={`${activeNavLabel} · Admin — ${settings.storeName}`} />

      {/* Desktop Fixed 260px Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-[#132235]/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[260px] max-w-full h-full z-10 bg-[#FFFFFF]">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#D6E6F2]/20">
        {/* Top Utility Bar */}
        <header className="h-16 bg-[#FFFFFF] border-b border-[#D6E6F2] px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation drawer"
              className="lg:hidden p-2 -ml-1 sm:-ml-2 text-[#132235]/75 hover:text-[#132235] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#132235]/65 min-w-0">
              <span className="hidden sm:inline shrink-0">Admin Console</span>
              <span className="hidden sm:inline">/</span>
              <span className="font-bold text-[#132235] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#132235]/70">
              Role: <strong className="text-[#132235]">{user.roleName}</strong>
            </span>

            {/* Live Admin Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg text-[#132235]/80 hover:text-[#132235] hover:bg-[#D6E6F2]/60 transition-colors cursor-pointer"
                aria-label="Admin notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C8ABE6] text-[#132235] text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-96 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#D6E6F2] bg-[#D6E6F2]/35 flex items-center justify-between">
                    <p className="text-xs font-bold text-[#132235]">System &amp; Store Alerts</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B99] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#D6E6F2]">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#132235]/65">No admin alerts yet.</p>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link_url) navigate(n.link_url);
                          }}
                          className={`p-3.5 text-xs cursor-pointer hover:bg-[#D6E6F2]/35 transition-colors ${
                            !n.is_read ? 'bg-[#C8ABE6]/20' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#132235]">{n.title}</span>
                            <span className="text-[10px] font-mono text-[#132235]/55 tabular-nums shrink-0">
                              {new Date(n.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-[#132235]/75 mt-0.5 line-clamp-2">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors whitespace-nowrap"
            >
              <span className="hidden min-[380px]:inline">View Live Store</span>
              <span className="min-[380px]:hidden">Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastViewport />
    </div>
  );
}
