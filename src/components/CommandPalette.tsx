import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { 
  Search,
  LayoutDashboard,
  Compass,
  Database,
  Users,
  FolderLock,
  ArrowRight,
  Command,
  Building2,
  Swords,
  Sliders,
  User,
  KeyRound,
  ShieldCheck,
  LogOut,
  HelpCircle,
  Award,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { useAuth } from '../lib/auth';

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();
  const { setMode, isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  const { isSuperAdmin } = useAuth();

  // Toggle palette on Cmd+K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const routes = isGovernmentMode
    ? [
        { name: 'GovTech Dashboard', path: '/', icon: LayoutDashboard },
        { name: 'Contracting & Grants (SAM.gov & SBIR)', path: '/database', icon: Award },
        { name: 'Government Capture Pipeline', path: '/crm', icon: Users },
        { name: 'Federal Capability Statement & Quad Studio', path: '/database?view=studio', icon: FileText },
        { name: 'Prime Contractor Teaming Directory', path: '/database?view=primes', icon: Building2 },
        { name: 'RFP Battlecards & Defense Moats', path: '/battlecards', icon: Swords },
        ...(isSuperAdmin ? [{ name: 'Government Compliance Vault & VDR', path: '/vdr', icon: FolderLock }] : []),
        { name: 'Gov Profile & Certifications', path: '/onboarding', icon: ShieldCheck },
        { name: 'Help & Support Center', path: '/help', icon: HelpCircle }
      ]
    : isCustomerMode
    ? [
        { name: 'GTM Dashboard', path: '/', icon: LayoutDashboard },
        { name: 'Customer Database', path: '/database', icon: Building2 },
        { name: 'Sales Pipeline', path: '/crm', icon: Users },
        { name: 'Competitor Battlecards', path: '/battlecards', icon: Swords },
        ...(isSuperAdmin ? [{ name: 'Collateral Hub & VDR', path: '/vdr', icon: FolderLock }] : []),
        { name: 'Profile Setup', path: '/onboarding', icon: Sliders },
        { name: 'Help & Support Center', path: '/help', icon: HelpCircle }
      ]
    : [
        { name: 'Dashboard', path: '/', icon: LayoutDashboard },
        { name: 'Investor Database', path: '/database', icon: Database },
        { name: 'Upload Investor CSV', path: '/database?action=import', icon: Database },
        { name: 'Investor Discovery', path: '/discovery', icon: Compass },
        { name: 'Fundraising CRM', path: '/crm', icon: Users },
        ...(isSuperAdmin ? [{ name: 'Virtual Data Room', path: '/vdr', icon: FolderLock }] : []),
        { name: 'Company Profile', path: '/onboarding', icon: Sliders },
        { name: 'Help & Support Center', path: '/help', icon: HelpCircle }
      ];

  const accountActions = [
    {
      name: 'Edit Profile & Contact Details',
      subtitle: 'Account & Security',
      icon: User,
      action: () => {
        window.dispatchEvent(new CustomEvent('open-user-profile', { detail: { tab: 'profile' } }));
        setIsOpen(false);
        setQuery('');
      }
    },
    {
      name: 'Change Account Password',
      subtitle: 'Account & Security',
      icon: KeyRound,
      action: () => {
        window.dispatchEvent(new CustomEvent('open-user-profile', { detail: { tab: 'password' } }));
        setIsOpen(false);
        setQuery('');
      }
    },
    {
      name: 'Security & Permission Tier',
      subtitle: 'Account & Security',
      icon: ShieldCheck,
      action: () => {
        window.dispatchEvent(new CustomEvent('open-user-profile', { detail: { tab: 'account' } }));
        setIsOpen(false);
        setQuery('');
      }
    },
    {
      name: 'Switch to Government Mode (B2G Procurement)',
      subtitle: 'Workspace Mode',
      icon: Award,
      action: () => {
        setMode('government');
        setIsOpen(false);
        setQuery('');
      }
    },
    {
      name: 'Switch to Capital Mode (Fundraising)',
      subtitle: 'Workspace Mode',
      icon: Compass,
      action: () => {
        setMode('capital');
        setIsOpen(false);
        setQuery('');
      }
    },
    {
      name: 'Switch to Customer Mode (B2B Sales)',
      subtitle: 'Workspace Mode',
      icon: Building2,
      action: () => {
        setMode('customer');
        setIsOpen(false);
        setQuery('');
      }
    }
  ];

  const q = query.trim().toLowerCase();
  const filteredRoutes = routes.filter(r => !q || r.name.toLowerCase().includes(q));
  const filteredActions = accountActions.filter(
    a =>
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.subtitle.toLowerCase().includes(q)
  );

  const combinedItems = [
    ...filteredActions.map(a => ({ id: `action-${a.name}`, run: a.action })),
    ...filteredRoutes.map(r => ({
      id: `route-${r.path}-${r.name}`,
      run: () => {
        navigate(r.path);
        setIsOpen(false);
        setQuery('');
      }
    }))
  ];

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (combinedItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % combinedItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + combinedItems.length) % combinedItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      combinedItems[selectedIndex]?.run();
    }
  };

  const handleSelect = (path: string) => {
    navigate(path);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs"
          />

          {/* Modal */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
            initial={{ opacity: 0, scale: 0.97, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -12 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-xl bg-white rounded-xl shadow-2xl overflow-hidden border border-slate-200"
          >
            <div className="flex items-center px-4 py-3.5 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400 mr-3 shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search pages, workspace modes, or account settings..."
                className="flex-1 bg-transparent border-none outline-hidden text-sm text-slate-900 placeholder:text-slate-400"
              />
              <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-mono text-slate-500">
                Esc
              </kbd>
            </div>

            <div className="max-h-[58vh] overflow-y-auto p-2 custom-scrollbar space-y-3">
              {filteredActions.length > 0 && (
                <div className="space-y-0.5">
                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-500">
                    Account & Workspace Actions
                  </div>
                  {filteredActions.map((action, idx) => {
                    const Icon = action.icon;
                    const isSelected = selectedIndex === idx;
                    return (
                      <button
                        key={action.name}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={action.action}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          isSelected ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-slate-900 block truncate">
                              {action.name}
                            </span>
                            <span className="text-xs text-slate-500 block">{action.subtitle}</span>
                          </div>
                        </div>
                        <ArrowRight className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0'}`} />
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredRoutes.length > 0 && (
                <div className="space-y-0.5">
                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-500">
                    Pages & Navigation
                  </div>
                  {filteredRoutes.map((route, idx) => {
                    const Icon = route.icon;
                    const itemIndex = filteredActions.length + idx;
                    const isSelected = selectedIndex === itemIndex;
                    return (
                      <button
                        key={`${route.path}-${route.name}`}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(itemIndex)}
                        onClick={() => handleSelect(route.path)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          isSelected ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`} />
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {route.name}
                          </span>
                        </div>
                        <ArrowRight className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0'}`} />
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredRoutes.length === 0 && filteredActions.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-slate-500">
                  No results found for &ldquo;{query}&rdquo;
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Esc Close</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">⌘K</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
