import React, { useState } from 'react';
import { auth, googleProvider, db, isFirebaseConfigured } from '../firebase';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  OAuthProvider,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Icons } from './Icons';

const formatAuthError = (error) => {
  const code = error?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing.';
  }
  return error?.message || 'Authentication failed. Please try again.';
};

function LoginPage({ onLogin, onStartDemo }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', message: string }

  const syncUserToFirestore = async (user, displayName) => {
    const resolvedName = displayName || user.displayName || 'Anonymous';
    const userData = {
      uid: user.uid,
      name: resolvedName,
      email: user.email,
      avatar: user.photoURL || resolvedName.slice(0, 2).toUpperCase(),
      status: 'online',
      lastSeen: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', user.uid), userData, { merge: true });
    return userData;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!isFirebaseConfigured || !auth || !db) {
      setFeedback({
        type: 'error',
        message: 'Firebase is not configured yet. Add your VITE_FIREBASE_* keys to .env or try Demo Mode below.',
      });
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        const userData = await syncUserToFirestore(result.user);
        onLogin(userData);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(result.user, { displayName: name.trim() });
        const userData = await syncUserToFirestore(result.user, name.trim());
        onLogin(userData);
      }
    } catch (error) {
      console.error('Auth error:', error);
      setFeedback({ type: 'error', message: formatAuthError(error) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setFeedback(null);
    if (!isFirebaseConfigured || !auth) {
      setFeedback({
        type: 'error',
        message: 'Configure Firebase first to send password reset emails.',
      });
      return;
    }
    if (!email.trim()) {
      setFeedback({
        type: 'error',
        message: 'Enter your email address above, then click Forgot password.',
      });
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setFeedback({
        type: 'success',
        message: `Password reset email sent to ${email.trim()}.`,
      });
    } catch (error) {
      setFeedback({ type: 'error', message: formatAuthError(error) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthLogin = async (providerFactory) => {
    setFeedback(null);
    if (!isFirebaseConfigured || !auth || !db) {
      setFeedback({
        type: 'error',
        message: 'Firebase is not configured yet. Use Demo Mode below to explore Viewchat.',
      });
      return;
    }
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, providerFactory());
      const userData = await syncUserToFirestore(result.user);
      onLogin(userData);
    } catch (error) {
      console.error('OAuth login error:', error);
      setFeedback({ type: 'error', message: formatAuthError(error) });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
      </div>

      <div className="login-card">
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <div style={{ display: 'inline-flex', padding: '14px', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '18px', marginBottom: '16px' }}>
            <Icons.AppLogo />
          </div>
          <h1 style={{ fontSize: '30px', color: 'var(--text-primary)', marginBottom: '6px' }}>
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            {isLogin ? 'Sign in to continue to Viewchat' : 'Join Viewchat to start messaging'}
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className="auth-banner info">
            <strong>Preview mode ready:</strong> Firebase keys aren’t configured in <code>.env</code> yet. Launch Demo Mode to try every feature locally.
          </div>
        )}

        {feedback && (
          <div className={`auth-banner ${feedback.type}`} role="alert">
            {feedback.message}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {!isLogin && (
            <div>
              <label htmlFor="auth-name" style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '12.5px', marginBottom: '6px', fontWeight: '500' }}>
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                placeholder="Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="chat-input"
                style={{ width: '100%' }}
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '12.5px', marginBottom: '6px', fontWeight: '500' }}>
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="chat-input"
              style={{ width: '100%' }}
              required
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label htmlFor="auth-password" style={{ color: 'var(--text-secondary)', fontSize: '12.5px', fontWeight: '500' }}>
                Password
              </label>
              {isLogin && (
                <button type="button" className="text-link-btn" onClick={handleForgotPassword} disabled={isLoading}>
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="chat-input"
              style={{ width: '100%' }}
              minLength={isLogin ? undefined : 6}
              required
            />
          </div>

          <button
            type="submit"
            className="send-btn"
            style={{ width: '100%', height: '48px', fontSize: '15px', fontWeight: '600', marginTop: '4px' }}
            disabled={isLoading}
          >
            {isLoading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          className="secondary-btn"
          style={{ width: '100%', marginTop: '12px', borderColor: !isFirebaseConfigured ? 'var(--accent-primary)' : undefined }}
          onClick={onStartDemo}
          disabled={isLoading}
        >
          Try Demo Mode (No Setup Required)
        </button>

        <div style={{ marginTop: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', margin: '14px 0', gap: '12px' }}>
            <div style={{ flexGrow: 1, height: '1px', background: 'var(--border-color)' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Or continue with</span>
            <div style={{ flexGrow: 1, height: '1px', background: 'var(--border-color)' }}></div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              type="button"
              onClick={() => handleOAuthLogin(() => googleProvider)}
              className="secondary-btn"
              style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              disabled={isLoading}
            >
              <Icons.Google /> <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => handleOAuthLogin(() => new OAuthProvider('apple.com'))}
              className="secondary-btn"
              style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              disabled={isLoading}
            >
              <Icons.Apple /> <span>Apple</span>
            </button>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button
            type="button"
            className="text-link-btn"
            style={{ fontSize: '13.5px', fontWeight: '600' }}
            onClick={() => {
              setIsLogin(!isLogin);
              setFeedback(null);
            }}
          >
            {isLogin ? 'Sign Up' : 'Log In'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
