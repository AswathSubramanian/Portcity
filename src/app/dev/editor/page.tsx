import { notFound } from 'next/navigation';
import Editor from '@/app/app/Editor';
import seed from '@seed/aswath.json';
import type { CityConfig } from '@/engine/types';

/** Development only: the editor with the seed city, no account needed. Saving needs Supabase. */
export default function DevEditor() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Editor initial={seed as CityConfig} uid={null} handle="aswath" host="localhost:3000" status="draft" publishedAt={null} savedAt={new Date().toISOString()} />;
}
