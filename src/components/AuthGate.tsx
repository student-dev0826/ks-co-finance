'use client';

import { useState } from 'react';
import { Lock, Watch } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase';

interface AuthGateProps {
  onSignedIn: () => void;
}

export function AuthGate({ onSignedIn }: AuthGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const sb = getSupabaseClient();
    if (!sb) {
      setLoading(false);
      return;
    }

    const { error: signInError } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);
    if (signInError) {
      setError('Invalid partner credentials. Check your email and password.');
      return;
    }
    onSignedIn();
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#DDE2EA] rounded-md overflow-hidden">
        <div className="bg-[#10243E] text-white px-7 py-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-white/10 border border-white/20 flex items-center justify-center">
              <Watch className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">KS. Co</h1>
              <p className="text-xs text-slate-300">Private partner finance ledger</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#10243E]">Sign in to partner vault</h2>
            <p className="text-sm text-[#5A677A] mt-1">
              Restricted to the two KS. Co owners. Use your assigned partner account.
            </p>
          </div>

          {error && (
            <div className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 rounded">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="partner-email" className="block text-sm font-medium text-[#10243E]">
              Partner email
            </label>
            <input
              id="partner-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@ksco.ph"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded bg-white text-[#10243E]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="partner-password" className="block text-sm font-medium text-[#10243E]">
              Password
            </label>
            <input
              id="partner-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded bg-white text-[#10243E]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#10243E] hover:bg-[#1A355B] text-white text-sm font-medium py-2.5 px-4 rounded transition-colors disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            {loading ? 'Signing in...' : 'Open KS. Co ledger'}
          </button>
        </form>
      </div>
    </div>
  );
}
