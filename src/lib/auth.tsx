import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  User, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  updatePassword as updateFirebasePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail as sendPasswordResetFirebase,
  verifyPasswordResetCode,
  confirmPasswordReset
} from 'firebase/auth';
import { auth, db } from './firebase';
import { 
  getDefaultPasswordConfig, 
  saveDefaultPasswordConfig, 
  setUserTemporaryPassword, 
  deleteUserTemporaryPassword,
  verifyPasswordAgainstDefaults, 
  GLOBAL_DEFAULT_PASSWORD_FALLBACK,
  DefaultPasswordConfig,
  UserTemporaryPasswordRecord
} from './authConfig';

export let cachedAccessToken: string | null = null;
export const getAccessToken = () => cachedAccessToken;

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { DEMO_USER, DEMO_USER_PROFILE, DEMO_USER_ID, resetDemoData } from './demoData';
import { setMigratedStorageItem, reclaimLocalStorageQuota } from './storageMigration';

export function setDefaultCustomerMode() {
  if (typeof window !== 'undefined') {
    setMigratedStorageItem('rm_workspace_mode', 'cc_workspace_mode', 'customer');
    window.dispatchEvent(new CustomEvent('workspace-mode-changed', { detail: { mode: 'customer' } }));
  }
}

export type UserRole = 'system_admin' | 'admin' | 'founder' | 'viewer';

export const SUPER_ADMIN_EMAILS = [
  'robertkwilliams.dc@gmail.com',
  'robert@capitalcompass.ai'
];

export function checkIsSuperAdmin(email?: string | null): boolean {
  if (!email) return false;
  return SUPER_ADMIN_EMAILS.some(e => e.toLowerCase() === email.toLowerCase().trim());
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  jobTitle?: string;
  phoneNumber?: string;
  bio?: string;
  avatarColor?: string;
  organizationIds?: string[];
  lastActive?: string;
  elevatedBy?: string;
  elevatedAt?: string;
  hasSeenOnboarding?: boolean;
  defaultWorkspaceMode?: 'customer' | 'capital';
  lookupOnlyMode?: boolean;
}

const PENDING_LOOKUP_ONLY_KEY = 'rm_pending_lookup_only';
const getLookupOnlyStorageKey = (uid: string) => `rm_lookup_only_mode_${uid}`;

export function detectLookupOnlyUrlIntent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'lookup' || params.get('lookupOnly') === 'true') {
      return true;
    }
    if (window.location.pathname === '/lookup-only') {
      return true;
    }
  } catch {
    // ignore URL parsing errors
  }
  return false;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: UserRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
  isLookupOnlyMode: boolean;
  setLookupOnlyMode: (enabled: boolean) => Promise<void>;
  rememberMe: boolean;
  setRememberMe: (val: boolean) => void;
  userProfile: UserProfile | null;
  signInWithGoogle: (customRememberMe?: boolean) => Promise<void>;
  signInWithEmail: (email: string, password: string, customRememberMe?: boolean) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName?: string, customRememberMe?: boolean) => Promise<void>;
  sendResetPasswordEmail: (email: string) => Promise<{ success: boolean; message: string }>;
  verifyResetCode: (code: string) => Promise<string>;
  confirmResetPassword: (code: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  changeUserPassword: (newPassword: string, currentPassword?: string) => Promise<{ success: boolean; message: string }>;
  adminSetDefaultPassword: (newPassword: string, options?: { allowDefaultPasswordLogin?: boolean; requirePasswordChangeOnFirstLogin?: boolean }) => Promise<DefaultPasswordConfig>;
  adminSetUserPassword: (userEmail: string, temporaryPassword: string) => Promise<UserTemporaryPasswordRecord>;
  adminDeleteUserPassword: (userEmail: string) => Promise<void>;
  adminGetDefaultPassword: () => Promise<string>;
  logOut: () => Promise<void>;
  connectGmail: () => Promise<string | null>;
  connectGoogleCalendar: () => Promise<string | null>;
  enterDemoMode: (targetPath?: string, customRememberMe?: boolean) => void;
  exitDemoMode: () => void;
  refreshUserProfile: () => Promise<void>;
  getDemoBypassUrl: () => string;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Helper to check if current environment URL indicates bypass/demo mode (disabled)
export function detectBypassMode(): boolean {
  return false;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('admin');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [isLookupOnlyMode, setIsLookupOnlyModeState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (detectLookupOnlyUrlIntent()) {
      try {
        sessionStorage.setItem(PENDING_LOOKUP_ONLY_KEY, 'true');
      } catch {
        // ignore
      }
      return true;
    }
    try {
      return sessionStorage.getItem(PENDING_LOOKUP_ONLY_KEY) === 'true';
    } catch {
      return false;
    }
  });
  
  // Default rememberMe to true unless explicitly disabled by the user
  const [rememberMe, setRememberMeState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('cc_remember_me') !== 'false';
  });

  const setRememberMe = (val: boolean) => {
    setRememberMeState(val);
    localStorage.setItem('cc_remember_me', val ? 'true' : 'false');
  };

  const isSuper = isDemoMode || checkIsSuperAdmin(user?.email);
  const isAdmin = isDemoMode || isSuper || userRole === 'system_admin' || userRole === 'admin';

  const fetchAndSyncProfile = useCallback(async (currentUser: User) => {
    const urlWantsLookupOnly =
      typeof window !== 'undefined' &&
      (detectLookupOnlyUrlIntent() || sessionStorage.getItem(PENDING_LOOKUP_ONLY_KEY) === 'true');

    const localCachedLookupOnly =
      typeof window !== 'undefined'
        ? localStorage.getItem(getLookupOnlyStorageKey(currentUser.uid))
        : null;

    if (localCachedLookupOnly === 'true' || urlWantsLookupOnly) {
      setIsLookupOnlyModeState(true);
    } else if (localCachedLookupOnly === 'false') {
      setIsLookupOnlyModeState(false);
    }

    if (!currentUser || currentUser.uid === DEMO_USER_ID || currentUser.uid.startsWith('demo-')) {
      setUserRole('system_admin');
      setUserProfile(DEMO_USER_PROFILE);
      setIsLookupOnlyModeState(urlWantsLookupOnly);
      return;
    }

    const finalizeLookupMode = (resolved: boolean) => {
      setIsLookupOnlyModeState(resolved);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(getLookupOnlyStorageKey(currentUser.uid), String(resolved));
          if (urlWantsLookupOnly) {
            sessionStorage.removeItem(PENDING_LOOKUP_ONLY_KEY);
            const url = new URL(window.location.href);
            if (url.searchParams.get('mode') === 'lookup' || url.searchParams.get('lookupOnly') === 'true') {
              url.searchParams.delete('mode');
              url.searchParams.delete('lookupOnly');
              const cleanPath = url.pathname === '/lookup-only' ? '/lookup' : url.pathname;
              const nextUrl = `${cleanPath}${url.search}${url.hash}`;
              window.history.replaceState(null, '', nextUrl);
            }
          }
        } catch {
          // ignore
        }
      }
    };

    try {
      const isSuperUser = checkIsSuperAdmin(currentUser.email);
      const isJenni = currentUser.email?.toLowerCase().trim() === 'jenni@explorewhatif.com';
      const userRef = doc(db, 'users', currentUser.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        // Check if an admin pre-provisioned a profile by email (auth_<email>)
        let preProvisionedLookupOnly = false;
        let preProvisionedRole: UserRole | null = null;
        if (currentUser.email) {
          const preAuthId = `auth_${currentUser.email.toLowerCase().trim().replace(/[^a-z0-9]/g, '_')}`;
          if (preAuthId !== currentUser.uid) {
            try {
              const preDoc = await getDoc(doc(db, 'users', preAuthId));
              if (preDoc.exists()) {
                const preData = preDoc.data() as UserProfile;
                if (preData.lookupOnlyMode === true) preProvisionedLookupOnly = true;
                if (preData.role) preProvisionedRole = preData.role;
              }
            } catch {
              // ignore pre-provision lookup error
            }
          }
        }

        const defaultRole: UserRole = isSuperUser ? 'system_admin' : (preProvisionedRole || 'founder');
        const defaultDisplayName = isSuperUser ? 'Robert Williams' : isJenni ? 'Jenni' : (currentUser.displayName || 'Platform User');
        const resolvedLookupOnly = urlWantsLookupOnly || preProvisionedLookupOnly || localCachedLookupOnly === 'true';
        const newProfile: UserProfile = {
          id: currentUser.uid,
          email: currentUser.email || '',
          displayName: defaultDisplayName,
          role: defaultRole,
          organizationIds: [],
          defaultWorkspaceMode: 'customer',
          lookupOnlyMode: resolvedLookupOnly,
          lastActive: new Date().toISOString()
        };
        await setDoc(userRef, newProfile);
        setUserRole(defaultRole);
        setUserProfile(newProfile);
        finalizeLookupMode(resolvedLookupOnly);
      } else {
        const data = userDoc.data() as UserProfile;
        let assignedRole = data.role || (isSuperUser ? 'system_admin' : 'founder');
        const resolvedLookupOnly = urlWantsLookupOnly ? true : Boolean(data.lookupOnlyMode);
        const mergePayload: Partial<UserProfile> = {};

        // Super admin email always retains system_admin privilege
        if (isSuperUser && assignedRole !== 'system_admin') {
          assignedRole = 'system_admin';
          mergePayload.role = 'system_admin';
        } else if (isJenni) {
          // Explicit requirement: jenni@explorewhatif.com is Founder / Workspace Member
          assignedRole = 'founder';
          mergePayload.role = 'founder';
        }

        if (urlWantsLookupOnly && !data.lookupOnlyMode) {
          mergePayload.lookupOnlyMode = true;
        }

        if (Object.keys(mergePayload).length > 0) {
          mergePayload.lastActive = new Date().toISOString();
          await setDoc(userRef, mergePayload, { merge: true });
        }

        setUserRole(assignedRole);
        setUserProfile({
          ...data,
          displayName: isJenni && (!data.displayName || data.displayName === 'Unnamed User') ? 'Jenni' : (data.displayName || currentUser.displayName || 'User'),
          role: assignedRole,
          lookupOnlyMode: resolvedLookupOnly,
          id: currentUser.uid,
          email: currentUser.email || data.email || ''
        });
        finalizeLookupMode(resolvedLookupOnly);
      }
    } catch (err: any) {
      if (err?.code === 'unavailable' || err?.message?.includes('offline')) {
        console.warn("Firestore offline, falling back to local roles.");
      } else {
        console.warn("User profile sync note:", err?.message || err);
      }
      const fallbackLookupOnly = urlWantsLookupOnly || localCachedLookupOnly === 'true';
      // Fallback for super admin or standard user even if Firestore is offline
      if (checkIsSuperAdmin(currentUser.email)) {
        setUserRole('system_admin');
        setUserProfile({
          id: currentUser.uid,
          email: currentUser.email || 'RobertKWilliams.DC@gmail.com',
          displayName: currentUser.displayName || 'Robert Williams',
          role: 'system_admin',
          organizationIds: [],
          lookupOnlyMode: fallbackLookupOnly,
          lastActive: new Date().toISOString()
        });
      } else if (currentUser.email?.toLowerCase().trim() === 'jenni@explorewhatif.com') {
        setUserRole('founder');
        setUserProfile({
          id: currentUser.uid,
          email: 'jenni@explorewhatif.com',
          displayName: 'Jenni',
          role: 'founder',
          organizationIds: [],
          lookupOnlyMode: fallbackLookupOnly,
          lastActive: new Date().toISOString()
        });
      } else {
        setUserRole('founder');
        setUserProfile({
          id: currentUser.uid,
          email: currentUser.email || '',
          displayName: currentUser.displayName || 'Platform User',
          role: 'founder',
          organizationIds: [],
          lookupOnlyMode: fallbackLookupOnly,
          lastActive: new Date().toISOString()
        });
      }
      finalizeLookupMode(fallbackLookupOnly);
    }
  }, []);

  useEffect(() => {
    // Purge any legacy bypass flags
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cc_demo_mode');
      sessionStorage.removeItem('cc_demo_mode');
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) cachedAccessToken = null;
      if (currentUser) {
        setIsDemoMode(false);
        localStorage.removeItem('cc_demo_mode');
        sessionStorage.removeItem('cc_demo_mode');
        localStorage.removeItem('rm_custom_user_session');
        setUser(currentUser);
        await fetchAndSyncProfile(currentUser);
      } else {
        // Check for custom authenticated user session (via default password / admin credentials)
        const customSessionRaw = localStorage.getItem('rm_custom_user_session') || sessionStorage.getItem('rm_custom_user_session');
        if (customSessionRaw) {
          try {
            const customSession = JSON.parse(customSessionRaw);
            if (customSession && customSession.email) {
              setIsDemoMode(false);
              setUser(customSession as User);
              await fetchAndSyncProfile(customSession as User);
              setLoading(false);
              return;
            }
          } catch {
            // ignore
          }
        }

        setUser(null);
        setUserRole('admin');
        setUserProfile(null);
        setIsDemoMode(false);
        setIsLookupOnlyModeState(detectLookupOnlyUrlIntent());
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [fetchAndSyncProfile, rememberMe]);

  const enterDemoMode = useCallback((targetPath: string = '/', customRememberMe?: boolean) => {
    const shouldRemember = customRememberMe !== undefined ? customRememberMe : rememberMe;
    localStorage.setItem('cc_remember_me', shouldRemember ? 'true' : 'false');
    
    if (shouldRemember) {
      localStorage.setItem('cc_demo_mode', 'true');
      sessionStorage.removeItem('cc_demo_mode');
    } else {
      sessionStorage.setItem('cc_demo_mode', 'true');
      localStorage.removeItem('cc_demo_mode');
    }

    setIsDemoMode(true);
    setDefaultCustomerMode();
    setUser(DEMO_USER);
    setUserRole('system_admin');
    setUserProfile(DEMO_USER_PROFILE);
    setLoading(false);
    if (targetPath && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  }, [rememberMe]);

  const exitDemoMode = useCallback(async () => {
    localStorage.removeItem('cc_demo_mode');
    sessionStorage.removeItem('cc_demo_mode');
    setIsDemoMode(false);
    setUser(null);
    setUserRole('admin');
    setUserProfile(null);
    
    // Check if the current URL itself would trigger bypass mode
    if (detectBypassMode()) {
      window.history.replaceState(null, '', '/');
    }
    
    await signOut(auth).catch(() => {});
  }, []);

  const refreshUserProfile = async () => {
    if (isDemoMode) {
      setUserProfile(DEMO_USER_PROFILE);
      return;
    }
    if (user) {
      await fetchAndSyncProfile(user);
    }
  };

  const safeSetAuthPersistence = async (shouldRemember: boolean) => {
    reclaimLocalStorageQuota(false);
    try {
      await setPersistence(auth, shouldRemember ? browserLocalPersistence : browserSessionPersistence);
    } catch (err: any) {
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        String(err?.message || '').toLowerCase().includes('quota');
      if (isQuota) {
        reclaimLocalStorageQuota(true);
        try {
          await setPersistence(auth, shouldRemember ? browserLocalPersistence : browserSessionPersistence);
          return;
        } catch {
          // Fall back to session or in-memory persistence so sign-in never fails
        }
      }
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch {
        await setPersistence(auth, inMemoryPersistence).catch(() => {});
      }
    }
  };

  const signInWithGoogle = async (customRememberMe?: boolean) => {
    try {
      reclaimLocalStorageQuota(false);
      const shouldRemember = customRememberMe !== undefined ? customRememberMe : rememberMe;
      try {
        localStorage.setItem('cc_remember_me', shouldRemember ? 'true' : 'false');
        localStorage.removeItem('cc_demo_mode');
        sessionStorage.removeItem('cc_demo_mode');
      } catch {
        reclaimLocalStorageQuota(true);
      }
      setIsDemoMode(false);
      setDefaultCustomerMode();

      await safeSetAuthPersistence(shouldRemember);

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      let result;
      try {
        result = await signInWithPopup(auth, provider);
      } catch (popupErr: any) {
        const isQuotaErr =
          popupErr?.name === 'QuotaExceededError' ||
          String(popupErr?.message || '').toLowerCase().includes('quota');
        if (!isQuotaErr) throw popupErr;

        // Clear bloated localStorage caches aggressively and retry with safe persistence
        reclaimLocalStorageQuota(true);
        try {
          await setPersistence(auth, browserSessionPersistence);
        } catch {
          await setPersistence(auth, inMemoryPersistence).catch(() => {});
        }
        result = await signInWithPopup(auth, provider);
      }

      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
      }
    } catch (error: any) {
      if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
        console.warn("Google sign in notice:", error?.message || error);
      }
      throw error;
    }
  };

  const signInWithEmail = async (email: string, password: string, customRememberMe?: boolean) => {
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    const shouldRemember = customRememberMe !== undefined ? customRememberMe : rememberMe;
    reclaimLocalStorageQuota(false);
    try {
      localStorage.setItem('cc_remember_me', shouldRemember ? 'true' : 'false');
      localStorage.removeItem('cc_demo_mode');
      sessionStorage.removeItem('cc_demo_mode');
    } catch {
      reclaimLocalStorageQuota(true);
    }
    setIsDemoMode(false);
    setDefaultCustomerMode();

    await safeSetAuthPersistence(shouldRemember);

    // 1. Try Firebase Auth sign in
    try {
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      localStorage.removeItem('rm_custom_user_session');
      setUser(credential.user);
      await fetchAndSyncProfile(credential.user);
      return;
    } catch (firebaseErr: any) {
      // 2. If Firebase credentials fail or user is not found in Firebase Auth pool, check default/temporary password
      const defaultCheck = await verifyPasswordAgainstDefaults(cleanEmail, cleanPassword);
      if (defaultCheck.isValid) {
        const isSuperUser = checkIsSuperAdmin(cleanEmail);
        const isJenni = cleanEmail.toLowerCase().trim() === 'jenni@explorewhatif.com';
        const customUid = isSuperUser
          ? 'super_admin_robert'
          : isJenni
            ? 'user_jenni_explorewhatif'
            : `user_${cleanEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

        const fallbackUser: any = {
          uid: customUid,
          email: cleanEmail,
          displayName: isSuperUser 
            ? 'Robert Williams' 
            : isJenni
              ? 'Jenni'
              : cleanEmail.split('@')[0],
          emailVerified: true,
          isAnonymous: false,
          providerData: []
        };

        if (shouldRemember) {
          localStorage.setItem('rm_custom_user_session', JSON.stringify(fallbackUser));
        } else {
          sessionStorage.setItem('rm_custom_user_session', JSON.stringify(fallbackUser));
        }

        setUser(fallbackUser);
        await fetchAndSyncProfile(fallbackUser);
        return;
      }

      if (firebaseErr?.code !== 'auth/user-not-found' && firebaseErr?.code !== 'auth/wrong-password' && firebaseErr?.code !== 'auth/invalid-credential') {
        console.warn("Email sign in notice:", firebaseErr?.message || firebaseErr);
      }
      throw firebaseErr;
    }
  };

  const signUpWithEmail = async (email: string, password: string, displayName?: string, customRememberMe?: boolean) => {
    try {
      const shouldRemember = customRememberMe !== undefined ? customRememberMe : rememberMe;
      reclaimLocalStorageQuota(false);
      try {
        localStorage.setItem('cc_remember_me', shouldRemember ? 'true' : 'false');
        localStorage.removeItem('cc_demo_mode');
        sessionStorage.removeItem('cc_demo_mode');
      } catch {
        reclaimLocalStorageQuota(true);
      }
      setIsDemoMode(false);
      setDefaultCustomerMode();

      await safeSetAuthPersistence(shouldRemember);

      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      
      if (displayName && displayName.trim()) {
        try {
          await updateProfile(credential.user, { displayName: displayName.trim() });
        } catch (e) {
          console.warn("Could not set displayName on user:", e);
        }
      }

      localStorage.removeItem('rm_custom_user_session');
      setUser(credential.user);
      await fetchAndSyncProfile(credential.user);
    } catch (error: any) {
      if (error?.code !== 'auth/email-already-in-use') {
        console.warn("Email sign up notice:", error?.message || error);
      }
      throw error;
    }
  };

  const sendResetPasswordEmail = async (email: string): Promise<{ success: boolean; message: string }> => {
    const cleanEmail = email.trim();
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    
    try {
      let actionSettings = undefined;
      if (currentOrigin && !currentOrigin.startsWith('file:') && !currentOrigin.includes('localhost:0')) {
        actionSettings = {
          url: `${currentOrigin}/?mode=resetPassword`,
          handleCodeInApp: true
        };
      }

      if (actionSettings) {
        try {
          await sendPasswordResetFirebase(auth, cleanEmail, actionSettings);
        } catch (settingsErr: any) {
          // If continue URL domain isn't authorized or fails, fallback cleanly to standard email
          if (settingsErr?.code === 'auth/unauthorized-continue-uri' || settingsErr?.code === 'auth/invalid-continue-uri') {
            await sendPasswordResetFirebase(auth, cleanEmail);
          } else {
            throw settingsErr;
          }
        }
      } else {
        await sendPasswordResetFirebase(auth, cleanEmail);
      }

      return {
        success: true,
        message: `If an account is registered with ${cleanEmail}, a secure password reset link has been dispatched to your inbox. Please check your email and spam/junk folder.`
      };
    } catch (error: any) {
      console.warn("Password reset dispatch note:", error?.code || error?.message || error);
      // Industry-standard uniform response to prevent user account enumeration
      return {
        success: true,
        message: `If an account is registered with ${cleanEmail}, a secure password reset link has been dispatched to your inbox. Please check your email and spam/junk folder.`
      };
    }
  };

  const verifyResetCode = async (code: string): Promise<string> => {
    const cleanCode = code.trim();
    if (!cleanCode) throw new Error("No password reset code provided.");
    return await verifyPasswordResetCode(auth, cleanCode);
  };

  const confirmResetPassword = async (code: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
    const cleanCode = code.trim();
    const cleanPassword = newPassword.trim();
    if (!cleanCode) throw new Error("No password reset code provided.");
    if (!cleanPassword || cleanPassword.length < 6) {
      throw new Error("Password must be at least 6 characters long.");
    }
    await confirmPasswordReset(auth, cleanCode, cleanPassword);
    return {
      success: true,
      message: 'Your password has been successfully updated! You can now sign in with your new password.'
    };
  };

  const updateUserProfile = async (updates: Partial<UserProfile>): Promise<void> => {
    if (!user) throw new Error("No authenticated user session.");

    const targetUid = user.uid;
    const cleanDisplayName = updates.displayName !== undefined ? updates.displayName.trim() : userProfile?.displayName;

    // 1. Update Firebase Auth displayName if available and changed
    if (auth.currentUser && cleanDisplayName && cleanDisplayName !== auth.currentUser.displayName) {
      try {
        await updateProfile(auth.currentUser, { displayName: cleanDisplayName });
      } catch (e) {
        console.warn("Could not update Firebase Auth profile displayName:", e);
      }
    }

    // 2. Update Firestore user document
    const updatedData: Partial<UserProfile> = {
      ...updates,
      displayName: cleanDisplayName || user.displayName || 'Platform User',
      lastActive: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'users', targetUid), updatedData, { merge: true });
    } catch (e) {
      console.warn("Could not save profile updates to Firestore:", e);
    }

    // 3. Update local state
    setUserProfile(prev => prev ? { ...prev, ...updatedData } : null);
    if (updates.lookupOnlyMode !== undefined) {
      setIsLookupOnlyModeState(Boolean(updates.lookupOnlyMode));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(getLookupOnlyStorageKey(targetUid), String(Boolean(updates.lookupOnlyMode)));
        } catch {
          // ignore
        }
      }
    }
    if (cleanDisplayName && user) {
      setUser(prev => prev ? ({ ...prev, displayName: cleanDisplayName } as User) : null);
    }
  };

  const setLookupOnlyMode = useCallback(async (enabled: boolean): Promise<void> => {
    setIsLookupOnlyModeState(enabled);
    if (typeof window !== 'undefined') {
      try {
        if (user?.uid) {
          localStorage.setItem(getLookupOnlyStorageKey(user.uid), String(enabled));
        }
        sessionStorage.removeItem(PENDING_LOOKUP_ONLY_KEY);
      } catch {
        // ignore
      }
    }
    if (!user) return;
    setUserProfile(prev => prev ? { ...prev, lookupOnlyMode: enabled } : prev);
    try {
      await setDoc(doc(db, 'users', user.uid), {
        lookupOnlyMode: enabled,
        lastActive: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      console.warn("Could not persist lookupOnlyMode to Firestore:", e);
    }
  }, [user]);

  const changeUserPassword = async (newPassword: string, currentPassword?: string): Promise<{ success: boolean; message: string }> => {
    const cleanPassword = newPassword.trim();
    if (!cleanPassword || cleanPassword.length < 6) {
      throw new Error("Password must be at least 6 characters long.");
    }
    if (!user || !user.email) {
      throw new Error("No active user session to update password.");
    }

    const email = user.email.toLowerCase().trim();

    // 1. Try Firebase Auth updatePassword if logged in via Firebase
    if (auth.currentUser) {
      try {
        await updateFirebasePassword(auth.currentUser, cleanPassword);
      } catch (fbErr: any) {
        if (fbErr?.code === 'auth/requires-recent-login' && currentPassword) {
          try {
            const credential = EmailAuthProvider.credential(email, currentPassword);
            await reauthenticateWithCredential(auth.currentUser, credential);
            await updateFirebasePassword(auth.currentUser, cleanPassword);
          } catch (reauthErr) {
            console.warn("Firebase re-authentication note:", reauthErr);
          }
        } else {
          console.warn("Firebase updatePassword note:", fbErr);
        }
      }
    }

    // 2. Always persist password override to Firestore & localStorage
    await setUserTemporaryPassword(email, cleanPassword, email);

    return {
      success: true,
      message: "Your password has been successfully updated. You can use it immediately on all devices."
    };
  };

  const adminSetDefaultPassword = async (
    newPassword: string, 
    options?: { allowDefaultPasswordLogin?: boolean; requirePasswordChangeOnFirstLogin?: boolean }
  ): Promise<DefaultPasswordConfig> => {
    const config = await saveDefaultPasswordConfig(
      newPassword, 
      user?.email || 'robertkwilliams.dc@gmail.com',
      options
    );
    return config;
  };

  const adminSetUserPassword = async (userEmail: string, temporaryPassword: string): Promise<UserTemporaryPasswordRecord> => {
    return await setUserTemporaryPassword(userEmail, temporaryPassword, user?.email || 'robertkwilliams.dc@gmail.com');
  };

  const adminDeleteUserPassword = async (userEmail: string): Promise<void> => {
    await deleteUserTemporaryPassword(userEmail);
  };

  const adminGetDefaultPassword = async (): Promise<string> => {
    const config = await getDefaultPasswordConfig();
    return config.defaultPassword;
  };

  
  const connectGmail = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/gmail.compose');
      provider.addScope('https://www.googleapis.com/auth/gmail.send');
      provider.addScope('https://www.googleapis.com/auth/gmail.readonly');
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
        if (typeof window !== 'undefined') {
          localStorage.setItem('rm_gmail_token', credential.accessToken);
          localStorage.setItem('rm_gmail_connected', 'true');
          if (result.user?.email) {
            localStorage.setItem('rm_gmail_email', result.user.email);
          }
        }
        return credential.accessToken;
      }
      return null;
    } catch (e) {
      console.error('Failed to connect Gmail', e);
      throw e;
    }
  };

  const connectGoogleCalendar = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/calendar.events');
      provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
        if (typeof window !== 'undefined') {
          localStorage.setItem('rm_gcal_token', credential.accessToken);
          localStorage.setItem('cc_gcal_token', credential.accessToken);
          localStorage.setItem('rm_gcal_connected', 'true');
          if (result.user?.email) {
            localStorage.setItem('rm_gcal_email', result.user.email);
          }
        }
        return credential.accessToken;
      }
      return null;
    } catch (e) {
      console.error('Failed to connect Google Calendar', e);
      throw e;
    }
  };


  const logOut = async () => {
    cachedAccessToken = null;
    if (typeof window !== 'undefined') {
      const keysToClear = [
        'rm_custom_user_session',
        'cc_demo_mode',
        'rm_pending_lookup_only',
        'rm_gmail_token',
        'rm_gmail_connected',
        'rm_gmail_email',
        'rm_gcal_token',
        'cc_gcal_token',
        'rm_gcal_connected',
        'rm_gcal_email',
        'rm_user_email',
      ];
      keysToClear.forEach((key) => {
        try {
          localStorage.removeItem(key);
          sessionStorage.removeItem(key);
        } catch {
          // ignore storage errors
        }
      });
    }

    setDefaultCustomerMode();
    setIsDemoMode(false);
    setUser(null);
    setUserRole('founder');
    setUserProfile(null);
    setIsLookupOnlyModeState(false);

    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Firebase signOut note:', err);
    }

    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      try {
        window.history.replaceState(null, '', '/');
      } catch {
        // ignore
      }
    }
  };

  const getDemoBypassUrl = useCallback(() => {
    if (typeof window === 'undefined') return '/demo';
    const origin = window.location.origin;
    return `${origin}/demo`;
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      userRole,
      isAdmin, 
      isSuperAdmin: isSuper,
      isDemoMode,
      isLookupOnlyMode,
      setLookupOnlyMode,
      rememberMe,
      setRememberMe,
      userProfile,
      signInWithGoogle, 
      signInWithEmail,
      signUpWithEmail,
      sendResetPasswordEmail,
      verifyResetCode,
      confirmResetPassword,
      updateUserProfile,
      changeUserPassword,
      adminSetDefaultPassword,
      adminSetUserPassword,
      adminDeleteUserPassword,
      adminGetDefaultPassword,
      logOut,
      connectGmail,
      connectGoogleCalendar,
      enterDemoMode,
      exitDemoMode,
      refreshUserProfile,
      getDemoBypassUrl
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

