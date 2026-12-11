import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import React, { useState } from 'react';
import {
  auth,
  fetchLatestEmulatorLink,
  functions,
  signInWithGoogleSmart,
  useEmulators,
} from '../firebaseClient';
import { BrandLogo } from './BrandLogo';
import { SilkShaderCanvas } from './SilkShaderCanvas';

const callRegisterUser = httpsCallable<
  { displayName?: string; email?: string; photoURL?: string; provider?: string },
  Record<string, unknown>
>(functions, 'registerUserProfile');

interface AuthViewProps {
  initialMode: 'signup' | 'login';
  currentUser: User | null;
  onSuccessRedirect: () => void;
  onSwitchMode: (mode: 'signup' | 'login') => void;
  onSignOut: () => Promise<void>;
}

export function AuthView({
  initialMode,
  currentUser,
  onSuccessRedirect,
  onSwitchMode,
  onSignOut,
}: AuthViewProps) {
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyLink, setVerifyLink] = useState('');

  const switchTab = (next: 'signup' | 'login') => {
    setMode(next);
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifyLink('');
    onSwitchMode(next);
  };

  const syncUserRecord = async (user: User, nameOverride?: string) => {
    try {
      await user.getIdToken(true);
      if (!user.emailVerified) return;
      await callRegisterUser({
        displayName: nameOverride || user.displayName || undefined,
        email: user.email || undefined,
        photoURL: user.photoURL || undefined,
        provider: user.providerData[0]?.providerId || 'password',
      });
    } catch {
      // Non-blocking if token refresh is pending
    }
  };

  const handleGoogleAuth = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifyLink('');
    try {
      const cred = await signInWithGoogleSmart();
      if (!cred) return; // Redirect initiated
      await syncUserRecord(cred.user);
      setStatusMsg(`Signed in with Google as ${cred.user.email}.`);
      onSuccessRedirect();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google Sign-In failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEmailPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Enter both email and password.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifyLink('');

    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await syncUserRecord(cred.user, fullName.trim());
        await sendEmailVerification(cred.user, {
          url: location.origin + '/',
          handleCodeInApp: false,
        });
        if (useEmulators) {
          const link = await fetchLatestEmulatorLink(cleanEmail, 'VERIFY_EMAIL');
          setVerifyLink(link);
          setStatusMsg(
            'Account created. Verify your email using the emulator link below to unlock live workspace access and sync your profile.'
          );
        } else {
          setStatusMsg(
            'Account created. Check your inbox to verify your email address, then click Refresh Status.'
          );
        }
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await syncUserRecord(cred.user);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user, {
            url: location.origin + '/',
            handleCodeInApp: false,
          });
          if (useEmulators) {
            const link = await fetchLatestEmulatorLink(cleanEmail, 'VERIFY_EMAIL');
            setVerifyLink(link);
          }
          setStatusMsg(
            'Signed in, but your email is not verified yet. Please verify your email first.'
          );
        } else {
          onSuccessRedirect();
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailLink = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || busy) {
      setErrorMsg('Enter your email address first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifyLink('');
    try {
      try {
        sessionStorage.setItem('goatrail_pending_email', cleanEmail);
      } catch {
        // ignore
      }
      await sendSignInLinkToEmail(auth, cleanEmail, {
        url: location.origin + '/',
        handleCodeInApp: true,
      });
      if (useEmulators) {
        const link = await fetchLatestEmulatorLink(cleanEmail, 'EMAIL_SIGNIN');
        setVerifyLink(link);
        setStatusMsg('Passwordless sign-in link ready below.');
      } else {
        setStatusMsg('Sign-in link sent to your email.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not send sign-in link.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    try {
      await auth.currentUser.reload();
      await syncUserRecord(auth.currentUser);
      if (auth.currentUser.emailVerified) {
        onSuccessRedirect();
      } else {
        setStatusMsg('Email still unverified. Click the verification link first.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
      <SilkShaderCanvas variant="fixed" />
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-dark-surface/65 pointer-events-none z-0"
      />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-gutter-xl">
        <div className="w-full max-w-md rounded-md bg-dark-surface-container-low/95 border border-dark-outline-variant p-6 sm:p-gutter-xl flex flex-col gap-gutter-lg shadow-2xl">
          <header className="flex items-center justify-between gap-4 border-b border-dark-outline-variant pb-gutter-md">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-9 h-9" />
              <div>
                <h1 className="font-headline text-headline-sm text-dark-on-surface">
                  {mode === 'signup' ? 'Create Your GoaTrail Account' : 'Sign In to GoaTrail'}
                </h1>
                <p className="font-body text-xs text-dark-on-surface-variant">
                  Secure access for citizens, investigators, and bank desks
                </p>
              </div>
            </div>
          </header>

          {currentUser?.emailVerified ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Signed in &amp; verified
                </span>
                <span className="font-mono text-mono-md text-dark-primary">
                  {currentUser.email}
                </span>
                {currentUser.displayName && (
                  <span className="font-body text-sm text-dark-on-surface">
                    {currentUser.displayName}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onSuccessRedirect}
                  className="flex-1 px-4 py-2.5 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg cursor-pointer"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="px-4 py-2.5 rounded border border-dark-outline-variant text-dark-on-surface font-label text-label-lg cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 p-1 rounded bg-dark-surface-container border border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => switchTab('signup')}
                  className={`py-2 rounded-sm font-label text-label-md cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-dark-primary text-dark-on-primary'
                      : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`py-2 rounded-sm font-label text-label-md cursor-pointer ${
                    mode === 'login'
                      ? 'bg-dark-primary text-dark-on-primary'
                      : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleAuth}
                className="w-full py-2.5 px-4 rounded-md border border-[#dadce0] bg-white hover:bg-[#f8f9fa] active:bg-[#f1f3f4] text-[#1f1f1f] font-medium text-sm shadow-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-3 text-xs text-dark-on-surface-variant">
                <span className="h-px flex-1 bg-dark-outline-variant" />
                <span>OR USE EMAIL</span>
                <span className="h-px flex-1 bg-dark-outline-variant" />
              </div>

              <form onSubmit={handleEmailPasswordSubmit} className="flex flex-col gap-3">
                {mode === 'signup' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-dark-on-surface">
                      Full Name
                    </span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Naik"
                      className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Email Address
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Password
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? 'Please wait…'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Sign In with Email & Password'}
                </button>

                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSendEmailLink}
                    className="w-full py-2 px-4 rounded border border-dark-outline-variant text-xs font-label text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
                  >
                    Send Passwordless Email Sign-In Link Instead
                  </button>
                )}
              </form>

              {statusMsg && (
                <p
                  role="status"
                  className="rounded bg-dark-surface-container border border-dark-outline-variant p-3 text-xs font-body text-dark-on-surface"
                >
                  {statusMsg}
                </p>
              )}

              {verifyLink && (
                <div className="rounded bg-dark-surface-container border border-dark-primary p-3 flex flex-col gap-2 text-xs">
                  <a
                    href={verifyLink}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-dark-primary underline break-all"
                  >
                    Open Verification Link ({email})
                  </a>
                  {currentUser && !currentUser.emailVerified && (
                    <button
                      type="button"
                      onClick={handleRefreshVerification}
                      className="px-3 py-1.5 rounded bg-dark-primary text-dark-on-primary font-label text-label-sm cursor-pointer self-start"
                    >
                      I Verified — Refresh Status
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <p role="alert" className="text-xs font-mono text-red-400">
                  {errorMsg}
                </p>
              )}
            </>
          )}

          <footer className="pt-gutter-sm border-t border-dark-outline-variant flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onSuccessRedirect}
              className="text-dark-on-surface-variant hover:text-dark-on-surface underline cursor-pointer"
            >
              ← Back to GoaTrail
            </button>
          </footer>
        </div>
      </main>
    </div>
  );
}
