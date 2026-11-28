/**
 * Runtime validation for CityConfig. Every save and every public render goes through
 * parseCityConfig(), so the engine only ever sees well-formed, size-limited content.
 */
import { z } from 'zod';
import type { CityConfig } from './types';
import { SECTION_ORDER } from './layout';

const str = (max: number) => z.string().trim().max(max);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #ff3ea5');
const httpsUrl = z.string().trim().max(500).refine(u => {
  try { return new URL(u).protocol === 'https:'; } catch { return false; }
}, 'Links must start with https://');

export const LIMITS = { entries: 20, stats: 6, bullets: 12, tags: 24, links: 6, locals: 7, lines: 6, media: 60 };

const entry = z.object({
  title: str(120).optional(),
  meta: str(160).optional(),
  text: str(1200).optional(),
  stats: z.array(z.object({ value: str(16), label: str(60) })).max(LIMITS.stats).optional(),
  bullets: z.array(str(400)).max(LIMITS.bullets).optional(),
  tags: z.array(str(40)).max(LIMITS.tags).optional(),
  links: z.array(z.object({ label: str(40), url: z.string().trim().max(500) })).max(LIMITS.links).optional(),
});

const section = z.object({
  id: z.enum(SECTION_ORDER as [string, ...string[]]),
  name: str(28).min(1),
  kicker: str(40),
  shortName: str(12).min(1),
  tagline: str(28),
  color,
  intro: str(400),
  entries: z.array(entry).max(LIMITS.entries),
});

const look = z.object({
  shirt: color, pants: color, skin: color, hair: color,
  style: z.enum(['short', 'long', 'cap', 'bun']).optional(),
  hat: color.optional(),
  shades: z.boolean().optional(),
});

export const cityConfigSchema = z.object({
  version: z.literal(1),
  cityName: str(24).min(1),
  owner: z.object({
    name: str(60).min(1),
    firstName: str(30).min(1),
    title: str(60),
    email: z.union([z.email().max(200), z.literal('')]).optional(),
  }),
  intro: z.object({ tagline: str(40), welcome: str(300) }),
  about: z.object({ kicker: str(60), color, intro: str(800), entries: z.array(entry).max(LIMITS.entries) }),
  sections: z.array(section).length(6).refine(
    s => SECTION_ORDER.every(id => s.filter(x => x.id === id).length === 1),
    'Each of the six buildings must appear once',
  ),
  theatre: z.object({
    marquee: str(32),
    media: z.array(z.object({
      type: z.enum(['photo', 'video']), src: httpsUrl, poster: httpsUrl.optional(), caption: str(140).optional(),
    })).max(LIMITS.media),
  }),
  locals: z.array(z.object({
    name: str(60).min(1), role: str(80).optional(), link: z.union([httpsUrl, z.literal('')]).optional(),
    lines: z.array(str(300)).min(1).max(LIMITS.lines), look,
  })).max(LIMITS.locals),
  mailbox: z.object({ kicker: str(24), color, intro: str(300) }),
});

/**
 * Links in entries may be https://, or a mailto: to the owner's own address. Checked here
 * (not in the schema) because it depends on owner.email.
 */
function linkProblems(c: CityConfig): string[] {
  const out: string[] = [];
  const email = c.owner.email?.toLowerCase();
  const check = (where: string, entries: CityConfig['about']['entries']) => entries.forEach((e, i) => e.links?.forEach(l => {
    let ok = false;
    try {
      const u = new URL(l.url);
      ok = u.protocol === 'https:' || (u.protocol === 'mailto:' && !!email && u.pathname.toLowerCase() === email);
    } catch { /* invalid */ }
    if (!ok) out.push(`${where}, card ${i + 1}: "${l.label}" must link to an https:// address (or mailto: your own email)`);
  }));
  check('About', c.about.entries);
  c.sections.forEach(s => check(s.name, s.entries));
  return out;
}

export type ParseResult = { ok: true; config: CityConfig } | { ok: false; errors: string[] };

export function parseCityConfig(input: unknown): ParseResult {
  const r = cityConfigSchema.safeParse(input);
  if (!r.success) return { ok: false, errors: r.error.issues.slice(0, 12).map(i => `${i.path.join('.') || 'config'}: ${i.message}`) };
  const config = r.data as CityConfig;
  config.sections.sort((a, b) => SECTION_ORDER.indexOf(a.id) - SECTION_ORDER.indexOf(b.id));
  const links = linkProblems(config);
  if (links.length) return { ok: false, errors: links };
  return { ok: true, config };
}
