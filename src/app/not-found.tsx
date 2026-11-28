import Link from 'next/link';
import styles from './app/app.module.css';

export default function NotFound() {
  return (
    <main className={styles.center}>
      <div className={styles.card}>
        <h1 className={styles.logo}>No city here</h1>
        <p className={styles.mute}>There&apos;s no published city at this address yet.</p>
        <p><Link href="/">Back to Ashville</Link></p>
      </div>
    </main>
  );
}
