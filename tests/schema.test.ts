import { describe, expect, it } from 'vitest';
import { parseCityConfig } from '@/engine/schema';
import { starterConfig } from '@/lib/starter';
import seedJson from '@seed/aswath.json';
import type { CityConfig } from '@/engine/types';

const seed = seedJson as CityConfig;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

describe('CityConfig validation', () => {
  it("accepts Aswath's seed and the starter city", () => {
    expect(parseCityConfig(seed)).toMatchObject({ ok: true });
    expect(parseCityConfig(starterConfig('Ada Lovelace', 'ada@example.com'))).toMatchObject({ ok: true });
  });

  it('rejects non-https links, including javascript: URLs', () => {
    for (const url of ['javascript:alert(1)', 'http://example.com', 'data:text/html,hi', 'mailto:someone-else@example.com']) {
      const c = clone(seed); c.sections[0].entries[0].links = [{ label: 'x', url }];
      expect(parseCityConfig(c).ok, url).toBe(false);
    }
  });

  it("allows a mailto: link only to the owner's own email", () => {
    const c = clone(seed); c.sections[0].entries[0].links = [{ label: 'Mail', url: `mailto:${seed.owner.email}` }];
    expect(parseCityConfig(c).ok).toBe(true);
  });

  it('rejects bad colours, missing buildings and oversized text', () => {
    const a = clone(seed); a.sections[0].color = 'red; background:url(x)';
    const b = clone(seed); b.sections = b.sections.slice(0, 5);
    const c = clone(seed); c.about.intro = 'x'.repeat(5000);
    const d = clone(seed); d.sections[1].id = 'career';
    for (const x of [a, b, c, d]) expect(parseCityConfig(x).ok).toBe(false);
  });

  it('rejects non-https media and recommender links', () => {
    const a = clone(seed); a.theatre.media = [{ type: 'photo', src: 'javascript:alert(1)' }];
    const b = clone(seed); b.locals[0].link = 'javascript:alert(1)';
    expect(parseCityConfig(a).ok).toBe(false);
    expect(parseCityConfig(b).ok).toBe(false);
  });

  it('keeps HTML in text as plain text (escaping is the renderer\'s job)', () => {
    const c = clone(seed); c.about.intro = '<img src=x onerror=alert(1)>';
    const r = parseCityConfig(c);
    expect(r.ok && r.config.about.intro).toBe('<img src=x onerror=alert(1)>');
  });
});
