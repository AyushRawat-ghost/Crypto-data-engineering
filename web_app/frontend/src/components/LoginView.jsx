import React, { useState, useEffect } from 'react';
import { Shield, User, Lock, Mail, Sparkles, LogIn, AlertCircle, Chrome } from 'lucide-react';

export default function LoginView({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [authConfig, setAuthConfig] = useState({ google_enabled: false, cognito_enabled: false });

  useEffect(() => {
    fetch('/api/auth/config')
      .then(r => (r.ok ? r.json() : {}))
      .then(cfg => {
        setAuthConfig(cfg);
        if (cfg.google_enabled && cfg.google_client_id && window.google?.accounts?.id) {
          window.google.accounts.id.initialize({
            client_id: cfg.google_client_id,
            callback: handleGoogleCredentialResponse,
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleGoogleCredentialResponse = async (response) => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: response.credential }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Google authentication failed');
      onLoginSuccess(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Invalid credentials');
      }
      onLoginSuccess(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = () => {
    if (authConfig.cognito_enabled && authConfig.cognito_domain && authConfig.cognito_client_id) {
      const redirectUri = encodeURIComponent(window.location.origin + '/dashboard');
      window.location.href = `${authConfig.cognito_domain}/oauth2/authorize?identity_provider=Google&redirect_uri=${redirectUri}&response_type=CODE&client_id=${authConfig.cognito_client_id}&scope=email+openid+profile`;
      return;
    }
    if (authConfig.google_enabled && window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
      return;
    }
    setError('Google / AWS Cognito OAuth is ready — set GOOGLE_CLIENT_ID (or COGNITO_DOMAIN + COGNITO_CLIENT_ID) in environment variables to enable Google Sign-In.');
  };

  const fillDemo = (role) => {
    if (role === 'admin') {
      setEmail('admin@lakehouse.local');
      setPassword('admin123');
    } else {
      setEmail('user@lakehouse.local');
      setPassword('user123');
    }
    setError('');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.08),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_45%)] pointer-events-none" />

      <div className="w-full max-w-md bg-zinc-900/80 border border-zinc-800 rounded-2xl p-7 shadow-2xl backdrop-blur-xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-zinc-100 tracking-tight">Crypto Lakehouse Hub</h1>
            <p className="text-xs text-zinc-400">Sign in to access Admin Control Plane or BI Portal</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@lakehouse.local"
                className="w-full pl-10 pr-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-amber-500/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-amber-500/60"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px bg-zinc-800 flex-1" />
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">Or Continue With</span>
          <div className="h-px bg-zinc-800 flex-1" />
        </div>

        <button
          type="button"
          onClick={handleGoogleClick}
          className="w-full py-2.5 px-4 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <Chrome className="w-4 h-4 text-sky-400" />
          <span>Sign in with Google {authConfig.cognito_enabled ? '(AWS Cognito)' : ''}</span>
        </button>

        <div className="mt-6 pt-5 border-t border-zinc-800">
          <p className="text-[11px] text-zinc-500 mb-2.5 text-center">Quick Role Fill (Local / Demo Accounts)</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              className="py-2 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Access</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('user')}
              className="py-2 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>General User</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
