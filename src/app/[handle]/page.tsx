import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createClient as createSupabase } from '@supabase/supabase-js';
import CityView from '@/components/CityView';
import { parseCityConfig } from '@/engine/schema';
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from '@/lib/supabase/env';
import type { Database } from '@/lib/supabase/types';
import type { CityConfig } from '@/engine/types';

const HANDLE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

/** Published cities are public: read with the anon key (no cookies), via get_published_city only. */
const getCity = cache(async (handle: string): Promise<CityConfig | null> => {
  if (!supabaseConfigured() || !HANDLE.test(handle)) return null;
  const supabase = createSupabase<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc('get_published_city', { p_handle: handle });
  if (error || !data) return null;
  const parsed = parseCityConfig(data);
  return parsed.ok ? parsed.config : null;
});

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const city = await getCity(handle.toLowerCase());
  if (!city) return { title: 'City not found · Ashville' };
  return {
    title: `${city.cityName} · ${city.owner.name}`,
    description: `${city.owner.name}, ${city.owner.title}. ${city.about.intro}`.slice(0, 200),
  };
}

export const revalidate = 60;

export default async function PublicCity({ params }: Props) {
  const { handle } = await params;
  const city = await getCity(handle.toLowerCase());
  if (!city) notFound();
  return <CityView config={city} />;
}
