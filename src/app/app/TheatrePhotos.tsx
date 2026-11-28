'use client';

import { useRef, useState } from 'react';
import { LIMITS } from '@/engine/schema';
import type { MediaItem } from '@/engine/types';
import { PhotoError, uploadPhoto } from '@/lib/media';
import styles from './app.module.css';

interface Props {
  uid: string | null;
  media: MediaItem[];
  onChange: (media: MediaItem[]) => void;
}

/** Theatre photos: upload, caption, reorder, remove. Changes are saved with the rest of the city. */
export default function TheatrePhotos({ uid, media, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const room = LIMITS.media - media.length;

  async function add(files: FileList | null) {
    if (!files?.length || !uid) return;
    const list = [...files].slice(0, room);
    const errs: string[] = [];
    if (files.length > room) errs.push(`Only ${room} more photo${room === 1 ? '' : 's'} fit (the Theatre holds ${LIMITS.media}).`);
    const added: MediaItem[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        added.push({ type: 'photo', src: await uploadPhoto(uid, list[i]) });
        onChange([...media, ...added]);
      } catch (e) {
        errs.push(e instanceof PhotoError ? e.message : `Couldn't upload ${list[i].name}.`);
      }
    }
    setBusy(null); setProblems(errs);
    if (input.current) input.current.value = '';
  }

  const set = (i: number, patch: Partial<MediaItem>) => onChange(media.map((m, k) => (k === i ? { ...m, ...patch } : m)));
  const move = (i: number, d: number) => { const n = [...media]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };

  return (
    <div className={styles.photos}>
      <h3 className={styles.h3}>Photos</h3>
      <p className={styles.hint}>
        They play as a slideshow on the Theatre screen and appear in the Theatre drawer. Photos are resized and their location data is removed before upload.
        Removed photos are deleted once you save and they are no longer on your live city.
      </p>
      {!uid && <p className={styles.hint}>Sign in to upload photos.</p>}
      {uid && (
        <div className={styles.row}>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={e => add(e.target.files)} />
          <button type="button" className={styles.secondary} disabled={!!busy || room <= 0} onClick={() => input.current?.click()}>
            {busy ?? (room > 0 ? 'Add photos' : 'Theatre is full')}
          </button>
          <span className={styles.hint}>{media.length} of {LIMITS.media}</span>
        </div>
      )}
      {problems.length > 0 && <div className={styles.errBoxInline} role="alert">{problems.map((p, i) => <p key={i}>{p}</p>)}</div>}
      {media.length === 0
        ? <p className={styles.hint}>No photos yet. Until you add some, the Theatre shows &ldquo;Coming soon&rdquo; cards.</p>
        : (
          <ul className={styles.photoGrid}>
            {media.map((m, i) => (
              <li key={m.src} className={styles.photo}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.poster || m.src} alt={m.caption || `Photo ${i + 1}`} loading="lazy" />
                <input aria-label={`Caption for photo ${i + 1}`} placeholder="Caption (optional)" maxLength={140} value={m.caption ?? ''}
                  onChange={e => set(i, { caption: e.target.value || undefined })} />
                <div className={styles.photoBar}>
                  <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}>←</button>
                  <button type="button" aria-label="Move later" disabled={i === media.length - 1} onClick={() => move(i, 1)}>→</button>
                  <span className={styles.grow} />
                  <button type="button" className={styles.photoRemove} onClick={() => onChange(media.filter((_, k) => k !== i))}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
