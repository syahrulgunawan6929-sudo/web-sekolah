import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SchoolEmblem } from '../PublicLayout';
import { ROLE_META, type UserRole } from '../../types/school';

export interface DashboardTabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group?: string;
}

interface DashboardShellProps {
  role: UserRole;
  tabs: DashboardTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
  headerAction?: React.ReactNode;
  logoUrl?: string;
}

export function DashboardShell({
  role,
  tabs,
  activeTab,
  onSelectTab,
  children,
  headerAction,
  logoUrl,
}: DashboardShellProps) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const meta = ROLE_META[role];
  const currentTab = tabs.find((t) => t.id === activeTab);

  const handleLogout = async () => {
    await logout();
    navigate(meta.loginPath, { replace: true });
  };

  const renderNav = (onPicked?: () => void) => {
    const groups = Array.from(new Set(tabs.map((t) => t.group || 'Menu Utama')));
    return (
      <nav aria-label="Menu Dashboard" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => (
          <div key={grp}>
            <p className="px-2.5 mb-2 text-[11px] font-semibold text-[#5b6f63] tracking-wide">
              {grp}
            </p>
            <div className="space-y-0.5">
              {tabs
                .filter((t) => (t.group || 'Menu Utama') === grp)
                .map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(tab.id);
                        onPicked?.();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] font-medium text-left transition-colors ${
                        active
                          ? 'bg-[#0f5132] text-white'
                          : 'text-[#28382f] hover:bg-[#e9f2ed] hover:text-[#0f5132]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#f7faf8] text-[#111c16]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#dde6e1] sticky top-0 h-screen">
        <div className="h-16 px-4 flex items-center gap-2.5 border-b border-[#dde6e1] shrink-0">
          <SchoolEmblem size="sm" logoUrl={logoUrl} />
          <div className="min-w-0">
            <p className="font-serif text-sm font-semibold text-[#0f5132] truncate">
              SD AL MARHAMAH
            </p>
            <p className="text-[11px] text-[#4a5d52] truncate">Portal {meta.shortLabel}</p>
          </div>
        </div>
        {renderNav()}
        <div className="p-3 border-t border-[#dde6e1] space-y-2 shrink-0">
          <Link
            to="/"
            className="flex items-center justify-between px-2.5 py-2 text-xs font-medium text-[#4a5d52] hover:text-[#0f5132] hover:bg-[#f7faf8]"
          >
            <span>Situs Publik</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#7a230b] hover:bg-[#fdf5f2]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keluar Portal</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#dde6e1] z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#dde6e1]">
              <div className="flex items-center gap-2.5">
                <SchoolEmblem size="sm" logoUrl={logoUrl} />
                <span className="font-serif text-sm font-semibold text-[#0f5132]">
                  Portal {meta.shortLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 border border-[#dde6e1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
            <div className="p-3 border-t border-[#dde6e1] space-y-2">
              <Link to="/" className="block px-2.5 py-2 text-xs font-medium text-[#4a5d52]">
                Buka Situs Publik
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#7a230b] hover:bg-[#fdf5f2]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Portal
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#dde6e1] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu dashboard"
              className="lg:hidden p-2 border border-[#dde6e1] text-[#111c16]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-[#4a5d52] truncate">
                Portal {meta.shortLabel} / {currentTab?.label || 'Ringkasan'}
              </p>
              <h1 className="font-serif text-base sm:text-lg font-semibold text-[#111c16] truncate">
                {currentTab?.label || 'Ringkasan'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerAction}
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-[#111c16] leading-tight truncate max-w-[180px]">
                {profile?.displayName}
              </p>
              <p className="text-[11px] text-[#4a5d52] truncate max-w-[180px]">
                {meta.label}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
