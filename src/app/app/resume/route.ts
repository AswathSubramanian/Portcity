import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { readResume, ResumeError, toFill } from '@/lib/resume';

/** Reading a PDF with Claude can take a little while. */
export const maxDuration = 120;

const MAX_BYTES = 5 * 1024 * 1024;
const PER_DAY = 5;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/**
 * POST a résumé PDF (multipart field "file"). Returns the extracted content for the editor to
 * show for review. Nothing is saved, and the PDF is not stored.
 */
export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) return fail(503, "Résumé import isn't set up on this server yet.");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return fail(401, 'Your session has ended. Sign in again.');

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return fail(400, 'Choose a PDF of your résumé.');
  if (file.size > MAX_BYTES) return fail(413, 'That PDF is over 5 MB. Export a smaller version and try again.');
  const pdf = Buffer.from(await file.arrayBuffer());
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') return fail(415, "That file isn't a PDF. Save your résumé as a PDF and try again.");

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase.from('resume_imports').select('id', { count: 'exact', head: true }).gte('created_at', since);
  if ((count ?? 0) >= PER_DAY) return fail(429, `You can fill from a résumé ${PER_DAY} times a day. Try again tomorrow.`);
  const { error: logError } = await supabase.from('resume_imports').insert({ user_id: uid });
  if (logError) return fail(500, 'Something went wrong. Try again in a moment.');

  try {
    return NextResponse.json({ fill: toFill(await readResume(pdf)) });
  } catch (e) {
    return fail(502, e instanceof ResumeError ? e.message : 'Reading your résumé failed. Try again in a moment.');
  }
}
