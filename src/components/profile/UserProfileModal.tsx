import React, { useState, useEffect } from 'react';
import { 
  X, User, Mail, Shield, KeyRound, Check, AlertCircle, 
  Lock, Eye, EyeOff, Save, Loader2, Sparkles, Building2,
  Briefcase, Phone, FileText, CheckCircle2, ShieldCheck, Key, UserSearch, LogOut
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useCompany } from '../../lib/companyContext';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'profile' | 'password' | 'account';
}

export default function UserProfileModal({ isOpen, onClose, defaultTab = 'profile' }: UserProfileModalProps) {
  const {
    user,
    userProfile,
    userRole,
    isSuperAdmin,
    isAdmin,
    isLookupOnlyMode,
    setLookupOnlyMode,
    updateUserProfile,
    changeUserPassword,
    logOut,
  } = useAuth();
  const { activeCompany } = useCompany();

  const [activeTab, setActiveTab] = useState<'profile' | 'password' | 'account'>(defaultTab);

  // Profile Form States
  const [displayName, setDisplayName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [bio, setBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Form States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(defaultTab);
      setDisplayName(userProfile?.displayName || user?.displayName || '');
      setJobTitle(userProfile?.jobTitle || '');
      setPhoneNumber(userProfile?.phoneNumber || '');
      setBio(userProfile?.bio || '');
      setProfileSuccess(null);
      setProfileError(null);
      setPasswordSuccess(null);
      setPasswordError(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [isOpen, userProfile, user, defaultTab]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(null);
    setProfileError(null);

    try {
      await updateUserProfile({
        displayName: displayName.trim() || 'Platform User',
        jobTitle: jobTitle.trim(),
        phoneNumber: phoneNumber.trim(),
        bio: bio.trim()
      });
      setProfileSuccess('Profile information updated successfully.');
      setTimeout(() => setProfileSuccess(null), 4000);
    } catch (err: any) {
      console.error('Error saving profile:', err);
      setProfileError(err?.message || 'Failed to update profile information.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSaving(true);
    setPasswordSuccess(null);
    setPasswordError(null);

    const cleanNew = newPassword.trim();
    if (!cleanNew) {
      setPasswordError('Please enter a new password.');
      setPasswordSaving(false);
      return;
    }

    if (cleanNew.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      setPasswordSaving(false);
      return;
    }

    if (cleanNew !== confirmPassword.trim()) {
      setPasswordError('New passwords do not match.');
      setPasswordSaving(false);
      return;
    }

    try {
      const res = await changeUserPassword(cleanNew, currentPassword.trim());
      setPasswordSuccess(res.message || 'Password successfully updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 5000);
    } catch (err: any) {
      console.error('Error changing password:', err);
      setPasswordError(err?.message || 'Failed to update password. Please verify your credentials.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const calculatePasswordStrength = (pass: string) => {
    if (!pass) return 0;
    let score = 0;
    if (pass.length >= 6) score += 25;
    if (pass.length >= 10) score += 25;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 25;
    if (/[0-9]/.test(pass) || /[^A-Za-z0-9]/.test(pass)) score += 25;
    return score;
  };

  const pwStrength = calculatePasswordStrength(newPassword);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center font-bold text-base shadow-xs">
              {displayName ? displayName.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <span>Account Settings & Profile</span>
                {isSuperAdmin && (
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-purple-950 text-purple-300 border border-purple-800 rounded">
                    Super Admin
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center px-6 pt-3 border-b border-slate-800 bg-slate-900/50 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'profile'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profile Details</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('password')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'password'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Change Password</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'account'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Security & Permissions</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-300">
          {/* TAB 1: PROFILE DETAILS */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileSuccess && (
                <div className="p-3 bg-emerald-950/70 border border-emerald-800 rounded-xl text-emerald-200 flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{profileSuccess}</span>
                </div>
              )}

              {profileError && (
                <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-rose-200 flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Full Name / Display Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="e.g. Robert Williams"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Job Title / Role
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={e => setJobTitle(e.target.value)}
                      placeholder="e.g. Founder & CEO, Managing Partner"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Email Address (Account ID)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      disabled
                      value={user?.email || ''}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-400 cursor-not-allowed font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Contact Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={e => setPhoneNumber(e.target.value)}
                      placeholder="e.g. +1 (202) 555-0199"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-200 mb-1">
                  Executive Bio / Notes
                </label>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={e => setBio(e.target.value)}
                    placeholder="Brief background summary used when generating investor communications and outbound pitch messages..."
                    className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  />
                </div>
              </div>

              {/* Workspace Experience / Direct Lookup Landing */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-slate-100 flex items-center gap-2">
                    <UserSearch className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>Lookup-Only Mode (Direct Landing on /lookup)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Land straight on Contact &amp; Company Lookup after sign-in with a streamlined navigation rail and no CRM, fundraising, or chat sidebar panels. You can switch back anytime.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isLookupOnlyMode}
                  onClick={async () => {
                    const next = !isLookupOnlyMode;
                    await setLookupOnlyMode(next);
                    setProfileSuccess(
                      next
                        ? 'Lookup-Only Mode enabled. You will land directly on /lookup.'
                        : 'Full RainMaker workspace enabled.'
                    );
                    setTimeout(() => setProfileSuccess(null), 4000);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isLookupOnlyMode ? 'bg-indigo-600' : 'bg-slate-700'
                  }`}
                  title={isLookupOnlyMode ? 'Disable Lookup-Only Mode' : 'Enable Lookup-Only Mode'}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isLookupOnlyMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Changes synchronize across Capital &amp; Customer workspaces immediately.
                </span>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  {profileSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save Profile Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: CHANGE PASSWORD */}
          {activeTab === 'password' && (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-blue-400" />
                  <span>Update Account Password</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Set a new private password for your account. You can use this new password immediately for all future sign-ins.
                </p>
              </div>

              {passwordSuccess && (
                <div className="p-3 bg-emerald-950/70 border border-emerald-800 rounded-xl text-emerald-200 flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              {passwordError && (
                <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-rose-200 flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div className="space-y-3.5">
                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Current Password <span className="text-slate-500 font-normal">(optional if using default password)</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      placeholder="Enter current or default password"
                      className="w-full pl-3 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw(!showCurrentPw)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    New Password * <span className="text-slate-500 font-normal">(min. 6 characters)</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Enter strong new password"
                      className="w-full pl-3 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw(!showNewPw)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password Strength Indicator */}
                  {newPassword && (
                    <div className="mt-2 space-y-1">
                      <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            pwStrength <= 25 ? 'bg-rose-500 w-1/4' :
                            pwStrength <= 50 ? 'bg-amber-500 w-2/4' :
                            pwStrength <= 75 ? 'bg-blue-500 w-3/4' :
                            'bg-emerald-500 w-full'
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>Strength: {pwStrength >= 75 ? 'Strong' : pwStrength >= 50 ? 'Moderate' : 'Weak'}</span>
                        <span>{newPassword.length} characters</span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Re-type new password"
                      className={`w-full pl-3 pr-10 py-2.5 bg-slate-950 border rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 font-mono transition-all ${
                        confirmPassword && confirmPassword !== newPassword
                          ? 'border-rose-600 focus:ring-rose-500'
                          : 'border-slate-700 focus:ring-blue-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw(!showConfirmPw)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && confirmPassword !== newPassword && (
                    <p className="text-[11px] text-rose-400 mt-1">Passwords do not match.</p>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Password update is effective immediately.
                </span>
                <button
                  type="submit"
                  disabled={passwordSaving || !newPassword || newPassword !== confirmPassword}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  {passwordSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-4 h-4" />
                      <span>Update Password Now</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: SECURITY & PERMISSIONS */}
          {activeTab === 'account' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-400" />
                  <span>Platform Authorization Tier</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                    <span className="text-slate-400 text-[11px] block">Assigned Role:</span>
                    <span className="font-bold text-white uppercase text-xs tracking-wider">
                      {isSuperAdmin ? 'ROOT SUPER ADMIN' : userRole.toUpperCase()}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                    <span className="text-slate-400 text-[11px] block">Active Startup Context:</span>
                    <span className="font-bold text-white text-xs truncate block">
                      {activeCompany?.name || 'RainMaker AI Workspace'}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 space-y-1 pt-1">
                  <div>• Landing Experience: <span className={isLookupOnlyMode ? 'text-indigo-400 font-semibold' : 'text-emerald-400 font-semibold'}>{isLookupOnlyMode ? 'Lookup-Only Mode (Direct /lookup Landing)' : 'Full RainMaker Workspace'}</span></div>
                  <div>• Capital Mode: <span className="text-emerald-400 font-semibold">Full Access (Investor CRM & VDR)</span></div>
                  <div>• Customer Mode: <span className="text-emerald-400 font-semibold">Full Access (B2B Pipeline & Prospector)</span></div>
                  {isAdmin && <div>• Platform Command Center: <span className="text-purple-400 font-semibold">Administrator Access</span></div>}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-white">Login &amp; Session Security</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">
                    Your session is protected with SSL encryption and attribute-based access control.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    onClose();
                    await logOut();
                  }}
                  className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
