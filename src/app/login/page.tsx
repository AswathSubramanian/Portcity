import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { supabaseConfigured } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';
import LoginForm from './LoginForm';
import NotConfigured from '@/components/NotConfigured';
import styles from '../app/app.module.css';

/** Always per-request: depends on the visitor's session. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Sign in · Ashville' };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!supabaseConfigured()) return <NotConfigured />;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect('/app');
  const { error } = await searchParams;
  return (
    <main className={styles.center}>
      <div className={styles.card}>
        <h1 className={styles.logo}>Ashville</h1>
        <p className={styles.mute}>Sign in to build your city.</p>
        {error === 'link' && <p className={styles.err} role="alert">That sign-in link didn&apos;t work or has expired. Try again.</p>}
        <LoginForm />
      </div>
    </main>
  );
}
