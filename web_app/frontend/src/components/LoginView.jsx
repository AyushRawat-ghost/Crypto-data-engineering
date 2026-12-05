import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, AlertCircle, Shield, User } from 'lucide-react';

export default function LoginView({ onLoginSuccess }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const googleBtnRef = useRef(null);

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

  useEffect(() => {
    let active = true;
    let pollTimer = null;

    fetch('/api/auth/config')
      .then(r => (r.ok ? r.json() : {}))
      .then(cfg => {
        if (!active || !cfg.google_client_id) return;

        const initGoogle = () => {
          if (!active || !window.google?.accounts?.id || !googleBtnRef.current) return false;
          window.google.accounts.id.initialize({
            client_id: cfg.google_client_id,
            callback: handleGoogleCredentialResponse,
          });
          googleBtnRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'filled_black',
            size: 'large',
            shape: 'pill',
            width: 340,
            text: 'continue_with',
          });
          setGoogleReady(true);
          return true;
        };

        if (!initGoogle()) {
          pollTimer = setInterval(() => {
            if (initGoogle()) {
              clearInterval(pollTimer);
            }
          }, 200);
        }
      })
      .catch(() => {
        if (active) setError('Could not load authentication configuration.');
      });

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.08),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_45%)] pointer-events-none" />

      <div className="w-full max-w-md bg-zinc-900/80 border border-zinc-800 rounded-2xl p-8 shadow-2xl backdrop-blur-xl relative z-10">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mb-4">
            <Sparkles className="w-6 h-6 text-amber-400" />
          </div>
          <h1 className="text-xl font-bold text-zinc-100 tracking-tight">Crypto Lakehouse Hub</h1>
          <p className="text-xs text-zinc-400 mt-1.5">
            Passwordless sign-in powered by Google
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col items-center justify-center py-2">
          <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
          {!googleReady && !error && (
            <p className="text-xs text-zinc-500 mt-2">Loading Google Sign-In...</p>
          )}
          {loading && (
            <p className="text-xs text-amber-400 mt-3 font-medium">Verifying Google session...</p>
          )}
        </div>

        <div className="mt-7 pt-5 border-t border-zinc-800 space-y-2.5 text-[11px] text-zinc-400">
          <div className="flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Authorized Admin Google accounts unlock the full Lakehouse Control Panel.</span>
          </div>
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Any Google account can sign in to access the Live Market BI & AI Portal.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
