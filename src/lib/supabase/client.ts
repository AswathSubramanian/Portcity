'use client';
import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL } from './env';
import type { Database } from './types';

export const createClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
