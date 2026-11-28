'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { parseCityConfig } from '@/engine/schema';
import type { CityConfig } from '@/engine/types';
import { cleanupMedia } from '@/lib/media-cleanup';

export type ActionResult = { ok: true; at?: string } | { ok: false; errors: string[] };

async function userId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

/** Save the draft. Validated here; RLS makes sure it can only ever be the caller's city. */
export async function saveCity(input: unknown): Promise<ActionResult> {
  const parsed = parseCityConfig(input);
  if (!parsed.ok) return parsed;
  const supabase = await createClient();
  const uid = await userId(supabase);
  if (!uid) return { ok: false, errors: ['Your session has ended. Sign in again.'] };
  const { data, error } = await supabase.from('cities').update({ config: parsed.config }).eq('owner_id', uid).select('updated_at').single();
  if (error) return { ok: false, errors: ['Could not save. Try again in a moment.'] };
  await cleanupMedia(supabase, uid).catch(() => {});
  return { ok: true, at: data.updated_at };
}

/** Save, then copy the draft to the public page. */
export async function publishCity(input: CityConfig): Promise<ActionResult> {
  const saved = await saveCity(input);
  if (!saved.ok) return saved;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('publish_city');
  if (error) return { ok: false, errors: [error.message.includes('handle') ? 'Choose your web address before publishing.' : 'Could not publish. Try again in a moment.'] };
  const uid = (await userId(supabase))!;
  await cleanupMedia(supabase, uid).catch(() => {});
  const { data: p } = await supabase.from('profiles').select('handle').eq('id', uid).single();
  if (p?.handle) revalidatePath(`/${p.handle}`);
  return { ok: true, at: data ?? undefined };
}

export async function unpublishCity(): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('unpublish_city');
  if (error) return { ok: false, errors: ['Could not unpublish. Try again in a moment.'] };
  const uid = (await userId(supabase))!;
  await cleanupMedia(supabase, uid).catch(() => {});
  const { data: p } = await supabase.from('profiles').select('handle').eq('id', uid).single();
  if (p?.handle) revalidatePath(`/${p.handle}`);
  return { ok: true };
}

const HANDLE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

/** Pick a web address (handle) and display name. The database enforces uniqueness and reserved words. */
export async function setProfile(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const handle = String(form.get('handle') ?? '').trim().toLowerCase();
  const displayName = String(form.get('display_name') ?? '').trim().slice(0, 80);
  if (!HANDLE.test(handle)) return { ok: false, errors: ['Use 3–30 lowercase letters, numbers or hyphens, starting and ending with a letter or number.'] };
  if (!displayName) return { ok: false, errors: ['Add your name.'] };
  const supabase = await createClient();
  const uid = await userId(supabase);
  if (!uid) return { ok: false, errors: ['Your session has ended. Sign in again.'] };
  const { error } = await supabase.from('profiles').update({ handle, display_name: displayName }).eq('id', uid);
  if (error) {
    if (error.code === '23505') return { ok: false, errors: [`${handle} is taken. Try another.`] };
    if (error.code === '23514') return { ok: false, errors: [`${handle} isn't available. Try another.`] };
    return { ok: false, errors: ['Could not save. Try again in a moment.'] };
  }
  revalidatePath('/app');
  return { ok: true };
}
