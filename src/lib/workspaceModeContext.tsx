import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMigratedStorageItem, setMigratedStorageItem } from './storageMigration';

export type WorkspaceMode = 'capital' | 'customer' | 'government';

interface WorkspaceModeContextType {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  toggleMode: () => void;
  isCustomerMode: boolean;
  isCapitalMode: boolean;
  isGovernmentMode: boolean;
}

const WorkspaceModeContext = createContext<WorkspaceModeContextType>({
  mode: 'customer',
  setMode: () => {},
  toggleMode: () => {},
  isCustomerMode: true,
  isCapitalMode: false,
  isGovernmentMode: false,
});

export function WorkspaceModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<WorkspaceMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = getMigratedStorageItem('rm_workspace_mode', 'cc_workspace_mode');
      if (saved === 'customer' || saved === 'capital' || saved === 'government') {
        return saved;
      }
    }
    return 'customer';
  });

  const setMode = (newMode: WorkspaceMode) => {
    setModeState(newMode);
    if (typeof window !== 'undefined') {
      setMigratedStorageItem('rm_workspace_mode', 'cc_workspace_mode', newMode);
      window.dispatchEvent(new CustomEvent('workspace-mode-changed', { detail: { mode: newMode } }));
    }
  };

  const toggleMode = () => {
    if (mode === 'capital') setMode('customer');
    else if (mode === 'customer') setMode('government');
    else setMode('capital');
  };

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if ((e.key === 'rm_workspace_mode' || e.key === 'cc_workspace_mode') && (e.newValue === 'capital' || e.newValue === 'customer' || e.newValue === 'government')) {
        setModeState(e.newValue);
      }
    };
    const handleCustomChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode: WorkspaceMode }>;
      if (customEvent.detail?.mode && (customEvent.detail.mode === 'capital' || customEvent.detail.mode === 'customer' || customEvent.detail.mode === 'government')) {
        setModeState(customEvent.detail.mode);
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('workspace-mode-changed', handleCustomChange);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('workspace-mode-changed', handleCustomChange);
    };
  }, []);

  const value: WorkspaceModeContextType = {
    mode,
    setMode,
    toggleMode,
    isCustomerMode: mode === 'customer',
    isCapitalMode: mode === 'capital',
    isGovernmentMode: mode === 'government',
  };

  return (
    <WorkspaceModeContext.Provider value={value}>
      {children}
    </WorkspaceModeContext.Provider>
  );
}

export function useWorkspaceMode() {
  return useContext(WorkspaceModeContext);
}
