'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import CityView from '@/components/CityView';
import { LIMITS, parseCityConfig } from '@/engine/schema';
import type { CityConfig, Entry, Local, Section } from '@/engine/types';
import { publishCity, saveCity, unpublishCity } from './actions';
import styles from './app.module.css';
import TheatrePhotos from './TheatrePhotos';
import ResumeImport from './ResumeImport';

type Tab = 'city' | 'about' | Section['id'] | 'locals' | 'mailbox';

interface Props {
  initial: CityConfig;
  /** Signed-in user's id, for photo uploads (null in the dev preview). */
  uid: string | null;
  handle: string;
  host: string;
  status: 'draft' | 'published';
  publishedAt: string | null;
  savedAt: string;
}

/** Dates are formatted in the browser only, so server and client HTML match. */
function When({ iso }: { iso: string | null }) {
  const [text, setText] = useState('');
  useEffect(() => { setText(iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''); }, [iso]);
  return <time dateTime={iso ?? undefined}>{text}</time>;
}

export default function Editor({ initial, uid, handle, host, status: initialStatus, publishedAt: initialPub, savedAt: initialSaved }: Props) {
  const [config, setConfig] = useState(initial);
  const [preview, setPreview] = useState(initial);
  const [tab, setTab] = useState<Tab>('city');
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [publishedAt, setPublishedAt] = useState(initialPub);
  const [savedAt, setSavedAt] = useState(initialSaved);
  const [pending, start] = useTransition();
  /** Bumped when content is replaced wholesale (résumé import) so list fields re-read their values. */
  const [formKey, setFormKey] = useState(0);

  /* Rebuild the 3D preview a moment after typing stops. */
  useEffect(() => {
    const t = setTimeout(() => { const r = parseCityConfig(config); if (r.ok) setPreview(r.config); }, 900);
    return () => clearTimeout(t);
  }, [config]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (fn: (c: CityConfig) => void) => {
    setConfig(prev => { const next = structuredClone(prev); fn(next); return next; });
    setDirty(true); setNote('');
  };

  const run = (kind: 'save' | 'publish' | 'unpublish') => start(async () => {
    setNote('');
    if (kind !== 'unpublish') {
      const r = parseCityConfig(config);
      if (!r.ok) { setErrors(r.errors); return; }
    }
    const res = kind === 'save' ? await saveCity(config) : kind === 'publish' ? await publishCity(config) : await unpublishCity();
    if (!res.ok) { setErrors(res.errors); return; }
    setErrors([]);
    if (kind !== 'unpublish') { setDirty(false); setSavedAt(new Date().toISOString()); }
    if (kind === 'publish') { setStatus('published'); setPublishedAt(res.at ?? new Date().toISOString()); setNote('Published. Your city is live.'); }
    else if (kind === 'unpublish') { setStatus('draft'); setPublishedAt(null); setNote('Your city is offline now. Your draft is kept.'); }
    else setNote('Saved.');
  });

  const sectionTabs = config.sections.map(s => ({ id: s.id as Tab, label: s.shortName || s.name }));
  const tabs: { id: Tab; label: string }[] = [{ id: 'city', label: 'City' }, { id: 'about', label: 'About' }, ...sectionTabs, { id: 'locals', label: 'Locals' }, { id: 'mailbox', label: 'Mailbox' }];
  const liveUrl = `/${handle}`;

  return (
    <div className={styles.editor}>
      <header className={styles.bar}>
        <span className={styles.brand}>Ashville</span>
        <span className={status === 'published' ? styles.pillLive : styles.pill}>{status === 'published' ? 'Live' : 'Draft'}</span>
        <span className={styles.meta}>
          {dirty ? 'Unsaved changes' : <>Saved <When iso={savedAt} /></>}
          {status === 'published' && <> · <a href={liveUrl} target="_blank" rel="noopener">{host}{liveUrl}</a></>}
        </span>
        <span className={styles.grow} />
        <ResumeImport config={config} onApply={(fn, summary) => { update(fn); setErrors([]); setNote(summary); setFormKey(k => k + 1); }} />
        <button type="button" className={styles.secondary} onClick={() => run('save')} disabled={pending || !dirty}>Save</button>
        <button type="button" className={styles.primary} onClick={() => run('publish')} disabled={pending}>{status === 'published' ? 'Publish changes' : 'Publish'}</button>
        {status === 'published' && <button type="button" className={styles.ghost} onClick={() => run('unpublish')} disabled={pending}>Unpublish</button>}
        <form action="/auth/signout" method="post"><button type="submit" className={styles.ghost}>Sign out</button></form>
      </header>

      {(errors.length > 0 || note) && (
        <div className={errors.length ? styles.errBox : styles.okBox} role={errors.length ? 'alert' : 'status'}>
          {errors.length > 0 ? <><b>Fix these before saving:</b><ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></> : note}
        </div>
      )}

      <div className={styles.split}>
        <nav className={styles.side} aria-label="Sections">
          {tabs.map(t => <button key={t.id} type="button" className={tab === t.id ? styles.navOn : styles.nav} onClick={() => setTab(t.id)}>{t.label}</button>)}
        </nav>

        <section className={styles.panel} key={formKey}>
          {tab === 'city' && <CityTab c={config} update={update} />}
          {tab === 'about' && <AboutTab c={config} update={update} />}
          {config.sections.map((s, i) => tab === s.id && <SectionTab key={s.id} s={s} i={i} update={update} c={config} uid={uid} />)}
          {tab === 'locals' && <LocalsTab c={config} update={update} />}
          {tab === 'mailbox' && <MailboxTab c={config} update={update} />}
        </section>

        <section className={styles.preview} aria-label="Live preview">
          <CityView config={preview} fill="parent" preview />
          <p className={styles.previewNote}>Preview · drag to look, W/S to walk after clicking the city</p>
        </section>
      </div>
      {status === 'published' && publishedAt && <p className={styles.footNote}>Last published <When iso={publishedAt} />.</p>}
    </div>
  );
}

/* ---------- tabs ---------- */
type U = (fn: (c: CityConfig) => void) => void;

function CityTab({ c, update }: { c: CityConfig; update: U }) {
  return (
    <>
      <h2>Your city</h2>
      <Text label="City name" max={24} value={c.cityName} onChange={v => update(d => { d.cityName = v; })} hint="On the intro card, the HUD and the rooftop sign." />
      <Text label="Your name" max={60} value={c.owner.name} onChange={v => update(d => { d.owner.name = v; })} />
      <Text label="First name" max={30} value={c.owner.firstName} onChange={v => update(d => { d.owner.firstName = v; })} hint='Used in "Hi …," on contact notes.' />
      <Text label="Job title" max={60} value={c.owner.title} onChange={v => update(d => { d.owner.title = v; })} />
      <Text label="Email for contact notes" max={200} type="email" value={c.owner.email ?? ''} onChange={v => update(d => { d.owner.email = v; })} hint="Visitors' notes open addressed to this. It is shown on your city." />
      <Text label="Tagline under the logo" max={40} value={c.intro.tagline} onChange={v => update(d => { d.intro.tagline = v; })} />
      <Area label="Welcome message" max={300} value={c.intro.welcome} onChange={v => update(d => { d.intro.welcome = v; })} />
    </>
  );
}

function AboutTab({ c, update }: { c: CityConfig; update: U }) {
  return (
    <>
      <h2>About you</h2>
      <p className={styles.hint}>Opens from the phone and from &ldquo;Skip the game and read my résumé&rdquo;.</p>
      <Text label="Line under your name" max={60} value={c.about.kicker} onChange={v => update(d => { d.about.kicker = v; })} />
      <Color label="Accent colour" value={c.about.color} onChange={v => update(d => { d.about.color = v; })} />
      <Area label="Summary" max={800} rows={5} value={c.about.intro} onChange={v => update(d => { d.about.intro = v; })} />
      <Entries entries={c.about.entries} onChange={e => update(d => { d.about.entries = e; })} />
    </>
  );
}

function SectionTab({ s, i, update, c, uid }: { s: Section; i: number; update: U; c: CityConfig; uid: string | null }) {
  const set = (fn: (x: Section) => void) => update(d => fn(d.sections[i]));
  return (
    <>
      <h2>{s.name || 'Building'}</h2>
      <Text label="Building name (neon sign)" max={28} value={s.name} onChange={v => set(x => { x.name = v; })} />
      <Text label="Subtitle" max={40} value={s.kicker} onChange={v => set(x => { x.kicker = v; })} />
      <div className={styles.row}>
        <Text label="Phone label" max={12} value={s.shortName} onChange={v => set(x => { x.shortName = v; })} />
        <Text label="Intro card label" max={28} value={s.tagline} onChange={v => set(x => { x.tagline = v; })} />
      </div>
      <Color label="Accent colour" value={s.color} onChange={v => set(x => { x.color = v; })} />
      <Area label="Intro" max={400} value={s.intro} onChange={v => set(x => { x.intro = v; })} />
      {s.id === 'theatre'
        ? <>
            <Text label="Marquee (sign over the entrance)" max={32} value={c.theatre.marquee} onChange={v => update(d => { d.theatre.marquee = v; })} />
            <TheatrePhotos uid={uid} media={c.theatre.media} onChange={m => update(d => { d.theatre.media = m; })} />
          </>
        : <Entries entries={s.entries} onChange={e => set(x => { x.entries = e; })} />}
    </>
  );
}

function LocalsTab({ c, update }: { c: CityConfig; update: U }) {
  const [rev, setRev] = useState(0);
  const set = (i: number, fn: (l: Local) => void) => update(d => fn(d.locals[i]));
  return (
    <>
      <h2>Locals</h2>
      <p className={styles.hint}>Townspeople who say a few words about you. Up to {LIMITS.locals}. They stand at fixed spots around town, in this order.</p>
      {c.locals.map((l, i) => (
        <fieldset key={`${rev}-${i}`} className={styles.entry}>
          <legend>Local {i + 1}</legend>
          <Text label="Name" max={60} value={l.name} onChange={v => set(i, x => { x.name = v; })} />
          <Text label="Role" max={80} value={l.role ?? ''} onChange={v => set(i, x => { x.role = v; })} />
          <Text label="Profile link (https://…)" max={500} value={l.link ?? ''} onChange={v => set(i, x => { x.link = v; })} />
          <Lines label="What they say (one speech bubble per line)" value={l.lines} max={LIMITS.lines} onChange={v => set(i, x => { x.lines = v; })} />
          <div className={styles.row}>
            <Color label="Shirt" value={l.look.shirt} onChange={v => set(i, x => { x.look.shirt = v; })} />
            <Color label="Hair" value={l.look.hair} onChange={v => set(i, x => { x.look.hair = v; })} />
            <Color label="Skin" value={l.look.skin} onChange={v => set(i, x => { x.look.skin = v; })} />
          </div>
          <label className={styles.field}>Hair style
            <select value={l.look.style ?? 'short'} onChange={e => set(i, x => { x.look.style = e.target.value as Local['look']['style']; if (x.look.style === 'cap' && !x.look.hat) x.look.hat = '#e9c46a'; })}>
              <option value="short">Short</option><option value="long">Long</option><option value="bun">Bun</option><option value="cap">Cap</option>
            </select>
          </label>
          <button type="button" className={styles.danger} onClick={() => { update(d => { d.locals.splice(i, 1); }); setRev(r => r + 1); }}>Remove this local</button>
        </fieldset>
      ))}
      {c.locals.length < LIMITS.locals && (
        <button type="button" className={styles.secondary} onClick={() => update(d => { d.locals.push({ name: 'A new local', role: '', lines: ['Hello!'], look: { shirt: '#2a9d8f', pants: '#3d405b', skin: '#e0ac7e', hair: '#4a2c1d' } }); })}>Add a local</button>
      )}
    </>
  );
}

function MailboxTab({ c, update }: { c: CityConfig; update: U }) {
  return (
    <>
      <h2>Mailbox</h2>
      <Text label="Sign on the mailbox" max={24} value={c.mailbox.kicker} onChange={v => update(d => { d.mailbox.kicker = v; })} />
      <Color label="Colour" value={c.mailbox.color} onChange={v => update(d => { d.mailbox.color = v; })} />
      <Area label="Message above the form" max={300} value={c.mailbox.intro} onChange={v => update(d => { d.mailbox.intro = v; })} />
      <p className={styles.hint}>Notes open in the visitor&apos;s email app, addressed to the email on the City tab.</p>
    </>
  );
}

/* ---------- entries (cards in a drawer) ---------- */
function Entries({ entries, onChange }: { entries: Entry[]; onChange: (e: Entry[]) => void }) {
  const [rev, setRev] = useState(0);
  const set = (i: number, patch: Partial<Entry>) => onChange(entries.map((e, k) => k === i ? clean({ ...e, ...patch }) : e));
  const move = (i: number, d: number) => { const n = [...entries]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); setRev(r => r + 1); };
  return (
    <>
      <h3 className={styles.h3}>Cards</h3>
      {entries.map((e, i) => (
        <fieldset key={`${rev}-${i}`} className={styles.entry}>
          <legend>Card {i + 1}</legend>
          <Text label="Title" max={120} value={e.title ?? ''} onChange={v => set(i, { title: v })} />
          <Text label="Small line under the title" max={160} value={e.meta ?? ''} onChange={v => set(i, { meta: v })} hint="e.g. Company · City · 2022 – 2024" />
          <Area label="Paragraph" max={1200} value={e.text ?? ''} onChange={v => set(i, { text: v })} />
          <Pairs label="Big numbers (one per line: number | what it means)" value={(e.stats ?? []).map(s => [s.value, s.label])} max={LIMITS.stats} onChange={v => set(i, { stats: v.map(([value, label]) => ({ value, label })) })} placeholder={'+44% | lead-form conversion'} />
          <Lines label="Bullet points (one per line)" value={e.bullets ?? []} max={LIMITS.bullets} onChange={v => set(i, { bullets: v })} />
          <Tags label="Tags (comma separated)" value={e.tags ?? []} onChange={v => set(i, { tags: v })} />
          <Pairs label="Buttons (one per line: label | https://link)" value={(e.links ?? []).map(l => [l.label, l.url])} max={LIMITS.links} onChange={v => set(i, { links: v.map(([label, url]) => ({ label, url })) })} placeholder={'LinkedIn | https://www.linkedin.com/in/you'} />
          <div className={styles.row}>
            <button type="button" className={styles.ghost} disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
            <button type="button" className={styles.ghost} disabled={i === entries.length - 1} onClick={() => move(i, 1)}>Move down</button>
            <span className={styles.grow} />
            <button type="button" className={styles.danger} onClick={() => { onChange(entries.filter((_, k) => k !== i)); setRev(r => r + 1); }}>Delete card</button>
          </div>
        </fieldset>
      ))}
      {entries.length < LIMITS.entries && <button type="button" className={styles.secondary} onClick={() => onChange([...entries, { title: 'New card' }])}>Add a card</button>}
    </>
  );
}

/** Drop empty optional fields so the saved config stays tidy. */
function clean(e: Entry): Entry {
  const out: Entry = {};
  if (e.title) out.title = e.title;
  if (e.meta) out.meta = e.meta;
  if (e.text) out.text = e.text;
  if (e.stats?.length) out.stats = e.stats;
  if (e.bullets?.length) out.bullets = e.bullets;
  if (e.tags?.length) out.tags = e.tags;
  if (e.links?.length) out.links = e.links;
  return out;
}

/* ---------- fields ---------- */
function Text({ label, value, onChange, max, hint, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; type?: string }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} maxLength={max} onChange={e => onChange(e.target.value)} />
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}

function Area({ label, value, onChange, max, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} maxLength={max} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <span className={styles.color}><input id={id} type="color" value={value} onChange={e => onChange(e.target.value)} /><code>{value}</code></span>
    </div>
  );
}

/** A textarea holding a list; keeps its own text so the cursor never jumps. */
function useListText<T>(value: T, format: (v: T) => string) {
  const [text, setText] = useState(() => format(value));
  return [text, setText] as const;
}

function Lines({ label, value, onChange, max }: { label: string; value: string[]; onChange: (v: string[]) => void; max: number }) {
  const id = useId();
  const [text, setText] = useListText(value, v => v.join('\n'));
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={Math.min(8, Math.max(2, value.length + 1))} value={text}
        onChange={e => { setText(e.target.value); onChange(e.target.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, max)); }} />
    </div>
  );
}

function Pairs({ label, value, onChange, max, placeholder }: { label: string; value: [string, string][]; onChange: (v: [string, string][]) => void; max: number; placeholder: string }) {
  const id = useId();
  const [text, setText] = useListText(value, v => v.map(([a, b]) => `${a} | ${b}`).join('\n'));
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={Math.min(6, Math.max(2, value.length + 1))} value={text} placeholder={placeholder}
        onChange={e => {
          setText(e.target.value);
          onChange(e.target.value.split('\n').map(l => l.trim()).filter(Boolean).slice(0, max).map(l => {
            const k = l.indexOf('|');
            return (k < 0 ? [l, ''] : [l.slice(0, k).trim(), l.slice(k + 1).trim()]) as [string, string];
          }));
        }} />
    </div>
  );
}

function Tags({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  const [text, setText] = useListText(value, v => v.join(', '));
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} value={text} onChange={e => { setText(e.target.value); onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean).slice(0, LIMITS.tags)); }} />
    </div>
  );
}
