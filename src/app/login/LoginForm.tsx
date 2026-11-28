'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import styles from '../app/app.module.css';

type Mode = 'signin' | 'signup' | 'magic';

export default function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const callback = () => `${window.location.origin}/auth/callback?next=/app`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const supabase = createClient();
    try {
      if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback() } });
        if (error) throw error;
        setMsg({ kind: 'ok', text: 'Check your email for a sign-in link.' });
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callback() } });
        if (error) throw error;
        if (data.session) router.replace('/app');
        else setMsg({ kind: 'ok', text: 'Check your email to confirm your account, then come back and sign in.' });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace('/app');
        router.refresh();
      }
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Something went wrong. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback() } });
    if (error) { setMsg({ kind: 'err', text: error.message }); setBusy(false); }
  }

  return (
    <>
      <button type="button" className={styles.google} onClick={google} disabled={busy}>Continue with Google</button>
      <div className={styles.or}><span>or</span></div>
      <div className={styles.tabs} role="tablist">
        {(['signin', 'signup', 'magic'] as Mode[]).map(m => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? styles.tabOn : styles.tab} onClick={() => { setMode(m); setMsg(null); }}>
            {m === 'signin' ? 'Sign in' : m === 'signup' ? 'Create account' : 'Email me a link'}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className={styles.form}>
        <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        {mode !== 'magic' && (
          <label>Password<input type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>
        )}
        {msg && <p className={msg.kind === 'ok' ? styles.ok : styles.err} role="status">{msg.text}</p>}
        <button type="submit" className={styles.primary} disabled={busy}>
          {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send link'}
        </button>
      </form>
    </>
  );
}
