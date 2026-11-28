import { describe, expect, it } from 'vitest';
import { toFill, type ResumeData } from '@/lib/resume';
import { parseCityConfig } from '@/engine/schema';
import seedJson from '@seed/aswath.json';
import type { CityConfig } from '@/engine/types';

const seed = seedJson as CityConfig;

const sample: ResumeData = {
  name: '  Ada   Lovelace ', headline: 'Analyst', email: 'ada@example.com',
  summary: 'I write programs for engines that do not exist yet.',
  atAGlance: [{ value: '10+', label: 'years' }, { value: '', label: 'dropped: no value' }],
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/ada' },
    { label: 'Bad', url: 'javascript:alert(1)' },
    { label: 'Plain http', url: 'http://example.com' },
  ],
  jobs: [{ title: 'Analyst', organisation: 'Babbage & Co', location: 'London', dates: '1842 – 1843', description: '',
    achievements: ['Published the first algorithm', ''], metrics: [{ value: '1st', label: 'computer program' }] }],
  projects: [],
  education: [{ qualification: 'Private tutoring', institution: 'Home', location: '', year: '1830s', result: '', highlights: [] }],
  skillGroups: [{ group: 'Maths', skills: ['Analysis', 'x'.repeat(200)] }, { group: 'Empty', skills: [] }],
  certifications: [],
};

describe('résumé fill', () => {
  const fill = toFill(sample);

  it('keeps only https links, plus mailto to the résumé email', () => {
    const urls = fill.about.entries.flatMap(e => e.links ?? []).map(l => l.url);
    expect(urls).toEqual(['https://www.linkedin.com/in/ada', 'mailto:ada@example.com']);
  });

  it('tidies whitespace, drops empty values and clips long ones', () => {
    expect(fill.owner.name).toBe('Ada Lovelace');
    expect(fill.about.entries[0].stats).toEqual([{ value: '10+', label: 'years' }]);
    expect(fill.sections.career?.[0]).toEqual({
      title: 'Analyst', meta: 'Babbage & Co · London · 1842 – 1843',
      stats: [{ value: '1st', label: 'computer program' }], bullets: ['Published the first algorithm'],
    });
    expect(fill.sections.skills).toHaveLength(1);
    expect(fill.sections.skills?.[0].tags?.[1]).toHaveLength(40);
  });

  it('produces content that passes the same validation as Save', () => {
    const c: CityConfig = structuredClone(seed);
    c.owner = { ...c.owner, name: fill.owner.name, firstName: 'Ada', title: fill.owner.title, email: fill.owner.email };
    c.about.intro = fill.about.intro; c.about.entries = fill.about.entries;
    for (const s of c.sections) if (fill.sections[s.id]?.length) s.entries = fill.sections[s.id]!;
    const r = parseCityConfig(c);
    expect(r.ok ? 'ok' : r.errors).toBe('ok');
  });
});
