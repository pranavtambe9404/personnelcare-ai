import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  ClipboardCheck,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from '../components/Badges';

const MENU_BY_ROLE = {
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/personnel', label: 'Personnel Management', icon: Users },
    { to: '/admin/deployments', label: 'Deployment Management', icon: MapPin },
    { to: '/admin/duties', label: 'Duty Schedules', icon: CalendarClock },
    { to: '/admin/leave', label: 'Leave History', icon: FileText },
    { to: '/admin/wellness', label: 'Wellness Monitoring', icon: HeartPulse },
    { to: '/admin/predictions', label: 'AI Predictions', icon: BrainCircuit },
    { to: '/admin/alerts', label: 'Welfare Alerts', icon: Bell },
    { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { to: '/admin/users', label: 'User Management', icon: ShieldCheck },
    { to: '/admin/settings', label: 'Settings & Logs', icon: Settings },
  ],
  welfare_officer: [
    { to: '/officer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/officer/cases', label: 'Assigned Cases', icon: Users },
    { to: '/officer/alerts', label: 'Welfare Alerts', icon: Bell },
    { to: '/officer/followups', label: 'Follow-ups', icon: UserCheck },
    { to: '/officer/predictions', label: 'AI Predictions', icon: BrainCircuit },
    { to: '/officer/analytics', label: 'Wellness Analytics', icon: BarChart3 },
    { to: '/officer/profile', label: 'Profile', icon: User },
  ],
  personnel: [
    { to: '/personnel', label: 'My Dashboard', icon: LayoutDashboard, end: true },
    { to: '/personnel/profile', label: 'My Profile', icon: User },
    { to: '/personnel/assessment', label: 'Wellness Assessment', icon: ClipboardCheck },
    { to: '/personnel/history', label: 'Assessment History', icon: Activity },
    { to: '/personnel/resources', label: 'Wellness Resources', icon: BookOpen },
  ],
};

export default function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = MENU_BY_ROLE[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNav = () => (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      {/* Brand Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#E2E8F0]">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCEEFF] text-[#357ABD]">
          <HeartPulse className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight text-[#243447] leading-tight">
            PersonnelCare <span className="text-[#4A90E2]">AI</span>
          </h1>
          <p className="text-[11px] font-medium text-[#52B788]">Welfare Monitoring</p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-[#DCEEFF] text-[#357ABD] font-semibold shadow-sm'
                    : 'text-[#64748B] hover:bg-[#F0F7FF] hover:text-[#243447]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive ? 'text-[#357ABD]' : 'text-[#52B788]'
                    }`}
                    size={18}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-[#E2E8F0] p-3.5 space-y-2.5 bg-[#F8FAFC]">
        <div className="rounded-xl bg-white border border-[#E2E8F0] px-3 py-2.5">
          <p className="text-xs font-semibold text-[#243447] truncate">{user?.full_name}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <RoleBadge role={user?.role} />
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#64748B] transition hover:bg-[#FDECEC] hover:text-[#B84545] hover:border-[#FDECEC]"
        >
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{renderNav()}</aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#243447]/20 backdrop-blur-[1px]" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-64 h-full">{renderNav()}</aside>
          <button
            onClick={() => setDrawerOpen(false)}
            className="absolute right-4 top-4 z-20 rounded-full bg-white p-2 text-[#243447] shadow-soft border border-[#E2E8F0]"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#243447] hover:bg-[#F0F7FF]"
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#243447] truncate">{title}</h2>
              {subtitle && <p className="text-xs sm:text-sm text-[#64748B] truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-3">
            <span className="rounded-full bg-[#E8F5EE] border border-[#D8F3E8] px-3 py-1 text-xs font-semibold text-[#2E7D5B]">
              Academic Prototype
            </span>
            <div className="text-right">
              <p className="text-xs font-semibold text-[#243447]">{user?.full_name}</p>
              <p className="text-[11px] text-[#94A3B8]">{user?.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
