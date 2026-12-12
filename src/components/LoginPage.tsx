import React, { useState, useEffect } from 'react';
import { 
  Compass, ArrowRight, ShieldCheck, 
  Lock, Mail, User, Eye, EyeOff, AlertCircle, CheckCircle2,
  KeyRound, ChevronLeft, Loader2, AlertTriangle, UserSearch
} from 'lucide-react';
import { useAuth, setDefaultCustomerMode, detectLookupOnlyUrlIntent } from '../lib/auth';
import { GLOBAL_DEFAULT_PASSWORD_FALLBACK } from '../lib/authConfig';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'resetNewPassword';

export default function LoginPage() {
  const { 
    signInWithGoogle, 
    signInWithEmail, 
    signUpWithEmail, 
    sendResetPasswordEmail, 
    verifyResetCode,
    confirmResetPassword,
    rememberMe, 
    setRememberMe 
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const isLookupEntry =
    typeof window !== 'undefined' &&
    (detectLookupOnlyUrlIntent() || window.location.pathname.startsWith('/lookup'));

  // Form fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Reset password states
  const [resetCode, setResetCode] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPasswordValue, setConfirmResetPasswordValue] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [isCodeValid, setIsCodeValid] = useState(false);
  const [resetCodeError, setResetCodeError] = useState<string | null>(null);
  const [showManualCodeEntry, setShowManualCodeEntry] = useState(false);
  const [manualCodeInput, setManualCodeInput] = useState('');

  // UI states
  const [loading, setLoading] = useState(false);
  const [errorDetails, setErrorDetails] = useState<{ code?: string; message: string } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Check URL query parameters and hash on load for password reset action codes
  useEffect(() => {
    // Ensure Customer Mode is the default upon login
    setDefaultCustomerMode();

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const rawHash = window.location.hash.replace(/^[#/?]+/, '');
      const hashParams = new URLSearchParams(rawHash.includes('?') ? rawHash.split('?')[1] : rawHash);
      
      const oobCode = searchParams.get('oobCode') || hashParams.get('oobCode') || searchParams.get('code');
      const modeParam = searchParams.get('mode') || hashParams.get('mode');

      if (oobCode && (modeParam === 'resetPassword' || modeParam === 'action' || !modeParam)) {
        processResetCode(oobCode);
      }
    } catch (e) {
      console.warn("Could not parse reset password URL params:", e);
    }
  }, []);

  const processResetCode = async (codeToVerify: string) => {
    const cleanCode = codeToVerify.trim();
    if (!cleanCode) return;

    setResetCode(cleanCode);
    setMode('resetNewPassword');
    setIsVerifyingCode(true);
    setResetCodeError(null);
    setErrorDetails(null);

    try {
      const extractedEmail = await verifyResetCode(cleanCode);
      setResetEmail(extractedEmail || '');
      setIsCodeValid(true);
      setResetCodeError(null);
    } catch (err: any) {
      console.warn("Verification of reset code failed:", err);
      setIsCodeValid(false);
      const code = err?.code || '';
      if (code === 'auth/expired-action-code') {
        setResetCodeError('This password reset link has expired. Reset links expire after 1 hour or when pre-checked by automated email security filters.');
      } else if (code === 'auth/invalid-action-code') {
        setResetCodeError('This reset link is invalid or has already been used. Many corporate mail systems (like Outlook SafeLinks or Gmail Security) scan links upon receipt, which can consume single-use reset codes.');
      } else {
        setResetCodeError(err?.message || 'Unable to verify reset code. Please try requesting a new link or use the platform default credentials.');
      }
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleManualCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCodeInput.trim()) return;

    // Check if the user pasted a full URL
    let extractedCode = manualCodeInput.trim();
    try {
      if (extractedCode.includes('oobCode=')) {
        const urlObj = new URL(extractedCode);
        const codeFromUrl = urlObj.searchParams.get('oobCode');
        if (codeFromUrl) extractedCode = codeFromUrl;
      }
    } catch {
      // Not a full URL, treat as raw code
    }

    processResetCode(extractedCode);
  };

  const handleResetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorDetails(null);
    setSuccessMessage(null);

    if (!newResetPassword || newResetPassword.length < 6) {
      setErrorDetails({ message: 'New password must be at least 6 characters long.' });
      return;
    }

    if (newResetPassword !== confirmResetPasswordValue) {
      setErrorDetails({ message: 'Passwords do not match. Please re-type your password.' });
      return;
    }

    setLoading(true);
    try {
      const res = await confirmResetPassword(resetCode, newResetPassword);
      setSuccessMessage(res.message);

      // Attempt immediate seamless login with newly set password
      if (resetEmail) {
        try {
          await signInWithEmail(resetEmail, newResetPassword, rememberMe);
          setDefaultCustomerMode();
          return;
        } catch {
          // If auto sign-in has a minor hitch, redirect to signin form with email pre-filled
          setEmail(resetEmail);
          setPassword(newResetPassword);
          setMode('signin');
        }
      } else {
        setMode('signin');
      }
    } catch (err: any) {
      setErrorDetails(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleUseDefaultPassword = () => {
    setPassword(GLOBAL_DEFAULT_PASSWORD_FALLBACK);
    setMode('signin');
    setErrorDetails(null);
    setSuccessMessage(`Platform default password (${GLOBAL_DEFAULT_PASSWORD_FALLBACK}) populated. Enter your email and click Sign In.`);
  };

  const getFriendlyErrorMessage = (error: any): { code?: string; message: string } | null => {
    const code = error?.code || '';
    const rawMessage = error?.message || '';

    // If user voluntarily closed the Google popup, do not show a blocking error
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }

    if (code === 'auth/email-already-in-use') {
      return {
        code: 'auth/email-already-in-use',
        message: 'An account with this email address already exists. Would you like to sign in instead?'
      };
    }
    if (code === 'auth/invalid-email') {
      return { code, message: 'Please enter a valid email address.' };
    }
    if (code === 'auth/weak-password') {
      return { code, message: 'Password should be at least 6 characters long.' };
    }
    if (code === 'auth/user-not-found') {
      return { code, message: 'No account found with this email. Please check your spelling or click "Create Account".' };
    }
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return { code, message: 'Incorrect email or password. Please verify your credentials or click "Forgot password?".' };
    }
    if (code === 'auth/too-many-requests') {
      return { code, message: 'Too many unsuccessful attempts. Access has been temporarily restricted for security. Please try again in a few minutes or reset your password.' };
    }
    if (code === 'auth/operation-not-allowed') {
      return { code, message: 'Email/Password authentication is being initialized. You can also sign in with Google.' };
    }
    return { code, message: rawMessage || 'An unexpected authentication error occurred. Please try again.' };
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorDetails(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      setErrorDetails({ message: 'Please enter both your email/username and password.' });
      return;
    }

    setLoading(true);
    setDefaultCustomerMode();
    try {
      await signInWithEmail(email, password, rememberMe);
    } catch (err: any) {
      setErrorDetails(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorDetails(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      setErrorDetails({ message: 'Please provide an email and password.' });
      return;
    }

    if (password.length < 6) {
      setErrorDetails({ message: 'Password must be at least 6 characters long.' });
      return;
    }

    if (password !== confirmPassword) {
      setErrorDetails({ message: 'Passwords do not match. Please re-enter your password.' });
      return;
    }

    setLoading(true);
    setDefaultCustomerMode();
    try {
      await signUpWithEmail(email, password, displayName.trim(), rememberMe);
    } catch (err: any) {
      setErrorDetails(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorDetails(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorDetails({ message: 'Please enter your email address to receive a reset link.' });
      return;
    }

    setLoading(true);
    try {
      const res = await sendResetPasswordEmail(email);
      setSuccessMessage(res.message);
    } catch (err: any) {
      setErrorDetails(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorDetails(null);
    setSuccessMessage(null);
    setLoading(true);
    setDefaultCustomerMode();
    try {
      await signInWithGoogle(rememberMe);
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      if (friendly) {
        setErrorDetails(friendly);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4 bg-slate-900 text-white">
            {isLookupEntry ? <UserSearch className="w-6 h-6" /> : <Compass className="w-6 h-6" />}
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {isLookupEntry ? 'RainMaker Lookup' : 'RainMaker'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            {isLookupEntry
              ? 'Sign in to look up verified companies, corporate email formats, and executive contacts.'
              : 'Evidence-backed GTM sales, fundraising, and investor intelligence.'}
          </p>
        </div>

        {/* Primary Authentication Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
          {/* Header & Tabs */}
          {mode === 'signin' || mode === 'signup' ? (
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorDetails(null);
                  setSuccessMessage(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorDetails(null);
                  setSuccessMessage(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorDetails(null);
                  setSuccessMessage(null);
                  setResetCodeError(null);
                }}
                className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 font-semibold transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
              <span className="text-xs font-semibold text-slate-900">
                {mode === 'resetNewPassword' ? 'Set new password' : 'Reset password'}
              </span>
            </div>
          )}

          {/* Feedback Alerts */}
          {errorDetails && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1.5">
                <div>{errorDetails.message}</div>
                {errorDetails.code === 'auth/email-already-in-use' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorDetails(null);
                      setSuccessMessage(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline cursor-pointer"
                  >
                    <span>Switch to Sign In</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                {(errorDetails.code === 'auth/wrong-password' || errorDetails.code === 'auth/invalid-credential' || errorDetails.code === 'auth/user-not-found') && email && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorDetails(null);
                        setSuccessMessage(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline cursor-pointer"
                    >
                      <span>Forgot your password? Send reset link</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-start gap-2.5 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1">{successMessage}</div>
            </div>
          )}

          {/* MODE 1: SIGN IN */}
          {mode === 'signin' && (
            <form onSubmit={handleEmailSignIn} className="space-y-4">
              <div>
                <label htmlFor="signin-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email / Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="signin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    autoComplete="username email"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signin-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorDetails(null);
                      setSuccessMessage(null);
                    }}
                    className="text-xs text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me Checkbox */}
              <div
                id="remember-me-container"
                onClick={() => setRememberMe(!rememberMe)}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer flex items-center gap-2.5 select-none"
              >
                <input
                  id="remember-me-checkbox"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  onClick={(e) => e.stopPropagation()}
                  className="w-3.5 h-3.5 text-slate-900 border-slate-300 rounded focus:ring-slate-900/20 cursor-pointer accent-slate-900"
                />
                <label
                  htmlFor="remember-me-checkbox"
                  className="text-xs text-slate-700 font-medium cursor-pointer flex-1"
                  onClick={(e) => {
                    e.preventDefault();
                    setRememberMe(!rememberMe);
                  }}
                >
                  Remember me on this device
                </label>
              </div>

              {/* Submit Email Button */}
              <button
                id="email-signin-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer text-xs"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Sign In with Email</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* MODE 2: CREATE ACCOUNT / SIGN UP */}
          {mode === 'signup' && (
            <form onSubmit={handleEmailSignUp} className="space-y-3.5">
              <div>
                <label htmlFor="signup-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="signup-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email (Username)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@venture.com"
                    required
                    autoComplete="username email"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Password <span className="text-slate-400 font-normal">(min. 6 characters)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full pl-9 pr-10 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="signup-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                  />
                </div>
              </div>

              {/* Remember Me Checkbox */}
              <div
                onClick={() => setRememberMe(!rememberMe)}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer flex items-center gap-2.5 select-none"
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  onClick={(e) => e.stopPropagation()}
                  className="w-3.5 h-3.5 text-slate-900 border-slate-300 rounded focus:ring-slate-900/20 cursor-pointer accent-slate-900"
                />
                <label
                  className="text-xs text-slate-700 font-medium cursor-pointer flex-1"
                  onClick={(e) => {
                    e.preventDefault();
                    setRememberMe(!rememberMe);
                  }}
                >
                  Stay signed in on this device
                </label>
              </div>

              {/* Submit Sign Up Button */}
              <button
                id="email-signup-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer text-xs"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Create Account & Get Started</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* MODE 3: FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Enter your account email address. If an account exists with this email, we will send you a secure link to reset your password.
              </p>

              <form onSubmit={handlePasswordReset} className="space-y-3.5">
                <div>
                  <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Account Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="forgot-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      autoComplete="email"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10 transition-colors"
                    />
                  </div>
                </div>

                <button
                  id="forgot-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer text-xs"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Reset Link...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>Send Password Reset Email</span>
                    </>
                  )}
                </button>
              </form>

              {/* Instant Platform Access Option */}
              <div className="pt-3 border-t border-slate-200">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <KeyRound className="w-4 h-4 text-slate-600 shrink-0" />
                    <span>Instant Workspace Access</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Need immediate access? You can also sign in right away using the workspace default password:{' '}
                    <code className="bg-white px-1.5 py-0.5 rounded font-mono text-slate-800 text-[11px] border border-slate-200">
                      {GLOBAL_DEFAULT_PASSWORD_FALLBACK}
                    </code>
                  </p>
                  <button
                    type="button"
                    onClick={handleUseDefaultPassword}
                    className="w-full text-xs py-2 px-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-lg font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-slate-600" />
                    <span>Use Default Password to Sign In</span>
                  </button>
                </div>
              </div>

              {/* Manual Code / Link Paste Option */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowManualCodeEntry(!showManualCodeEntry)}
                  className="text-xs text-slate-600 hover:text-slate-900 font-medium cursor-pointer flex items-center gap-1"
                >
                  <span>{showManualCodeEntry ? 'Hide manual code entry' : 'Received a link from email? Enter code or link manually'}</span>
                </button>
                {showManualCodeEntry && (
                  <form onSubmit={handleManualCodeSubmit} className="mt-2.5 space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <label className="block text-[11px] text-slate-700 font-medium">
                      Paste full reset link from email address bar or raw code:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualCodeInput}
                        onChange={(e) => setManualCodeInput(e.target.value)}
                        placeholder="https://.../action?oobCode=... or code"
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Verify
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* MODE 4: RESET NEW PASSWORD */}
          {mode === 'resetNewPassword' && (
            <div className="space-y-4">
              {isVerifyingCode ? (
                <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="w-7 h-7 text-slate-900 animate-spin" />
                  <p className="text-sm font-semibold text-slate-900">Verifying password reset code...</p>
                  <p className="text-xs text-slate-500">Connecting securely to authenticate your reset request.</p>
                </div>
              ) : !isCodeValid && resetCodeError ? (
                <div className="space-y-4">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 text-xs space-y-2 leading-relaxed">
                    <div className="flex items-center gap-2 font-semibold text-amber-900 text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Password Reset Link Expired or Already Used</span>
                    </div>
                    <p className="text-amber-900 leading-relaxed">
                      {resetCodeError}
                    </p>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      This is common with enterprise email security filters (e.g. Outlook SafeLinks, Microsoft Defender, Google Workspace) that automatically pre-click links to inspect them, which consumes single-use reset links before you can click them.
                    </p>
                  </div>

                  {/* Immediate Resolutions */}
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleUseDefaultPassword}
                      className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer text-xs"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Sign In with Platform Password ({GLOBAL_DEFAULT_PASSWORD_FALLBACK})</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorDetails(null);
                          setResetCodeError(null);
                        }}
                        className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2 px-3 rounded-lg border border-slate-300 text-xs transition-colors cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                        <span>Send New Reset Email</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowManualCodeEntry(!showManualCodeEntry)}
                        className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2 px-3 rounded-lg border border-slate-300 text-xs transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                        <span>Paste Code / Link</span>
                      </button>
                    </div>

                    {showManualCodeEntry && (
                      <form onSubmit={handleManualCodeSubmit} className="pt-2 space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                        <label className="block text-[11px] font-medium text-slate-700">
                          Paste reset link from email address bar or raw code:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={manualCodeInput}
                            onChange={(e) => setManualCodeInput(e.target.value)}
                            placeholder="https://.../action?oobCode=... or code"
                            className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            Verify
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResetNewPassword} className="space-y-4">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    <div className="text-slate-500 text-[11px]">Setting new password for</div>
                    <div className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-slate-500" />
                      <span>{resetEmail || email || 'Your Account'}</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      New Password <span className="text-slate-400 font-normal">(min. 6 characters)</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showResetPassword ? 'text' : 'password'}
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        minLength={6}
                        className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                      >
                        {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showResetPassword ? 'text' : 'password'}
                        value={confirmResetPasswordValue}
                        onChange={(e) => setConfirmResetPasswordValue(e.target.value)}
                        placeholder="••••••••"
                        required
                        minLength={6}
                        className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer text-xs"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving New Password...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Save New Password & Sign In</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Google Sign-in Alternative (Shown in Sign In and Sign Up modes) */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="space-y-3 pt-1">
              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-xs text-slate-500 shrink-0">
                  or continue with
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              <button
                id="google-sign-in-btn"
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-semibold py-2.5 px-4 rounded-lg border border-slate-300 transition-colors cursor-pointer text-xs"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.7 7.4l3.7 2.8C6.3 7.3 8.9 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.3h6c-.3 1.4-1 2.5-2.2 3.3l3.6 2.8c2.1-1.9 3.2-4.8 3.2-8.1z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.4 14.7c-.2-.7-.4-1.4-.4-2.2 0-.8.2-1.5.4-2.2L1.7 7.5C.6 9.7 0 12.1 0 14.7s.6 5 1.7 7.2l3.7-2.9z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.5c3.2 0 6-1.1 7.9-2.9l-3.6-2.8c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.7-2.1-6.6-4.9L1.7 17c1.8 3.8 5.7 6.5 10.3 6.5z"
                  />
                </svg>
                <span>{mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <span>Email &amp; Google Sign-In</span>
          <span aria-hidden="true">·</span>
          <span>Encrypted Credentials</span>
        </div>
      </div>
    </div>
  );
}
