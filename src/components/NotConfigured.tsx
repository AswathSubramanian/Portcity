import Link from 'next/link';
import styles from '@/app/app/app.module.css';

/** Shown when the Supabase env vars aren't set, so the site still runs (the demo works without them). */
export default function NotConfigured() {
  return (
    <main className={styles.center}>
      <div className={styles.card}>
        <h1 className={styles.logo}>Ashville</h1>
        <p>Accounts aren&apos;t set up on this server yet.</p>
        <p className={styles.mute}>Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code> (see <code>.env.example</code>) and restart.</p>
        <p><Link href="/demo">Walk the demo city instead</Link></p>
      </div>
    </main>
  );
}
