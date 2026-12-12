import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import {
  Compass,
  LayoutDashboard,
  Search,
  Users,
  ShieldCheck,
  FileText,
  LogOut,
  ChevronDown,
  Plus,
  Briefcase,
  Lock,
  HelpCircle,
  Sparkles,
  Database,
  Settings,
  FolderLock,
  Target,
  Building2,
  Swords,
  Mail,
  Layers,
  User,
  Award,
  PanelLeftClose,
  PanelLeftOpen,
  UserSearch,
  Bookmark,
  LayoutGrid,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCompany } from '../lib/companyContext';
import { useOnboarding } from '../lib/onboardingContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { useIntegrations } from '../lib/integrationsContext';
import ManageCompaniesModal from './ManageCompaniesModal';
import UserProfileModal from './profile/UserProfileModal';

const SIDEBAR_COLLAPSED_KEY = 'rm_sidebar_collapsed';

export default function Sidebar() {
  const { user, logOut, isAdmin, isSuperAdmin, isLookupOnlyMode, setLookupOnlyMode } = useAuth();
  const { activeCompany, companies, setActiveCompanyId } = useCompany();
  const { openQuickStart } = useOnboarding();
  const { setMode, isCustomerMode, isCapitalMode, isGovernmentMode } = useWorkspaceMode();
  const { openModal: openIntegrationsModal, services } = useIntegrations();

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  });
  const [showCompanyMenu, setShowCompanyMenu] = useState(false);
  const [showModePopover, setShowModePopover] = useState(false);
  const [showMoreNav, setShowMoreNav] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'password' | 'account'>('profile');

  const companyMenuRef = useRef<HTMLDivElement>(null);
  const modePopoverRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
  }, [isCollapsed]);

  useEffect(() => {
    const handleOpenProfile = (e: any) => {
      const tab = e?.detail?.tab || 'profile';
      setProfileModalTab(tab);
      setShowProfileModal(true);
    };
    window.addEventListener('open-user-profile', handleOpenProfile);
    return () => window.removeEventListener('open-user-profile', handleOpenProfile);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (companyMenuRef.current && !companyMenuRef.current.contains(e.target as Node)) {
        setShowCompanyMenu(false);
      }
      if (modePopoverRef.current && !modePopoverRef.current.contains(e.target as Node)) {
        setShowModePopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const isActive = (path: string) => {
    if (path === '/onboarding') {
      return location.pathname === '/onboarding' || location.pathname === '/profile';
    }
    if (path === '/database') {
      return location.pathname === '/database' || location.pathname === '/investors';
    }
    if (path === '/crm') {
      return location.pathname === '/crm' || location.pathname === '/analytics';
    }
    if (path === '/dataroom') {
      return location.pathname === '/dataroom' || location.pathname === '/vdr' || location.pathname === '/data-room';
    }
    if (path === '/help') {
      return location.pathname === '/help' || location.pathname === '/support';
    }
    if (path === '/lookup') {
      return location.pathname === '/lookup' || location.pathname === '/contacts-lookup';
    }
    return location.pathname === path;
  };

  const activeBg = isGovernmentMode
    ? 'bg-amber-600 text-white'
    : isCustomerMode
    ? 'bg-emerald-600 text-white'
    : 'bg-blue-600 text-white';

  const activeCollapsedStyle = isGovernmentMode
    ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
    : isCustomerMode
    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
    : 'bg-blue-500/20 text-blue-300 ring-1 ring-blue-500/40';

  const iconAccent = isGovernmentMode
    ? 'text-amber-400'
    : isCustomerMode
    ? 'text-emerald-400'
    : 'text-blue-400';

  const ModeIcon = isGovernmentMode ? Award : isCustomerMode ? Target : Compass;

  const primaryNav = [
    {
      to: '/',
      label: isGovernmentMode ? 'Gov Dashboard' : isCustomerMode ? 'GTM Dashboard' : 'Dashboard',
      shortLabel: 'Home',
      icon: LayoutDashboard,
    },
    {
      to: '/database',
      label: isGovernmentMode ? 'Contracting & Grants' : isCustomerMode ? 'Customers' : 'Investors',
      shortLabel: isGovernmentMode ? 'Grants' : isCustomerMode ? 'Accounts' : 'Funds',
      icon: isGovernmentMode ? Award : isCustomerMode ? Building2 : Database,
    },
    ...(!isCustomerMode && !isGovernmentMode
      ? [
          {
            to: '/discovery',
            label: 'Discovery',
            shortLabel: 'Discover',
            icon: Search,
          },
        ]
      : []),
    {
      to: '/crm',
      label: isGovernmentMode ? 'Capture Pipeline' : isCustomerMode ? 'Sales Pipeline' : 'Pipeline CRM',
      shortLabel: 'CRM',
      icon: Users,
    },
    {
      to: '/battlecards',
      label: isGovernmentMode ? 'RFP Battlecards' : 'Battlecards',
      shortLabel: 'Cards',
      icon: Swords,
    },
    {
      to: '/lookup',
      label: 'Contact Lookup',
      shortLabel: 'Lookup',
      icon: UserSearch,
    },
    ...(isSuperAdmin
      ? [
          {
            to: '/dataroom',
            label: isGovernmentMode ? 'Compliance VDR' : isCustomerMode ? 'Collateral Hub' : 'Data Room',
            shortLabel: 'VDR',
            icon: FolderLock,
          },
        ]
      : []),
  ];

  const isEmailOrCalConnected =
    services.email.gmail.connected || services.calendar.googleCalendar.connected;

  const currentSearchParams = new URLSearchParams(location.search);
  const isSavedLookupTab = location.pathname === '/lookup' && currentSearchParams.get('tab') === 'saved';
  const isNewLookupTab = location.pathname === '/lookup' && !isSavedLookupTab;

  const handleExitLookupOnly = async () => {
    await setLookupOnlyMode(false);
    navigate('/');
  };

  const handleSignOut = async () => {
    setShowCompanyMenu(false);
    setShowModePopover(false);
    setShowProfileModal(false);
    await logOut();
    navigate('/', { replace: true });
  };

  if (isLookupOnlyMode) {
    return (
      <>
        <aside
          className={`${
            isCollapsed ? 'w-[74px]' : 'w-64'
          } bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 shrink-0 select-none transition-[width] duration-200 ease-out relative z-30`}
        >
          {/* Lookup-Only Brand Header */}
          <div className={isCollapsed ? 'px-2 pt-3 pb-3 flex flex-col items-center gap-2' : 'p-4 pb-3 border-b border-slate-800/80'}>
            {isCollapsed ? (
              <Link
                to="/lookup?tab=new"
                className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center transition-colors"
                title="RainMaker Lookup"
              >
                <UserSearch className="w-5 h-5" />
              </Link>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <UserSearch className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-white font-bold text-sm tracking-tight truncate">
                      RainMaker
                    </div>
                    <div className="text-[11px] text-indigo-300 truncate">
                      Contact &amp; Company Lookup
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Streamlined Lookup Navigation */}
          <nav className={`flex-1 overflow-y-auto no-scrollbar pt-3 ${isCollapsed ? 'px-1.5 space-y-1.5' : 'px-3.5 space-y-1'}`}>
            {isCollapsed ? (
              <>
                <Link
                  to="/lookup?tab=new"
                  title="New Lookup"
                  className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                    isNewLookupTab
                      ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-medium mt-1 leading-none">Lookup</span>
                </Link>

                <Link
                  to="/lookup?tab=saved"
                  title="Saved Lookups"
                  className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                    isSavedLookupTab
                      ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Bookmark className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-medium mt-1 leading-none">Saved</span>
                </Link>

                <div className="my-2 border-t border-slate-800" />

                <Link
                  to="/help"
                  title="Help & Support"
                  className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                    isActive('/help') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-medium mt-1 leading-none">Help</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/lookup?tab=new"
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isNewLookupTab
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Search className={`w-4 h-4 shrink-0 ${isNewLookupTab ? 'text-white' : 'text-indigo-400'}`} />
                  <span className="truncate">New Lookup</span>
                </Link>

                <Link
                  to="/lookup?tab=saved"
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSavedLookupTab
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 shrink-0 ${isSavedLookupTab ? 'text-white' : 'text-indigo-400'}`} />
                  <span className="truncate">Saved Lookups</span>
                </Link>

                <div className="my-2.5 border-t border-slate-800" />

                <button
                  type="button"
                  onClick={() => {
                    setProfileModalTab('profile');
                    setShowProfileModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4 shrink-0 text-slate-400" />
                  <span className="truncate">Account &amp; Password</span>
                </button>

                <Link
                  to="/help"
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive('/help') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span className="truncate">Help &amp; Support</span>
                </Link>
              </>
            )}
          </nav>

          {/* Bottom User & Collapse Controls */}
          <div className={`border-t border-slate-800 ${isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3.5'}`}>
            {isCollapsed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalTab('profile');
                    setShowProfileModal(true);
                  }}
                  className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center transition-colors cursor-pointer"
                  title={user?.displayName || user?.email || 'Account'}
                >
                  {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsCollapsed(false)}
                  className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalTab('profile');
                    setShowProfileModal(true);
                  }}
                  className="flex flex-col truncate text-left hover:opacity-85 transition-opacity cursor-pointer min-w-0"
                  title="Edit account & preferences"
                >
                  <span className="truncate font-semibold text-slate-200">
                    {user?.displayName || user?.email}
                  </span>
                  <span className="text-[10px] text-indigo-300 font-mono">
                    Lookup-Only Mode
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-slate-300 hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-medium">Sign out</span>
                </button>
              </div>
            )}
          </div>

          {/* Switch Back to Full RainMaker Workspace */}
          <div className={`border-t border-slate-800 ${isCollapsed ? 'p-2' : 'p-3'}`}>
            {isCollapsed ? (
              <button
                type="button"
                id="sidebar-exit-lookup-only-btn"
                onClick={handleExitLookupOnly}
                title="Switch to Full RainMaker Workspace"
                className="w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-slate-800/90 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700/80 transition-colors cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-semibold mt-1 leading-none">Full App</span>
              </button>
            ) : (
              <button
                type="button"
                id="sidebar-exit-lookup-only-btn"
                onClick={handleExitLookupOnly}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/90 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <LayoutGrid className="w-4 h-4 shrink-0 text-slate-400" />
                  <span className="truncate">Full RainMaker</span>
                </div>
                <span className="text-[10px] font-normal text-slate-400 shrink-0">Switch</span>
              </button>
            )}
          </div>
        </aside>

        <UserProfileModal
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          defaultTab={profileModalTab}
        />
      </>
    );
  }

  return (
    <>
      <aside
        className={`${
          isCollapsed ? 'w-[74px]' : 'w-64'
        } bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 shrink-0 select-none transition-[width] duration-200 ease-out relative z-30`}
      >
        {/* Top Brand / Mode Emblem */}
        <div className={isCollapsed ? 'px-2 pt-3 pb-2 flex flex-col items-center gap-2' : 'p-4 pb-3'}>
          {isCollapsed ? (
            <div className="relative" ref={modePopoverRef}>
              <button
                type="button"
                onClick={() => setShowModePopover((v) => !v)}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isGovernmentMode
                    ? 'bg-amber-600 text-white'
                    : isCustomerMode
                    ? 'bg-emerald-600 text-white'
                    : 'bg-blue-600 text-white'
                }`}
                title={`RainMaker · ${
                  isGovernmentMode ? 'Gov Mode' : isCustomerMode ? 'Customer Mode' : 'Capital Mode'
                } (Click to switch)`}
              >
                <ModeIcon className="w-5 h-5" />
              </button>

              {showModePopover && (
                <div className="absolute left-full top-0 ml-2 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-xl p-1.5 z-50 space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                    Workspace Mode
                  </div>
                  {[
                    { id: 'capital' as const, label: 'Capital Mode', icon: Compass, activeClass: 'bg-blue-600 text-white' },
                    { id: 'customer' as const, label: 'Customer Mode', icon: Target, activeClass: 'bg-emerald-600 text-white' },
                    { id: 'government' as const, label: 'Gov Mode (B2G)', icon: Award, activeClass: 'bg-amber-600 text-white' },
                  ].map((m) => {
                    const MIcon = m.icon;
                    const selected =
                      (m.id === 'capital' && isCapitalMode) ||
                      (m.id === 'customer' && isCustomerMode) ||
                      (m.id === 'government' && isGovernmentMode);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMode(m.id);
                          setShowModePopover(false);
                        }}
                        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          selected ? m.activeClass : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                        }`}
                      >
                        <MIcon className="w-3.5 h-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2" ref={modePopoverRef}>
              <div className="relative min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setShowModePopover((v) => !v)}
                  className="flex items-center gap-2.5 min-w-0 w-full text-left rounded-lg hover:bg-slate-800/80 px-1.5 py-1 -mx-1.5 transition-colors cursor-pointer"
                  title="Switch workspace mode"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isGovernmentMode
                        ? 'bg-amber-600 text-white'
                        : isCustomerMode
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    <ModeIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-white font-semibold text-sm tracking-tight truncate">
                      RainMaker
                    </div>
                    <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                      <span>
                        {isGovernmentMode ? 'Government' : isCustomerMode ? 'Customer' : 'Capital'}
                      </span>
                      <ChevronDown className="w-3 h-3 shrink-0 text-slate-500" />
                    </div>
                  </div>
                </button>

                {showModePopover && (
                  <div className="absolute left-0 top-full mt-1.5 w-52 bg-slate-800 border border-slate-700 rounded-xl shadow-xl p-1.5 z-50 space-y-0.5">
                    {[
                      { id: 'capital' as const, label: 'Capital & Fundraising', icon: Compass, activeClass: 'bg-blue-600 text-white' },
                      { id: 'customer' as const, label: 'Customer & Sales', icon: Target, activeClass: 'bg-emerald-600 text-white' },
                      { id: 'government' as const, label: 'Gov Procurement', icon: Award, activeClass: 'bg-amber-600 text-white' },
                    ].map((m) => {
                      const MIcon = m.icon;
                      const selected =
                        (m.id === 'capital' && isCapitalMode) ||
                        (m.id === 'customer' && isCustomerMode) ||
                        (m.id === 'government' && isGovernmentMode);
                      return (
                        <button
                          key={m.id}
                          id={`mode-switch-${m.id}`}
                          type="button"
                          onClick={() => {
                            setMode(m.id);
                            setShowModePopover(false);
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            selected ? m.activeClass : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                          }`}
                        >
                          <MIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Active Company / Division Switcher */}
        <div className={isCollapsed ? 'px-2 mb-2 relative' : 'px-3.5 mb-2.5 relative'} ref={companyMenuRef}>
          {isCollapsed ? (
            <button
              type="button"
              id="sidebar-company-switcher-btn"
              onClick={() => setShowCompanyMenu((v) => !v)}
              className="w-full py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
              title={activeCompany ? `Active Profile: ${activeCompany.name}` : 'Select Company Profile'}
            >
              <span className="w-6 h-6 rounded-md bg-slate-900 text-slate-200 font-bold text-xs flex items-center justify-center">
                {(activeCompany?.name || 'R').charAt(0).toUpperCase()}
              </span>
              <span className="text-[9px] text-slate-400 truncate max-w-[56px]">
                {activeCompany ? activeCompany.name.split(' ')[0] : 'Profile'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              id="sidebar-company-switcher-btn"
              onClick={() => setShowCompanyMenu((v) => !v)}
              className="w-full flex items-center justify-between bg-slate-800 hover:bg-slate-700/90 px-3 py-2 rounded-lg text-sm transition-colors border border-slate-700 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                {activeCompany?.entityType === 'business_unit' ? (
                  <Layers className="w-4 h-4 shrink-0 text-purple-400" />
                ) : activeCompany?.entityType === 'practice_group' ? (
                  <Briefcase className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <Building2 className="w-4 h-4 shrink-0 text-blue-400" />
                )}
                <div className="flex flex-col truncate">
                  <span className="truncate font-medium text-slate-100 text-xs">
                    {activeCompany ? activeCompany.name : 'No Profile Selected'}
                  </span>
                  {activeCompany?.parentOrganization && (
                    <span className="text-[10px] text-slate-400 truncate leading-none mt-0.5">
                      {activeCompany.parentOrganization}
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
            </button>
          )}

          {showCompanyMenu && (
            <div
              className={`absolute ${
                isCollapsed ? 'left-full top-0 ml-2 w-60' : 'top-full left-3.5 right-3.5 mt-1'
              } bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden`}
            >
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-700/50">
                {companies.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-400">
                    No profiles created yet.
                  </div>
                ) : (
                  companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveCompanyId(c.id);
                        setShowCompanyMenu(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-700 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        activeCompany?.id === c.id
                          ? 'text-white font-semibold bg-slate-700/60'
                          : 'text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        {c.entityType === 'business_unit' ? (
                          <Layers className="w-3.5 h-3.5 shrink-0 text-purple-400" />
                        ) : c.entityType === 'practice_group' ? (
                          <Briefcase className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                        )}
                        <span className="truncate">{c.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {c.entityType === 'business_unit' ? 'BU' : c.entityType === 'practice_group' ? 'Practice' : 'Corp'}
                      </span>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-slate-700 p-1.5 space-y-1 bg-slate-900/60">
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyMenu(false);
                    openQuickStart();
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-emerald-300 hover:text-white hover:bg-slate-700 rounded-lg transition-colors cursor-pointer font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Quick-Start Guided Setup</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyMenu(false);
                    navigate('/onboarding?new=true');
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-400" />
                  <span>Add Profile Manually</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyMenu(false);
                    setShowManageModal(true);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" />
                  <span>Manage / Delete Profiles</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Navigation Rail */}
        <nav className={`flex-1 overflow-y-auto no-scrollbar ${isCollapsed ? 'px-1.5 space-y-1' : 'px-3.5 space-y-1'}`}>
          {/* Command Palette Search Trigger */}
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
              className="w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              title="Search (⌘K)"
            >
              <Search className="w-4 h-4" />
              <span className="text-[10px] font-medium mt-1 leading-none">Search</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 mb-2 rounded-lg bg-slate-800/90 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer border border-slate-700/60"
            >
              <div className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                <span className="text-xs font-medium">Search...</span>
              </div>
              <span className="text-[10px] font-mono text-slate-500">⌘K</span>
            </button>
          )}

          {/* Primary Navigation Links */}
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);

            if (isCollapsed) {
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                    active ? activeCollapsedStyle : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-medium mt-1 leading-none truncate max-w-[62px]">
                    {item.shortLabel}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active ? activeBg : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : iconAccent}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {/* Divider */}
          <div className="my-2.5 border-t border-slate-800/90" />

          {/* Secondary Workspace Utilities (Collapsible when expanded) */}
          {isCollapsed ? (
            <>
              <Link
                to="/onboarding"
                title={isCustomerMode ? 'Profile & ICP' : 'Company Profile'}
                className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                  isActive('/onboarding') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span className="text-[10px] font-medium mt-1 leading-none">Profile</span>
              </Link>
              <button
                type="button"
                onClick={() => openIntegrationsModal('email')}
                title="Connected Services"
                className="w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span className="text-[10px] font-medium mt-1 leading-none">Apps</span>
              </button>
              {isAdmin && (
                <Link
                  to="/admin"
                  title="Admin"
                  className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                    isActive('/admin') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span className="text-[10px] font-medium mt-1 leading-none">Admin</span>
                </Link>
              )}
              <Link
                to="/help"
                title="Help"
                className={`w-full flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                  isActive('/help') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
                <span className="text-[10px] font-medium mt-1 leading-none">Help</span>
              </Link>
            </>
          ) : (
            <div className="space-y-0.5">
              <Link
                to="/onboarding"
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive('/onboarding')
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">
                  {isGovernmentMode ? 'Gov Profile' : isCustomerMode ? 'Profile & ICP' : 'Company Profile'}
                </span>
              </Link>

              {isAdmin && (
                <Link
                  to="/admin"
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive('/admin') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0 text-slate-400" />
                  <span className="truncate">Admin</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setShowMoreNav((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Settings className="w-4 h-4 shrink-0 text-slate-500" />
                  <span>More</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform ${showMoreNav ? 'rotate-180' : ''}`}
                />
              </button>

              {showMoreNav && (
                <div className="pl-2 space-y-0.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openQuickStart()}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">Quick-Start Setup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openIntegrationsModal('email')}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">Connected Services</span>
                    </div>
                    {isEmailOrCalConnected && (
                      <span className="text-[10px] text-emerald-400 font-medium">On</span>
                    )}
                  </button>
                  {!isAdmin && (
                    <Link
                      to="/admin"
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isActive('/admin') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">Admin Access</span>
                    </Link>
                  )}
                  <Link
                    to="/help"
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isActive('/help') ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">Help &amp; Support</span>
                  </Link>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Bottom User & Collapse Controls */}
        <div className={`border-t border-slate-800 ${isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3.5'}`}>
          {isCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setProfileModalTab('profile');
                  setShowProfileModal(true);
                }}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center transition-colors cursor-pointer"
                title={user?.displayName || user?.email || 'Account'}
              >
                {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setProfileModalTab('profile');
                  setShowProfileModal(true);
                }}
                className="flex flex-col truncate text-left hover:opacity-85 transition-opacity cursor-pointer min-w-0"
                title="Account & password settings"
              >
                <span className="truncate font-medium text-slate-200">
                  {user?.displayName || user?.email}
                </span>
                <span className="text-[11px] text-slate-500">
                  {isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin' : 'Account settings'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-slate-300 hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="text-[11px] font-medium">Sign out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      <ManageCompaniesModal
        isOpen={showManageModal}
        onClose={() => setShowManageModal(false)}
      />

      <UserProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        defaultTab={profileModalTab}
      />
    </>
  );
}
