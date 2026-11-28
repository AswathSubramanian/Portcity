'use client';

import { useActionState } from 'react';
import { setProfile, type ActionResult } from './actions';
import styles from './app.module.css';

export default function HandleForm({ defaultName, host }: { defaultName: string; host: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(setProfile, null);
  return (
    <form action={action} className={styles.form}>
      <label>Your name<input name="display_name" required maxLength={80} defaultValue={defaultName} autoComplete="name" /></label>
      <label>
        Web address
        <span className={styles.prefix}><span>{host}/</span><input name="handle" required pattern="[a-z0-9][a-z0-9-]{1,28}[a-z0-9]" maxLength={30} placeholder="your-name" autoCapitalize="none" spellCheck={false} /></span>
      </label>
      <p className={styles.hint}>3–30 lowercase letters, numbers and hyphens.</p>
      {state && !state.ok && <p className={styles.err} role="alert">{state.errors[0]}</p>}
      <button type="submit" className={styles.primary} disabled={pending}>{pending ? 'Saving…' : 'Build my city'}</button>
    </form>
  );
}
