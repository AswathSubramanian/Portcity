import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { supabaseConfigured } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';
import { starterConfig } from '@/lib/starter';
import { parseCityConfig } from '@/engine/schema';
import NotConfigured from '@/components/NotConfigured';
import HandleForm from './HandleForm';
import Editor from './Editor';
import styles from './app.module.css';

/** Always per-request: depends on the visitor's session. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Your city · Ashville' };

export default async function AppPage() {
  if (!supabaseConfigured()) return <NotConfigured />;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) redirect('/login');
  const uid = claims.sub;
  const email = typeof claims.email === 'string' ? claims.email : '';

  const { data: profile } = await supabase.from('profiles').select('handle, display_name').eq('id', uid).single();
  if (!profile?.handle) {
    return (
      <main className={styles.center}>
        <div className={styles.card}>
          <h1 className={styles.logo}>Welcome</h1>
          <p className={styles.mute}>Pick your name and the web address your city will live at.</p>
          <HandleForm defaultName={profile?.display_name ?? ''} host={(await headers()).get('host') ?? ''} />
        </div>
      </main>
    );
  }

  let { data: city } = await supabase.from('cities').select('config, status, published_at, updated_at').eq('owner_id', uid).maybeSingle();
  if (!city) {
    const { data } = await supabase.from('cities')
      .insert({ owner_id: uid, config: starterConfig(profile.display_name, email) })
      .select('config, status, published_at, updated_at').single();
    city = data;
  }
  if (!city) return <main className={styles.center}><p className={styles.err}>We couldn&apos;t load your city. Refresh to try again.</p></main>;

  const parsed = parseCityConfig(city.config);
  const config = parsed.ok ? parsed.config : starterConfig(profile.display_name, email);
  return (
    <Editor
      initial={config}
      uid={uid}
      handle={profile.handle}
      host={(await headers()).get('host') ?? ''}
      status={city.status}
      publishedAt={city.published_at}
      savedAt={city.updated_at}
    />
  );
}
