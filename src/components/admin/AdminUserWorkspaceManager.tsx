import React, { useState, useEffect } from 'react';
import { 
  Users, Building, ShieldCheck, UserCheck, Search, Plus, 
  Trash2, ExternalLink, RefreshCw, Key, DollarSign, MapPin, Tag,
  UserPlus, ShieldAlert, Check, X, Shield, Lock, KeyRound, Copy,
  Sparkles, Eye, EyeOff, AlertCircle, CheckCircle2, UserCog, Send,
  MessageSquareQuote, UserSearch
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { useAuth, checkIsSuperAdmin, UserRole } from '../../lib/auth';
import { 
  getDefaultPasswordConfig, 
  saveDefaultPasswordConfig, 
  setUserTemporaryPassword, 
  deleteUserTemporaryPassword,
  getAllTemporaryPasswords,
  generateStrongPassword,
  DefaultPasswordConfig,
  UserTemporaryPasswordRecord,
  GLOBAL_DEFAULT_PASSWORD_FALLBACK 
} from '../../lib/authConfig';
import { 
  fetchMasterNetworkPermissions, 
  saveMasterNetworkPermissions, 
  fetchMasterNetworkStats, 
  searchMasterNetworkContacts, 
  fetchWarmIntroRequests 
} from '../../lib/linkedInUtils';
import { useCompany } from '../../lib/companyContext';
import { logAuditEvent } from '../../lib/auditLogger';
import { Company, NetworkAccessConfig } from '../../types';

interface PlatformUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  organizationIds?: string[];
  lastActive?: string;
  elevatedBy?: string;
  elevatedAt?: string;
  lookupOnlyMode?: boolean;
}

interface AdminUserWorkspaceManagerProps {
  onNavigateToUsage?: (userEmail?: string) => void;
}

export default function AdminUserWorkspaceManager({ onNavigateToUsage }: AdminUserWorkspaceManagerProps = {}) {
  const { user: currentUser, isSuperAdmin, refreshUserProfile } = useAuth();
  const { setActiveCompanyId } = useCompany();
  const [activeTab, setActiveTab] = useState<'users' | 'companies' | 'passwords' | 'network'>('users');
  const [userFilter, setUserFilter] = useState<'all' | 'admins' | 'founders'>('all');
  
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [temporaryPasswords, setTemporaryPasswords] = useState<UserTemporaryPasswordRecord[]>([]);
  const [defaultPasswordConfig, setDefaultPasswordConfig] = useState<DefaultPasswordConfig>({
    defaultPassword: GLOBAL_DEFAULT_PASSWORD_FALLBACK,
    allowDefaultPasswordLogin: true,
    requirePasswordChangeOnFirstLogin: false,
    updatedAt: new Date().toISOString(),
    updatedBy: 'system'
  });

  // Master LinkedIn Network (Robert Williams - 12,441 Connections) State
  const [networkPermissions, setNetworkPermissions] = useState<NetworkAccessConfig>({
    globalAccessAllUsers: false,
    permittedEmails: [
      'robertkwilliams.dc@gmail.com',
      'robert@capitalcompass.ai',
      'jenni@explorewhatif.com'
    ],
    permittedUserIds: [
      'super_admin_robert',
      'super_admin_robert_cc'
    ],
    updatedAt: new Date().toISOString(),
    updatedBy: 'Robert Williams'
  });
  const [networkStats, setNetworkStats] = useState<{
    totalCount: number;
    ownerName: string;
    ownerRole: string;
    ownerEmail: string;
    sourceFileName: string;
    topCompanies: Array<{ name: string; count: number }>;
    topPositions: Array<{ title: string; count: number }>;
  } | null>(null);
  const [savingNetworkPerms, setSavingNetworkPerms] = useState(false);
  const [networkSearchQuery, setNetworkSearchQuery] = useState('');
  const [networkSearchResults, setNetworkSearchResults] = useState<any[]>([]);
  const [searchingNetwork, setSearchingNetwork] = useState(false);
  const [networkSearchCompanyFilter, setNetworkSearchCompanyFilter] = useState('');
  const [introRequests, setIntroRequests] = useState<any[]>([]);
  const [loadingIntroRequests, setLoadingIntroRequests] = useState(false);

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);
  
  // Elevation Modal / Form State
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<UserRole>('admin');
  const [modalSaving, setModalSaving] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Global Default Password Editor State
  const [editingGlobalPassword, setEditingGlobalPassword] = useState(GLOBAL_DEFAULT_PASSWORD_FALLBACK);
  const [showGlobalPassword, setShowGlobalPassword] = useState(false);
  const [allowDefaultLogin, setAllowDefaultLogin] = useState(true);
  const [requireFirstChange, setRequireFirstChange] = useState(false);
  const [savingGlobalPassword, setSavingGlobalPassword] = useState(false);
  const [copiedGlobalPw, setCopiedGlobalPw] = useState(false);

  // User-Specific Password Modal / Form State
  const [userPasswordModal, setUserPasswordModal] = useState<{
    open: boolean;
    userEmail: string;
    userName: string;
    passwordValue: string;
    saving: boolean;
  }>({
    open: false,
    userEmail: '',
    userName: '',
    passwordValue: '',
    saving: false
  });

  // Provision New User Temporary Password Form State (in Passwords tab)
  const [customUserEmail, setCustomUserEmail] = useState('');
  const [customUserPassword, setCustomUserPassword] = useState('');
  const [savingCustomUserPw, setSavingCustomUserPw] = useState(false);

  const LOCAL_PLATFORM_USERS_KEY = 'rm_platform_users';

  // Resilient multi-tier persistence helpers
  const persistUserRecord = async (user: PlatformUser) => {
    // 1. Update localStorage
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(LOCAL_PLATFORM_USERS_KEY);
        const list: PlatformUser[] = raw ? JSON.parse(raw) : [];
        const emailLower = user.email.toLowerCase().trim();
        const idx = list.findIndex(u => (u.email && u.email.toLowerCase().trim() === emailLower) || u.id === user.id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...user };
        } else {
          list.unshift(user);
        }
        localStorage.setItem(LOCAL_PLATFORM_USERS_KEY, JSON.stringify(list));
      } catch (err) {
        console.warn("Could not save user to localStorage:", err);
      }
    }

    // 2. Persist to server disk store
    try {
      await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user)
      });
    } catch (err) {
      console.warn("Could not persist user to server disk:", err);
    }

    // 3. Persist to Firestore
    try {
      await setDoc(doc(db, 'users', user.id), user, { merge: true });
    } catch (err) {
      console.warn("Could not persist user to Firestore:", err);
    }
  };

  const syncAllUsersToServerAndStorage = async (usersList: PlatformUser[]) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_PLATFORM_USERS_KEY, JSON.stringify(usersList));
      } catch {
        // ignore
      }
    }
    try {
      await fetch('/api/admin/users/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: usersList })
      });
    } catch (err) {
      console.warn("Could not sync users to server disk:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Immediate local storage preview for 0ms latency
      if (typeof window !== 'undefined') {
        try {
          const cachedRaw = localStorage.getItem(LOCAL_PLATFORM_USERS_KEY);
          if (cachedRaw) {
            const cachedList: PlatformUser[] = JSON.parse(cachedRaw);
            if (cachedList && cachedList.length > 0) {
              setUsers(cachedList);
            }
          }
        } catch {
          // ignore
        }
      }

      // 2. Fetch Users across all tiers (Server Disk, Firestore, Passwords)
      const usersMap = new Map<string, PlatformUser>();

      // 2a. Fetch from server disk JSON store
      try {
        const srvRes = await fetch('/api/admin/users');
        if (srvRes.ok) {
          const srvData = await srvRes.json();
          if (srvData?.users && Array.isArray(srvData.users)) {
            srvData.users.forEach((u: PlatformUser) => {
              if (u && u.email) {
                usersMap.set(u.email.toLowerCase().trim(), u);
              }
            });
          }
        }
      } catch (srvErr) {
        console.warn("Could not load users from server disk:", srvErr);
      }

      // 2b. Fetch from Firestore users collection
      try {
        const userSnaps = await getDocs(collection(db, 'users'));
        userSnaps.forEach(docSnap => {
          const data = docSnap.data();
          if (data && data.email) {
            const emailKey = data.email.toLowerCase().trim();
            const existing = usersMap.get(emailKey);
            usersMap.set(emailKey, {
              id: docSnap.id,
              email: data.email,
              displayName: data.displayName || existing?.displayName || data.name || 'User',
              role: data.role || existing?.role || 'founder',
              organizationIds: data.organizationIds || existing?.organizationIds || [],
              lastActive: data.lastActive || existing?.lastActive,
              elevatedBy: data.elevatedBy || existing?.elevatedBy,
              elevatedAt: data.elevatedAt || existing?.elevatedAt,
              lookupOnlyMode: data.lookupOnlyMode !== undefined ? Boolean(data.lookupOnlyMode) : Boolean(existing?.lookupOnlyMode),
            });
          }
        });
      } catch (userErr: any) {
        console.warn("Could not read users collection from Firestore:", userErr?.message || userErr);
      }

      // 2c. Fetch Password Configurations & merge temporary password users
      let tempPasswords: UserTemporaryPasswordRecord[] = [];
      try {
        const pwConfig = await getDefaultPasswordConfig();
        setDefaultPasswordConfig(pwConfig);
        setEditingGlobalPassword(pwConfig.defaultPassword);
        setAllowDefaultLogin(pwConfig.allowDefaultPasswordLogin);
        setRequireFirstChange(pwConfig.requirePasswordChangeOnFirstLogin);

        tempPasswords = await getAllTemporaryPasswords();
        setTemporaryPasswords(tempPasswords);

        // Ensure every user who has a temporary password is in the usersMap
        tempPasswords.forEach(tp => {
          if (tp && tp.email) {
            const emailKey = tp.email.toLowerCase().trim();
            if (!usersMap.has(emailKey)) {
              usersMap.set(emailKey, {
                id: `auth_${emailKey.replace(/[^a-z0-9]/g, '_')}`,
                email: tp.email,
                displayName: tp.email.split('@')[0],
                role: checkIsSuperAdmin(tp.email) ? 'system_admin' : 'founder',
                organizationIds: [],
                lastActive: `Password set by ${tp.setBy}`,
                elevatedBy: tp.setBy,
                elevatedAt: tp.setAt
              });
            }
          }
        });
      } catch (pwErr) {
        console.warn("Could not load password configs:", pwErr);
      }

      // 2d. Ensure current user is in usersMap
      if (currentUser && currentUser.email) {
        const currEmailKey = currentUser.email.toLowerCase().trim();
        if (!usersMap.has(currEmailKey)) {
          usersMap.set(currEmailKey, {
            id: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName || 'Current User',
            role: checkIsSuperAdmin(currentUser.email) ? 'system_admin' : 'admin',
            organizationIds: [],
            lastActive: 'Active Now'
          });
        }
      }

      // 2e. Ensure root super admin (Robert Williams) is listed and elevated
      const rootAdmins = [
        { email: 'robertkwilliams.dc@gmail.com', name: 'Robert Williams', id: 'super_admin_robert' },
        { email: 'robert@capitalcompass.ai', name: 'Robert Williams', id: 'super_admin_robert_cc' }
      ];

      for (const admin of rootAdmins) {
        const adminKey = admin.email.toLowerCase().trim();
        const existing = usersMap.get(adminKey);
        if (!existing) {
          usersMap.set(adminKey, {
            id: currentUser?.email?.toLowerCase() === adminKey ? currentUser.uid : admin.id,
            email: admin.email,
            displayName: admin.name,
            role: 'system_admin',
            organizationIds: [],
            lastActive: 'Platform Creator'
          });
        } else {
          existing.role = 'system_admin';
          if (!existing.displayName || existing.displayName === 'Unnamed User') {
            existing.displayName = admin.name;
          }
        }
      }

      // 2f. Ensure Jenni is seeded as Founder / Workspace Member
      const jenniEmailKey = 'jenni@explorewhatif.com';
      const existingJenni = usersMap.get(jenniEmailKey);
      if (!existingJenni) {
        usersMap.set(jenniEmailKey, {
          id: currentUser?.email?.toLowerCase() === jenniEmailKey ? currentUser.uid : 'user_jenni_explorewhatif',
          email: jenniEmailKey,
          displayName: 'Jenni',
          role: 'founder',
          organizationIds: [],
          lastActive: 'Active 1d ago'
        });
      } else {
        if (!existingJenni.displayName || existingJenni.displayName === 'Unnamed User') {
          existingJenni.displayName = 'Jenni';
        }
      }

      // 2g. Consolidate and sort final users list (Super admins first, then alphabetical)
      const finalUsers = Array.from(usersMap.values()).sort((a, b) => {
        const aIsSuper = checkIsSuperAdmin(a.email);
        const bIsSuper = checkIsSuperAdmin(b.email);
        if (aIsSuper && !bIsSuper) return -1;
        if (!aIsSuper && bIsSuper) return 1;
        return a.displayName.localeCompare(b.displayName);
      });

      setUsers(finalUsers);

      // 2h. Sync to localStorage, server disk, and Firestore
      syncAllUsersToServerAndStorage(finalUsers);
      finalUsers.forEach(u => {
        setDoc(doc(db, 'users', u.id), u, { merge: true }).catch(() => {});
      });

      // 4. Fetch Master LinkedIn Network Permissions & Stats
      try {
        const [permsData, statsData, introsData] = await Promise.all([
          fetchMasterNetworkPermissions().catch(() => null),
          fetchMasterNetworkStats().catch(() => null),
          fetchWarmIntroRequests().catch(() => null)
        ]);
        if (permsData?.permissions) setNetworkPermissions(permsData.permissions);
        if (statsData?.stats) setNetworkStats(statsData.stats);
        if (introsData?.requests) setIntroRequests(introsData.requests);
      } catch (netErr) {
        console.warn("Could not load network permissions/stats:", netErr);
      }

    } catch (err) {
      console.error("Error loading users and companies:", err);
    } finally {
      setLoading(false);
    }
  };

  // Master Network Access Handlers
  const handleToggleUserNetworkAccess = async (targetEmail: string, targetUserId?: string) => {
    const emailLower = targetEmail.toLowerCase().trim();
    const currentlyPermitted = networkPermissions.permittedEmails.some(e => e.toLowerCase() === emailLower);
    
    const newPermittedEmails = currentlyPermitted
      ? networkPermissions.permittedEmails.filter(e => e.toLowerCase() !== emailLower)
      : [...networkPermissions.permittedEmails, emailLower];
    
    const newPermittedUserIds = targetUserId
      ? (currentlyPermitted
          ? networkPermissions.permittedUserIds.filter(id => id !== targetUserId)
          : [...networkPermissions.permittedUserIds, targetUserId])
      : networkPermissions.permittedUserIds;

    setSavingNetworkPerms(true);
    try {
      const result = await saveMasterNetworkPermissions({
        globalAccessAllUsers: networkPermissions.globalAccessAllUsers,
        permittedEmails: newPermittedEmails,
        permittedUserIds: newPermittedUserIds,
        updatedBy: currentUser?.displayName || currentUser?.email || 'Robert Williams'
      });
      if (result?.permissions) {
        setNetworkPermissions(result.permissions);
      }
      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: currentlyPermitted ? 'Network Access Revoked' : 'Network Access Granted',
        details: `${currentlyPermitted ? 'Revoked' : 'Granted'} access to Robert Williams master network for ${targetEmail}`,
        status: 'info'
      });
      showNotification(
        currentlyPermitted 
          ? `Revoked master LinkedIn network access for ${targetEmail}`
          : `Granted Robert Williams' 12,441 LinkedIn connections to ${targetEmail}`
      );
    } catch (err: any) {
      console.error('Error updating network access:', err);
      alert('Could not update network access: ' + err.message);
    } finally {
      setSavingNetworkPerms(false);
    }
  };

  const handleToggleGlobalNetworkAccess = async (newValue: boolean) => {
    setSavingNetworkPerms(true);
    try {
      const result = await saveMasterNetworkPermissions({
        globalAccessAllUsers: newValue,
        permittedEmails: networkPermissions.permittedEmails,
        permittedUserIds: networkPermissions.permittedUserIds,
        updatedBy: currentUser?.displayName || currentUser?.email || 'Robert Williams'
      });
      if (result?.permissions) {
        setNetworkPermissions(result.permissions);
      }
      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: 'Global Network Access Changed',
        details: `Set global network access to: ${newValue ? 'ENABLED (ALL USERS)' : 'RESTRICTED (SELECTED ONLY)'}`,
        status: newValue ? 'warning' : 'info'
      });
      showNotification(
        newValue
          ? "Global Network Access ACTIVE: All platform users can now access Robert Williams' 12,441 contacts!"
          : "Global Access Disabled: Network access restricted to specifically granted users."
      );
    } catch (err: any) {
      console.error('Error updating global access:', err);
      alert('Could not update global access: ' + err.message);
    } finally {
      setSavingNetworkPerms(false);
    }
  };

  const handleGrantAllUsersNetwork = async () => {
    const allEmails = users.map(u => u.email.toLowerCase().trim()).filter(Boolean);
    const allIds = users.map(u => u.id).filter(Boolean);
    setSavingNetworkPerms(true);
    try {
      const result = await saveMasterNetworkPermissions({
        globalAccessAllUsers: networkPermissions.globalAccessAllUsers,
        permittedEmails: allEmails,
        permittedUserIds: allIds,
        updatedBy: currentUser?.displayName || currentUser?.email || 'Robert Williams'
      });
      if (result?.permissions) {
        setNetworkPermissions(result.permissions);
      }
      showNotification(`Granted master network access to all ${allEmails.length} registered platform users.`);
    } catch (err: any) {
      alert('Failed: ' + err.message);
    } finally {
      setSavingNetworkPerms(false);
    }
  };

  const handleRevokeNonAdminsNetwork = async () => {
    const adminEmails = users
      .filter(u => u.role === 'admin' || u.role === 'system_admin' || checkIsSuperAdmin(u.email))
      .map(u => u.email.toLowerCase().trim());
    const adminIds = users
      .filter(u => u.role === 'admin' || u.role === 'system_admin' || checkIsSuperAdmin(u.email))
      .map(u => u.id);

    setSavingNetworkPerms(true);
    try {
      const result = await saveMasterNetworkPermissions({
        globalAccessAllUsers: false,
        permittedEmails: adminEmails,
        permittedUserIds: adminIds,
        updatedBy: currentUser?.displayName || currentUser?.email || 'Robert Williams'
      });
      if (result?.permissions) {
        setNetworkPermissions(result.permissions);
      }
      showNotification('Restricted network access to Platform Administrators only.');
    } catch (err: any) {
      alert('Failed: ' + err.message);
    } finally {
      setSavingNetworkPerms(false);
    }
  };

  const handleSearchMasterNetwork = async (query: string, company?: string) => {
    setSearchingNetwork(true);
    try {
      const res = await searchMasterNetworkContacts({
        query: query.trim(),
        company: company?.trim(),
        limit: 40,
        userEmail: currentUser?.email || 'RobertKWilliams.DC@gmail.com',
        userId: currentUser?.uid || ''
      });
      if (res?.contacts) {
        setNetworkSearchResults(res.contacts);
      }
    } catch (err) {
      console.warn('Network search error:', err);
    } finally {
      setSearchingNetwork(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const showNotification = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 4500);
  };

  const handleRoleChange = async (userId: string, targetEmail: string, newRole: UserRole) => {
    // Prevent accidental demotion of root super admins
    if (checkIsSuperAdmin(targetEmail) && newRole !== 'system_admin') {
      alert(`${targetEmail} is designated as a Root Super Admin and cannot be demoted.`);
      return;
    }

    setUpdatingRoleId(userId);
    try {
      const isElevation = newRole === 'admin' || newRole === 'system_admin';
      const existingUser = users.find(u => u.id === userId || (u.email && u.email.toLowerCase() === targetEmail.toLowerCase()));
      const updates: any = { 
        role: newRole,
        elevatedBy: isElevation ? (currentUser?.email || 'Robert Williams') : null,
        elevatedAt: isElevation ? new Date().toISOString() : null,
      };

      if (existingUser) {
        const updatedUser: PlatformUser = { ...existingUser, ...updates };
        await persistUserRecord(updatedUser);
      } else {
        await setDoc(doc(db, 'users', userId), updates, { merge: true });
      }
      setUsers(prev => prev.map(u => (u.id === userId || (u.email && u.email.toLowerCase() === targetEmail.toLowerCase())) ? { ...u, ...updates } : u));
      
      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: isElevation ? 'Admin Privilege Granted' : 'User Role Modified',
        details: `Set role for ${targetEmail} (${userId}) to ${newRole}`,
        status: isElevation ? 'info' : 'warning',
      });

      showNotification(`Role updated for ${targetEmail} to ${newRole.toUpperCase()}`);
    } catch (e) {
      console.error("Failed to update role:", e);
      alert("Could not update role. Ensure admin permissions are active.");
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleToggleUserLookupOnly = async (targetUser: PlatformUser) => {
    const nextValue = !targetUser.lookupOnlyMode;
    setUpdatingRoleId(targetUser.id);
    try {
      const updatedUser: PlatformUser = { ...targetUser, lookupOnlyMode: nextValue };
      await persistUserRecord(updatedUser);
      setUsers(prev =>
        prev.map(u =>
          u.id === targetUser.id || u.email.toLowerCase() === targetUser.email.toLowerCase()
            ? { ...u, lookupOnlyMode: nextValue }
            : u
        )
      );

      if (currentUser?.email && targetUser.email.toLowerCase() === currentUser.email.toLowerCase()) {
        await refreshUserProfile();
      }

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: nextValue ? 'Lookup-Only Mode Enabled' : 'Full Workspace Restored',
        details: `Set Lookup-Only Mode for ${targetUser.email} to ${nextValue ? 'ON' : 'OFF'}`,
        status: 'info',
      });

      showNotification(
        nextValue
          ? `${targetUser.email} set to Lookup-Only Mode (will land directly on /lookup).`
          : `${targetUser.email} restored to Full RainMaker Workspace.`
      );
    } catch (e) {
      console.error('Failed to update Lookup-Only preference:', e);
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleCreateOrElevateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;

    setModalSaving(true);
    try {
      const email = newAdminEmail.trim().toLowerCase();
      const existingUser = users.find(u => u.email.toLowerCase() === email);

      if (existingUser) {
        await handleRoleChange(existingUser.id, existingUser.email, newAdminRole);
      } else {
        const newUid = `auth_${email.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const newProfile: PlatformUser = {
          id: newUid,
          email,
          displayName: newAdminName.trim() || email.split('@')[0],
          role: newAdminRole,
          organizationIds: [],
          elevatedBy: currentUser?.email || 'Robert Williams',
          elevatedAt: new Date().toISOString(),
          lastActive: 'Pre-authorized (Pending Sign-in)'
        };

        await persistUserRecord(newProfile);
        setUsers(prev => [newProfile, ...prev]);

        // Automatically provision default password for new admin
        await setUserTemporaryPassword(email, defaultPasswordConfig.defaultPassword, currentUser?.email || 'Robert Williams');
        const updatedTemp = await getAllTemporaryPasswords();
        setTemporaryPasswords(updatedTemp);

        logAuditEvent({
          actorUid: currentUser?.uid || 'sys_admin',
          actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
          category: 'USER_MANAGEMENT',
          action: 'Pre-authorized Admin Granted',
          details: `Pre-authorized ${email} as ${newAdminRole} with default password access`,
          status: 'info',
        });

        showNotification(`Pre-authorized ${email} as ${newAdminRole.toUpperCase()} with active default password.`);
      }

      setShowAddAdminModal(false);
      setNewAdminEmail('');
      setNewAdminName('');
      setNewAdminRole('admin');
    } catch (err) {
      console.error("Error creating/elevating admin:", err);
      alert("Error saving elevation record.");
    } finally {
      setModalSaving(false);
    }
  };

  const handleDeleteUser = async (userId: string, targetEmail: string) => {
    if (checkIsSuperAdmin(targetEmail)) {
      alert("Root Super Admin cannot be deleted.");
      return;
    }
    if (!confirm(`Are you sure you want to remove user ${targetEmail} from the platform?`)) {
      return;
    }

    try {
      // 1. Delete from Firestore
      try {
        await deleteDoc(doc(db, 'users', userId));
      } catch (e) {
        console.warn("Could not delete from Firestore:", e);
      }
      // 2. Delete temporary password if any
      try {
        await deleteUserTemporaryPassword(targetEmail);
      } catch (e) {
        console.warn("Could not delete temporary password:", e);
      }
      // 3. Delete from server disk
      try {
        await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
      } catch (e) {
        console.warn("Could not delete from server disk:", e);
      }
      // 4. Update local state and localStorage
      setUsers(prev => {
        const updated = prev.filter(u => u.id !== userId && u.email.toLowerCase() !== targetEmail.toLowerCase());
        if (typeof window !== 'undefined') {
          localStorage.setItem(LOCAL_PLATFORM_USERS_KEY, JSON.stringify(updated));
        }
        return updated;
      });

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: 'User Removed',
        details: `Removed user ${targetEmail} (${userId}) from platform`,
        status: 'warning'
      });

      showNotification(`User ${targetEmail} successfully removed.`);
    } catch (err: any) {
      alert("Error removing user: " + err.message);
    }
  };

  const handleSaveGlobalPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPassword = editingGlobalPassword.trim();
    if (!cleanPassword) {
      alert("Please enter a valid default password.");
      return;
    }

    setSavingGlobalPassword(true);
    try {
      const updated = await saveDefaultPasswordConfig(cleanPassword, currentUser?.email || 'robertkwilliams.dc@gmail.com', {
        allowDefaultPasswordLogin: allowDefaultLogin,
        requirePasswordChangeOnFirstLogin: requireFirstChange
      });

      setDefaultPasswordConfig(updated);
      setEditingGlobalPassword(updated.defaultPassword);

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'SECURITY',
        action: 'Platform Default Password Updated',
        details: `Updated platform default password (length: ${cleanPassword.length} chars, allowLogin: ${allowDefaultLogin})`,
        status: 'warning'
      });

      showNotification("Platform Default Password successfully updated across all modules.");
    } catch (err) {
      console.error("Failed to update default password:", err);
      alert("Error saving default password configuration.");
    } finally {
      setSavingGlobalPassword(false);
    }
  };

  const handleGenerateRandomPassword = () => {
    const generated = generateStrongPassword();
    setEditingGlobalPassword(generated);
  };

  const handleOpenUserPasswordModal = (user: PlatformUser) => {
    setUserPasswordModal({
      open: true,
      userEmail: user.email,
      userName: user.displayName,
      passwordValue: defaultPasswordConfig.defaultPassword || GLOBAL_DEFAULT_PASSWORD_FALLBACK,
      saving: false
    });
  };

  const handleSaveUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPasswordModal.userEmail || !userPasswordModal.passwordValue.trim()) return;

    setUserPasswordModal(prev => ({ ...prev, saving: true }));
    try {
      const rec = await setUserTemporaryPassword(
        userPasswordModal.userEmail, 
        userPasswordModal.passwordValue.trim(), 
        currentUser?.email || 'Robert Williams'
      );

      const all = await getAllTemporaryPasswords();
      setTemporaryPasswords(all);

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: 'User Password Assigned',
        details: `Assigned custom password for user: ${userPasswordModal.userEmail}`,
        status: 'info'
      });

      showNotification(`Default password successfully configured for ${userPasswordModal.userEmail}`);
      setUserPasswordModal({ open: false, userEmail: '', userName: '', passwordValue: '', saving: false });
    } catch (err) {
      console.error("Error setting user password:", err);
      alert("Could not save user password.");
      setUserPasswordModal(prev => ({ ...prev, saving: false }));
    }
  };

  const handleCreateCustomUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUserEmail.trim()) return;

    const email = customUserEmail.trim().toLowerCase();
    const pw = customUserPassword.trim() || defaultPasswordConfig.defaultPassword;

    setSavingCustomUserPw(true);
    try {
      await setUserTemporaryPassword(email, pw, currentUser?.email || 'Robert Williams');
      const all = await getAllTemporaryPasswords();
      setTemporaryPasswords(all);

      // Ensure user profile exists in persistent multi-tier store
      const existingUser = users.find(u => u.email.toLowerCase() === email);
      if (!existingUser) {
        const newUid = `auth_${email.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const newUser: PlatformUser = {
          id: newUid,
          email,
          displayName: email.split('@')[0],
          role: 'founder',
          organizationIds: [],
          elevatedBy: currentUser?.email || 'Robert Williams',
          elevatedAt: new Date().toISOString(),
          lastActive: `Password set by ${currentUser?.email || 'Robert Williams'}`
        };
        await persistUserRecord(newUser);
        setUsers(prev => [newUser, ...prev]);
      }

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: 'Temporary Password Provisioned',
        details: `Provisioned password for ${email}`,
        status: 'info'
      });

      showNotification(`Password configured for ${email}: ${pw}`);
      setCustomUserEmail('');
      setCustomUserPassword('');
    } catch (err) {
      console.error("Error provisioning password:", err);
      alert("Could not provision password.");
    } finally {
      setSavingCustomUserPw(false);
    }
  };

  const handleRevokeUserPassword = async (email: string) => {
    if (!confirm(`Revoke temporary password access for ${email}?`)) return;

    try {
      await deleteUserTemporaryPassword(email);
      setTemporaryPasswords(prev => prev.filter(p => p.email.toLowerCase() !== email.toLowerCase()));

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'SECURITY',
        action: 'Temporary Password Revoked',
        details: `Revoked password for ${email}`,
        status: 'warning'
      });

      showNotification(`Password access revoked for ${email}`);
    } catch (err) {
      console.error("Error revoking password:", err);
      alert("Could not revoke password.");
    }
  };

  const handleDeleteCompany = async (companyId: string, companyName: string) => {
    try {
      await deleteDoc(doc(db, 'companies', companyId));
      setCompanies(prev => prev.filter(c => c.id !== companyId));
      setDeletingCompanyId(null);

      logAuditEvent({
        actorUid: currentUser?.uid || 'sys_admin',
        actorEmail: currentUser?.email || 'robertkwilliams.dc@gmail.com',
        category: 'USER_MANAGEMENT',
        action: 'Company Profile Purged',
        details: `Deleted company workspace: ${companyName} (${companyId})`,
        status: 'warning',
      });
    } catch (e) {
      console.error("Failed to delete company:", e);
      alert("Failed to delete company.");
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;
    if (userFilter === 'admins') return u.role === 'admin' || u.role === 'system_admin' || checkIsSuperAdmin(u.email);
    if (userFilter === 'founders') return u.role === 'founder' || u.role === 'viewer';
    return true;
  });

  const filteredCompanies = companies.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.sectors && c.sectors.join(' ').toLowerCase().includes(searchTerm.toLowerCase())) ||
    (c.headquarters && c.headquarters.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {actionNotice && (
        <div className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl shadow-lg flex items-center justify-between border border-slate-700 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{actionNotice}</span>
          </div>
          <button onClick={() => setActionNotice(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header and Tab Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            Platform Access, Default Passwords & Elevation
          </h3>
          <p className="text-slate-500 text-xs mt-0.5">
            Administered by Robert Williams. Grant Capital & Customer admin elevations, create default passwords, and manage workspaces.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'users' && (
            <button
              onClick={() => setShowAddAdminModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Elevate User to Admin
            </button>
          )}

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button 
              onClick={() => setActiveTab('users')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${activeTab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Users ({users.length})
            </button>
            <button 
              onClick={() => setActiveTab('passwords')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${activeTab === 'passwords' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-600" />
              Default Passwords ({temporaryPasswords.length})
            </button>
            <button 
              onClick={() => setActiveTab('companies')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${activeTab === 'companies' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <Building className="w-3.5 h-3.5" />
              Companies ({companies.length})
            </button>
            <button 
              onClick={() => {
                setActiveTab('network');
                if (networkSearchResults.length === 0) {
                  handleSearchMasterNetwork('');
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${activeTab === 'network' ? 'bg-white text-purple-700 shadow-xs ring-1 ring-purple-200' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <span>👑</span>
              Master Network (12.4k)
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar for Users and Companies */}
      {activeTab !== 'passwords' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input 
              type="text"
              placeholder={activeTab === 'users' ? "Search users by name, email, or role..." : "Search companies by name, sector, or HQ..."}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-3">
            {activeTab === 'users' && (
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                <button
                  onClick={() => setUserFilter('all')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${userFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  All ({users.length})
                </button>
                <button
                  onClick={() => setUserFilter('admins')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${userFilter === 'admins' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Admins ({users.filter(u => u.role === 'admin' || u.role === 'system_admin' || checkIsSuperAdmin(u.email)).length})
                </button>
                <button
                  onClick={() => setUserFilter('founders')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${userFilter === 'founders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Founders ({users.filter(u => u.role === 'founder' || u.role === 'viewer').length})
                </button>
              </div>
            )}

            <button 
              onClick={loadData}
              disabled={loading}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Reload
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: USERS TABLE */}
      {activeTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-slate-500 text-xs">Loading platform users...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No users matching search filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="px-4 py-3">User & Email</th>
                    <th className="px-4 py-3">Role Tier (Capital & Customer)</th>
                    <th className="px-4 py-3">Landing Mode</th>
                    <th className="px-4 py-3">Master Network (12.4k Contacts)</th>
                    <th className="px-4 py-3">Elevation Authority</th>
                    <th className="px-4 py-3">Credentials & Password</th>
                    <th className="px-4 py-3 text-right">Role Elevation Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map(u => {
                    const isUserSuperAdmin = checkIsSuperAdmin(u.email);
                    const hasActiveTempPassword = temporaryPasswords.some(tp => tp.email.toLowerCase() === u.email.toLowerCase());

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="font-semibold text-slate-900">{u.displayName}</div>
                            {isUserSuperAdmin && (
                              <span className="bg-purple-100 text-purple-800 border border-purple-300 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded">
                                Root Owner
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 text-[11px] font-mono">{u.email}</div>
                          {u.elevatedAt && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Elevated on {new Date(u.elevatedAt).toLocaleDateString()}
                            </div>
                          )}
                        </td>
                        
                        <td className="px-4 py-3">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${
                            isUserSuperAdmin ? 'bg-purple-50 text-purple-700 border-purple-200' :
                            u.role === 'system_admin' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                            u.role === 'admin' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}>
                            {isUserSuperAdmin ? (
                              <>
                                <Shield className="w-3 h-3 text-purple-600" />
                                ROOT SUPER ADMIN
                              </>
                            ) : u.role === 'system_admin' ? (
                              <>
                                <ShieldCheck className="w-3 h-3 text-indigo-600" />
                                SYSTEM ADMIN
                              </>
                            ) : u.role === 'admin' ? (
                              <>
                                <ShieldCheck className="w-3 h-3 text-blue-600" />
                                PLATFORM ADMIN
                              </>
                            ) : (
                              'FOUNDER'
                            )}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={updatingRoleId === u.id}
                            onClick={() => handleToggleUserLookupOnly(u)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              u.lookupOnlyMode
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                            title={
                              u.lookupOnlyMode
                                ? 'User lands directly on /lookup with a streamlined sidebar. Click to restore full workspace.'
                                : 'Click to set this user to Lookup-Only Mode (direct landing on /lookup)'
                            }
                          >
                            <UserSearch className={`w-3 h-3 ${u.lookupOnlyMode ? 'text-indigo-600' : 'text-slate-400'}`} />
                            <span>{u.lookupOnlyMode ? 'Lookup-Only' : 'Full Workspace'}</span>
                          </button>
                        </td>

                        <td className="px-4 py-3">
                          {isUserSuperAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold">
                              <span>👑</span> Owner (12,441)
                            </span>
                          ) : networkPermissions.globalAccessAllUsers ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[11px] font-semibold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Active (Global Policy)
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              {networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase()) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded font-semibold text-[11px]">
                                  <Check className="w-3 h-3 text-purple-600" />
                                  Granted
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded text-[11px]">
                                  <Lock className="w-3 h-3 text-slate-400" />
                                  Restricted
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleUserNetworkAccess(u.email, u.id)}
                                disabled={savingNetworkPerms}
                                className={`text-[11px] font-semibold underline cursor-pointer transition-colors ${
                                  networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase())
                                    ? 'text-rose-600 hover:text-rose-800'
                                    : 'text-purple-600 hover:text-purple-800'
                                }`}
                              >
                                {networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase()) ? 'Revoke' : 'Grant'}
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-slate-500 text-[11px]">
                          {isUserSuperAdmin ? (
                            <span className="text-purple-700 font-medium font-mono">Platform Creator</span>
                          ) : u.elevatedBy ? (
                            <div>
                              <span className="text-slate-400">By:</span> <span className="font-medium text-slate-700">{u.elevatedBy}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Standard Onboarding</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleOpenUserPasswordModal(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg text-[11px] transition-colors border border-slate-200"
                              title="Set or reset default password for user"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                              <span>Set Password</span>
                            </button>
                            {hasActiveTempPassword && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-semibold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Active
                              </span>
                            )}
                            {onNavigateToUsage && (
                              <button
                                onClick={() => onNavigateToUsage(u.email)}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-lg text-[11px] transition-colors border border-emerald-200 ml-1"
                                title="Inspect compute usage and price modeling for this user"
                              >
                                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Usage</span>
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-right">
                          {isUserSuperAdmin ? (
                            <div className="text-[11px] text-slate-400 italic flex items-center justify-end gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-slate-400" />
                              Protected Super Admin
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <select 
                                value={u.role}
                                disabled={updatingRoleId === u.id}
                                onChange={(e) => handleRoleChange(u.id, u.email, e.target.value as UserRole)}
                                className="bg-slate-50 border border-slate-300 rounded-md px-2 py-1 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="admin">Platform Admin (Elevated)</option>
                                <option value="system_admin">System Admin</option>
                                <option value="founder">Founder / Workspace Member</option>
                                <option value="viewer">Read-Only Viewer</option>
                              </select>
                              {updatingRoleId === u.id && <span className="text-[10px] text-blue-600 animate-pulse font-medium">Updating...</span>}
                              
                              {u.role === 'founder' || u.role === 'viewer' ? (
                                <button
                                  onClick={() => handleRoleChange(u.id, u.email, 'admin')}
                                  disabled={updatingRoleId === u.id}
                                  className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-[11px] font-semibold transition-colors border border-blue-200"
                                >
                                  Elevate to Admin
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleRoleChange(u.id, u.email, 'founder')}
                                  disabled={updatingRoleId === u.id}
                                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[11px] font-medium transition-colors"
                                >
                                  Revoke Admin
                                </button>
                              )}

                              <button
                                onClick={() => handleDeleteUser(u.id, u.email)}
                                className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-colors ml-0.5 cursor-pointer"
                                title={`Remove ${u.email} from platform`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEFAULT PASSWORDS & ACCESS CONTROL */}
      {activeTab === 'passwords' && (
        <div className="space-y-6">
          {/* Card 1: Platform-Wide Default Password Configuration */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Platform Global Default Password</h4>
                  <p className="text-slate-500 text-xs">
                    Super Admins can create and update the default password used for workspace onboarding, emergency access, and password resets.
                  </p>
                </div>
              </div>

              <div className="text-[11px] text-slate-400">
                Last updated: <span className="font-semibold text-slate-700">{new Date(defaultPasswordConfig.updatedAt).toLocaleString()}</span>
              </div>
            </div>

            <form onSubmit={handleSaveGlobalPassword} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Platform Default Password
                  </label>
                  <div className="relative">
                    <input
                      type={showGlobalPassword ? 'text' : 'password'}
                      value={editingGlobalPassword}
                      onChange={e => setEditingGlobalPassword(e.target.value)}
                      required
                      placeholder="e.g. RainMaker2026!"
                      className="w-full pl-3 pr-20 py-2.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                    <div className="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowGlobalPassword(!showGlobalPassword)}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded"
                        title={showGlobalPassword ? "Hide password" : "Show password"}
                      >
                        {showGlobalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(editingGlobalPassword);
                          setCopiedGlobalPw(true);
                          setTimeout(() => setCopiedGlobalPw(false), 2000);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded"
                        title="Copy password to clipboard"
                      >
                        {copiedGlobalPw ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateRandomPassword}
                    className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors border border-slate-300"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Generate Strong Password</span>
                  </button>

                  <button
                    type="submit"
                    disabled={savingGlobalPassword || !editingGlobalPassword.trim()}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
                  >
                    {savingGlobalPassword ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Default Password</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Policy Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={allowDefaultLogin}
                    onChange={e => setAllowDefaultLogin(e.target.checked)}
                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Allow Default Password Login</div>
                    <div className="text-[11px] text-slate-500">Enable team members and invited admins to sign in using the default password.</div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={requireFirstChange}
                    onChange={e => setRequireFirstChange(e.target.checked)}
                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Prompt Password Update on First Sign-in</div>
                    <div className="text-[11px] text-slate-500">Encourage users to customize their personal credentials after initial login.</div>
                  </div>
                </label>
              </div>
            </form>
          </div>

          {/* Card 2: User-Specific Default & Temporary Passwords */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                  <UserCog className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Provision Default Password for User / Email</h4>
                  <p className="text-slate-500 text-xs">
                    Create a custom password for a specific user (e.g. jenni@explorewhatif.com) or team member.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCreateCustomUserPassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  User Account Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. jenni@explorewhatif.com"
                  value={customUserEmail}
                  onChange={e => setCustomUserEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Temporary / Default Password
                </label>
                <input
                  type="text"
                  placeholder={defaultPasswordConfig.defaultPassword || "RainMaker2026!"}
                  value={customUserPassword}
                  onChange={e => setCustomUserPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={savingCustomUserPw || !customUserEmail.trim()}
                  className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
                >
                  {savingCustomUserPw ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-3.5 h-3.5" />
                      <span>Provision Password</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Active User Passwords Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-4">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 font-semibold text-xs text-slate-700 flex items-center justify-between">
                <span>Active User Password Overrides ({temporaryPasswords.length})</span>
                <span className="text-[11px] text-slate-500 font-normal">Stored in Firestore & securely verified at login</span>
              </div>

              {temporaryPasswords.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No individual password overrides active. All users utilize the platform default password.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/50 text-slate-500 font-medium border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2">User Email</th>
                        <th className="px-4 py-2">Active Password</th>
                        <th className="px-4 py-2">Provisioned By</th>
                        <th className="px-4 py-2">Date Set</th>
                        <th className="px-4 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {temporaryPasswords.map(tp => (
                        <tr key={tp.email} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-semibold text-slate-900 font-mono">
                            {tp.email}
                          </td>
                          <td className="px-4 py-2.5">
                            <code className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-mono font-bold text-xs border border-slate-200">
                              {tp.temporaryPassword}
                            </code>
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 text-[11px]">
                            {tp.setBy || 'System'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400 text-[11px]">
                            {tp.setAt ? new Date(tp.setAt).toLocaleDateString() : 'Active'}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(`Email: ${tp.email}\nPassword: ${tp.temporaryPassword}`);
                                  showNotification(`Copied login credentials for ${tp.email}`);
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-medium transition-colors flex items-center gap-1"
                                title="Copy email and password"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </button>
                              <button
                                onClick={() => handleRevokeUserPassword(tp.email)}
                                className="px-2 py-1 text-red-600 hover:bg-red-50 rounded text-[11px] font-medium transition-colors"
                              >
                                Revoke
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Elevate User Modal */}
      {showAddAdminModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 text-slate-900 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Assign Admin Elevation Rights</h4>
                  <p className="text-slate-500 text-[11px]">Authorize an account for Capital & Customer admin privileges.</p>
                </div>
              </div>
              <button 
                onClick={() => setShowAddAdminModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOrElevateAdmin} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  User Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. jenni@explorewhatif.com"
                  value={newAdminEmail}
                  onChange={e => setNewAdminEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Default password access will be pre-configured automatically upon elevation.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name / Display Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Jenni"
                  value={newAdminName}
                  onChange={e => setNewAdminName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Administrative Role
                </label>
                <select
                  value={newAdminRole}
                  onChange={e => setNewAdminRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                >
                  <option value="admin">Platform Admin (Capital & Customer console access)</option>
                  <option value="system_admin">System Administrator (Full access & diagnostic tooling)</option>
                </select>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-[11px] text-blue-800">
                <p className="font-semibold">Elevation Authorization</p>
                <p className="mt-0.5 text-blue-700">
                  This action grants administrator access across both Capital and Customer workspaces.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAdminModal(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSaving || !newAdminEmail}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {modalSaving ? "Saving..." : "Grant Admin Elevation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Set User Password Modal */}
      {userPasswordModal.open && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 text-slate-900 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Set Password for User</h4>
                  <p className="text-slate-500 text-[11px]">{userPasswordModal.userEmail}</p>
                </div>
              </div>
              <button 
                onClick={() => setUserPasswordModal({ open: false, userEmail: '', userName: '', passwordValue: '', saving: false })}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserPassword} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default / Temporary Password *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={userPasswordModal.passwordValue}
                    onChange={e => setUserPasswordModal(prev => ({ ...prev, passwordValue: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <button
                    type="button"
                    onClick={() => setUserPasswordModal(prev => ({ ...prev, passwordValue: generateStrongPassword() }))}
                    className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold"
                  >
                    Generate Random
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserPasswordModal(prev => ({ ...prev, passwordValue: defaultPasswordConfig.defaultPassword }))}
                    className="text-[11px] text-slate-500 hover:text-slate-700"
                  >
                    Use Global Default ({defaultPasswordConfig.defaultPassword})
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">Immediate Login Verification</div>
                <div>The user can sign in instantly using this password without waiting for email delivery.</div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserPasswordModal({ open: false, userEmail: '', userName: '', passwordValue: '', saving: false })}
                  className="px-4 py-2 text-xs text-slate-600 hover:text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={userPasswordModal.saving || !userPasswordModal.passwordValue.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {userPasswordModal.saving ? "Saving..." : "Save Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: COMPANIES TABLE */}
      {activeTab === 'companies' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-slate-500 text-xs">Loading company profiles...</div>
          ) : filteredCompanies.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No startup profiles registered.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Sectors</th>
                    <th className="px-4 py-3">Headquarters</th>
                    <th className="px-4 py-3">Target Round</th>
                    <th className="px-4 py-3">Shortlisted</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCompanies.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <div>{c.name}</div>
                        <div className="text-[11px] text-slate-500 font-normal truncate max-w-xs">{c.oneLineDescription}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                          {c.stage || 'Seed'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {c.sectors?.slice(0, 2).map((s, idx) => (
                            <span key={idx} className="bg-blue-50 text-blue-700 text-[10px] px-1.5 py-0.5 rounded">
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {c.headquarters || 'Washington, DC'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {c.currentRoundTarget ? `$${(c.currentRoundTarget / 1000000).toFixed(1)}M` : '$2.0M'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-mono">
                        {c.shortlistedInvestors?.length || 0} VCs
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => {
                              setActiveCompanyId(c.id);
                              alert(`Switched active context to ${c.name}`);
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-[11px]"
                            title="Set as active workspace"
                          >
                            Select
                          </button>
                          <button 
                            onClick={() => {
                              if (deletingCompanyId === c.id) {
                                handleDeleteCompany(c.id, c.name);
                              } else {
                                setDeletingCompanyId(c.id);
                              }
                            }}
                            onBlur={() => setDeletingCompanyId(null)}
                            className="px-2.5 py-1 text-red-600 hover:bg-red-50 font-semibold rounded text-[11px]"
                          >
                            {deletingCompanyId === c.id ? "Confirm?" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MASTER LINKEDIN NETWORK ACCESS (Robert Williams - 12,441 Connections) */}
      {activeTab === 'network' && (
        <div className="space-y-6">
          {/* Card 1: Master Network Hero & Policy Banner */}
          <div className="bg-linear-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-xl relative overflow-hidden border border-purple-800">
            <div className="absolute -right-8 -bottom-8 opacity-10 text-9xl pointer-events-none select-none">
              👑
            </div>

            <div className="relative z-10 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center text-3xl shrink-0 shadow-inner">
                    👑
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h4 className="text-xl font-black text-white tracking-tight">
                        Robert Williams' 1st-Degree LinkedIn Master Network
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 uppercase tracking-wider">
                        Super Admin Asset
                      </span>
                    </div>
                    <p className="text-purple-200 text-xs mt-1 max-w-2xl leading-relaxed">
                      12,441 executive-level LinkedIn relationships indexed from Robert Williams (<span className="font-mono text-white">RobertKWilliams.DC@gmail.com</span>). Assign access rights below so founders and team members can unlock warm introduction pathways across Capital Mode (investor partners) and Customer Mode (enterprise buyers).
                    </p>
                  </div>
                </div>

                <div className="flex flex-row md:flex-col items-end justify-between md:justify-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-3xl font-black text-white tracking-tight">
                      {networkStats?.totalCount ? networkStats.totalCount.toLocaleString() : '12,441'}
                    </div>
                    <div className="text-[11px] font-semibold text-purple-300 uppercase tracking-wider">
                      Verified Connections
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="bg-white/10 backdrop-blur-xs border border-white/10 p-3 rounded-xl">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-200">Global Access</span>
                  <div className="text-sm font-bold text-white mt-0.5 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${networkPermissions.globalAccessAllUsers ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                    {networkPermissions.globalAccessAllUsers ? 'Active (All Users)' : 'Restricted by User'}
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs border border-white/10 p-3 rounded-xl">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-200">Permitted Users</span>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {networkPermissions.globalAccessAllUsers ? 'All Workspace Users' : `${networkPermissions.permittedEmails.length} Granted`}
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs border border-white/10 p-3 rounded-xl">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-200">Top Law & VC Hubs</span>
                  <div className="text-xs font-semibold text-purple-100 mt-0.5 truncate">
                    Freshfields, White & Case, Latham
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs border border-white/10 p-3 rounded-xl">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-200">Enterprise Anchors</span>
                  <div className="text-xs font-semibold text-purple-100 mt-0.5 truncate">
                    Google, Amazon, FTC, JSI, EC
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Access Rights Switcher & Policy Control */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-600" />
                  Network Access Rights & Delegation Policy
                </h4>
                <p className="text-slate-500 text-xs mt-0.5">
                  Control whether Robert's 12.4k connections are shared with all registered platform users or restricted to authorized individuals.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGrantAllUsersNetwork}
                  disabled={savingNetworkPerms}
                  className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold rounded-lg transition-colors border border-purple-200 cursor-pointer disabled:opacity-50"
                >
                  Grant All Users
                </button>
                <button
                  type="button"
                  onClick={handleRevokeNonAdminsNetwork}
                  disabled={savingNetworkPerms}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors border border-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Admins Only
                </button>
              </div>
            </div>

            {/* Global Access Switch Banner */}
            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
              networkPermissions.globalAccessAllUsers 
                ? 'bg-emerald-50 border-emerald-200' 
                : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    Global Shared Access (All Platform Users)
                  </span>
                  {networkPermissions.globalAccessAllUsers ? (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300 uppercase">
                      Active
                    </span>
                  ) : (
                    <span className="bg-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                      Restricted Mode
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 max-w-xl">
                  {networkPermissions.globalAccessAllUsers
                    ? "Any user navigating Capital Mode or Customer Mode will automatically see matching warm pathways from Robert's 12,441 connections badged as '1st Degree via Robert Williams (Admin Shared Network)'."
                    : "Only specifically granted users in the matrix below will see and cross-reference Robert's 12,441 connections for warm introductions."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleToggleGlobalNetworkAccess(!networkPermissions.globalAccessAllUsers)}
                disabled={savingNetworkPerms}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
                  networkPermissions.globalAccessAllUsers
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-900 text-white'
                }`}
              >
                {savingNetworkPerms 
                  ? 'Saving...' 
                  : networkPermissions.globalAccessAllUsers 
                  ? 'Disable Global Access' 
                  : 'Enable Global Access'}
              </button>
            </div>

            {/* Per-User Access Matrix Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  User-by-User Access Matrix ({users.length} Users):
                </span>
                <span className="text-[11px] text-slate-400">
                  Last updated by: <strong>{networkPermissions.updatedBy}</strong> ({new Date(networkPermissions.updatedAt).toLocaleDateString()})
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">User</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Network Access Status</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map(u => {
                      const isOwner = checkIsSuperAdmin(u.email);
                      const isPermitted = networkPermissions.globalAccessAllUsers || networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase());

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-900">{u.displayName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            {isOwner ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                👑 Network Owner (12,441 Contacts)
                              </span>
                            ) : networkPermissions.globalAccessAllUsers ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Granted (Global Policy)
                              </span>
                            ) : isPermitted ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                <Check className="w-3 h-3 text-purple-600" />
                                Access Granted
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                <Lock className="w-3 h-3 text-slate-400" />
                                Restricted
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {isOwner ? (
                              <span className="text-[11px] text-slate-400 italic">Super Admin</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleUserNetworkAccess(u.email, u.id)}
                                disabled={savingNetworkPerms || networkPermissions.globalAccessAllUsers}
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                                  networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase())
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                    : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200'
                                }`}
                                title={networkPermissions.globalAccessAllUsers ? "Global Access is enabled for all users" : undefined}
                              >
                                {networkPermissions.permittedEmails.some(e => e.toLowerCase() === u.email.toLowerCase()) ? 'Revoke Access' : 'Grant Access'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Card 3: Live Master Network Explorer */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Search className="w-4 h-4 text-purple-600" />
                  Live Network Explorer & Contact Index
                </h4>
                <p className="text-slate-500 text-xs mt-0.5">
                  Verify, search, and inspect any of Robert's 12,441 connections in real-time.
                </p>
              </div>

              <div className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                Showing {networkSearchResults.length} Results
              </div>
            </div>

            {/* Search Input Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by name, company (e.g. Freshfields, Microsoft), or title..."
                  value={networkSearchQuery}
                  onChange={e => {
                    setNetworkSearchQuery(e.target.value);
                    handleSearchMasterNetwork(e.target.value, networkSearchCompanyFilter);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-purple-500 focus:bg-white text-slate-800"
                />
              </div>

              <select
                value={networkSearchCompanyFilter}
                onChange={e => {
                  setNetworkSearchCompanyFilter(e.target.value);
                  handleSearchMasterNetwork(networkSearchQuery, e.target.value);
                }}
                className="w-full sm:w-auto px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
              >
                <option value="">All Companies</option>
                {networkStats?.topCompanies?.slice(0, 15).map((comp: any) => (
                  <option key={comp.name} value={comp.name}>
                    {comp.name} ({comp.count})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleSearchMasterNetwork(networkSearchQuery, networkSearchCompanyFilter)}
                className="w-full sm:w-auto px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                {searchingNetwork ? 'Searching...' : 'Search'}
              </button>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {networkSearchResults.map((contact, idx) => (
                <div 
                  key={contact.id || idx}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-purple-300 transition-all space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-xs text-slate-900 truncate">{contact.fullName}</div>
                    {contact.url && (
                      <a 
                        href={contact.url} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="text-blue-600 hover:text-blue-800 shrink-0"
                        title="LinkedIn Profile"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-purple-900 font-medium truncate">{contact.position}</div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                    <Building className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate">{contact.company}</span>
                  </div>
                  {contact.connectedOn && (
                    <div className="text-[10px] text-slate-400 pt-0.5">
                      Connected: {contact.connectedOn}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Card 4: Inbound Warm Intro Requests Desk */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="w-4 h-4 text-purple-600" />
                <h4 className="font-bold text-slate-900 text-sm">
                  Inbound Warm Intro Requests for Robert ({introRequests.length})
                </h4>
              </div>
              <span className="text-[11px] text-slate-400">
                Logged requests from platform users & founders
              </span>
            </div>

            {introRequests.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No intro requests queued yet. When users request introductions to your connections in Capital or Customer mode, they will appear here.
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {introRequests.map(req => (
                  <div key={req.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {req.requesterName} ({req.requesterEmail})
                        </div>
                        <div className="text-[11px] text-purple-700 font-medium">
                          Requesting intro to: <strong>{req.targetContactName}</strong> ({req.targetPosition} @ {req.targetCompany})
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold uppercase">
                        {req.contextType} Mode
                      </span>
                    </div>

                    {req.blurb && (
                      <div className="text-[11px] font-mono bg-white p-2.5 rounded-lg border border-slate-200 text-slate-700 whitespace-pre-wrap max-h-36 overflow-y-auto">
                        {req.blurb}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                      <span>Submitted: {new Date(req.createdAt).toLocaleString()}</span>
                      <a 
                        href={`mailto:${req.requesterEmail}?subject=Re: Introduction to ${req.targetContactName}`}
                        className="text-purple-600 hover:text-purple-800 font-semibold underline"
                      >
                        Reply to {req.requesterName}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
