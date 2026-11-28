import 'server-only';
import type { createClient } from '@/lib/supabase/server';
import type { CityConfig } from '@/engine/types';

const BUCKET = 'city-media';

/**
 * Delete the user's uploaded photos that neither the draft nor the published city uses any more.
 * Runs after save, publish and unpublish, so a removed photo stops being reachable once the
 * live page no longer shows it. Storage policies limit this to the user's own folder.
 */
export async function cleanupMedia(supabase: Awaited<ReturnType<typeof createClient>>, uid: string) {
  const { data: city } = await supabase.from('cities').select('config, published_config').eq('owner_id', uid).maybeSingle();
  if (!city) return;
  const inUse = new Set<string>();
  for (const c of [city.config, city.published_config] as (CityConfig | null)[]) {
    for (const m of c?.theatre?.media ?? []) for (const u of [m.src, m.poster]) {
      const name = u && objectName(u, uid);
      if (name) inUse.add(name);
    }
  }
  const { data: files } = await supabase.storage.from(BUCKET).list(uid, { limit: 1000 });
  const stale = (files ?? []).map(f => `${uid}/${f.name}`).filter(n => !inUse.has(n));
  if (stale.length) await supabase.storage.from(BUCKET).remove(stale);
}

/** "<uid>/<file>" for a public URL inside this user's folder, else null. */
function objectName(url: string, uid: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  const name = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
  return name.startsWith(`${uid}/`) ? name : null;
}
