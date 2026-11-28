'use client';

import { useEffect, useRef, useState } from 'react';
import type { CityConfig, Entry, SectionId } from '@/engine/types';
import styles from './app.module.css';

interface Fill {
  owner: { name: string; title: string; email: string };
  about: { intro: string; entries: Entry[] };
  sections: Partial<Record<SectionId, Entry[]>>;
}

type Part = 'owner' | 'about' | SectionId;

interface Props {
  config: CityConfig;
  onApply: (fn: (c: CityConfig) => void, summary: string) => void;
}

/**
 * "Fill up using my résumé": upload a PDF, review what was found, choose what to apply.
 * Applying only changes the editor; nothing is saved until the user presses Save.
 */
export default function ResumeImport({ config, onApply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'pick' | 'reading' | 'review'>('pick');
  const [error, setError] = useState('');
  const [fill, setFill] = useState<Fill | null>(null);
  const [chosen, setChosen] = useState<Set<Part>>(new Set());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (step !== 'reading') return;
    const t0 = Date.now(), t = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(t);
  }, [step]);

  const open = () => { setStep('pick'); setError(''); setFill(null); dialog.current?.showModal(); };
  const close = () => { if (step !== 'reading') dialog.current?.close(); };

  async function read(file: File) {
    setError('');
    if (file.type && file.type !== 'application/pdf') { setError('Choose a PDF file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('That PDF is over 5 MB. Export a smaller version and try again.'); return; }
    setStep('reading'); setElapsed(0);
    try {
      const body = new FormData(); body.append('file', file);
      const res = await fetch('/app/resume', { method: 'POST', body });
      const json = await res.json().catch(() => ({ error: 'Reading your résumé failed. Try again in a moment.' }));
      if (!res.ok || !json.fill) throw new Error(json.error || 'Reading your résumé failed. Try again in a moment.');
      const f = json.fill as Fill;
      setFill(f);
      setChosen(new Set(parts(f).filter(p => p.count > 0).map(p => p.id)));
      setStep('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reading your résumé failed.');
      setStep('pick');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function parts(f: Fill) {
    const name = (id: SectionId) => config.sections.find(s => s.id === id)?.name ?? id;
    const sec = (id: SectionId) => ({ id: id as Part, label: name(id), count: f.sections[id]?.length ?? 0, items: (f.sections[id] ?? []).map(e => e.title || '').filter(Boolean) });
    return [
      { id: 'owner' as Part, label: 'Your name, title and email', count: f.owner.name ? 1 : 0, items: [f.owner.name, f.owner.title, f.owner.email].filter(Boolean) },
      { id: 'about' as Part, label: 'About you (summary and contact card)', count: f.about.intro || f.about.entries.length ? 1 : 0, items: f.about.intro ? [f.about.intro] : [] },
      sec('career'), sec('projects'), sec('education'), sec('skills'), sec('certs'),
    ];
  }

  function apply() {
    if (!fill) return;
    const picked = [...chosen];
    onApply(c => {
      if (chosen.has('owner') && fill.owner.name) {
        c.owner.name = fill.owner.name;
        c.owner.firstName = fill.owner.name.split(/\s+/)[0].slice(0, 30);
        if (fill.owner.title) c.owner.title = fill.owner.title;
        if (fill.owner.email) c.owner.email = fill.owner.email;
      }
      if (chosen.has('about')) {
        if (fill.about.intro) c.about.intro = fill.about.intro;
        if (fill.about.entries.length) c.about.entries = fill.about.entries;
      }
      for (const s of c.sections) {
        const entries = fill.sections[s.id];
        if (chosen.has(s.id) && entries?.length) s.entries = entries;
      }
    }, `Filled ${picked.length} part${picked.length === 1 ? '' : 's'} from your résumé. Check each tab, then Save.`);
    dialog.current?.close();
  }

  const toggle = (id: Part) => setChosen(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <>
      <button type="button" className={styles.secondary} onClick={open}>Fill from résumé</button>
      <dialog ref={dialog} className={styles.dialog} onCancel={e => { if (step === 'reading') e.preventDefault(); }} aria-labelledby="resume-title">
        <div className={styles.dialogHead}>
          <h2 id="resume-title">Fill up using my résumé</h2>
          <button type="button" className={styles.ghost} onClick={close} disabled={step === 'reading'} aria-label="Close">×</button>
        </div>

        {step === 'pick' && (
          <div className={styles.dialogBody}>
            <p>Upload your résumé as a PDF. We&apos;ll read it and suggest content for your buildings. You choose what to use, and nothing is saved until you press Save.</p>
            <p className={styles.hint}>Your PDF is sent to Anthropic&apos;s Claude API to be read, and is not stored by Ashville. PDF only, up to 5 MB. You can do this 5 times a day.</p>
            <input ref={fileInput} type="file" accept="application/pdf,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) read(f); }} />
            {error && <p className={styles.err} role="alert">{error}</p>}
            <div className={styles.row}>
              <button type="button" className={styles.primary} onClick={() => fileInput.current?.click()}>Choose PDF</button>
            </div>
          </div>
        )}

        {step === 'reading' && (
          <div className={styles.dialogBody} role="status">
            <p><b>Reading your résumé…</b></p>
            <p className={styles.hint}>This usually takes under a minute. {elapsed > 0 && `${elapsed}s`}</p>
            <div className={styles.progress}><span /></div>
          </div>
        )}

        {step === 'review' && fill && (
          <div className={styles.dialogBody}>
            <p>Here&apos;s what we found. Ticked parts replace what&apos;s in the editor now.</p>
            <ul className={styles.reviewList}>
              {parts(fill).map(p => (
                <li key={p.id} className={p.count ? '' : styles.reviewEmpty}>
                  <label>
                    <input type="checkbox" checked={chosen.has(p.id)} disabled={!p.count} onChange={() => toggle(p.id)} />
                    <span>
                      <b>{p.label}</b>
                      {p.id !== 'owner' && p.id !== 'about' && <em> · {p.count ? `${p.count} card${p.count === 1 ? '' : 's'}` : 'nothing found'}</em>}
                      {p.items.length > 0 && <small>{p.items.slice(0, 4).join(' · ')}{p.items.length > 4 ? ` · +${p.items.length - 4} more` : ''}</small>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className={styles.hint}>The Theatre, Locals and Mailbox aren&apos;t on a résumé, so they stay as they are.</p>
            <div className={styles.row}>
              <button type="button" className={styles.primary} onClick={apply} disabled={chosen.size === 0}>Apply {chosen.size} part{chosen.size === 1 ? '' : 's'}</button>
              <button type="button" className={styles.ghost} onClick={() => setStep('pick')}>Use a different PDF</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
