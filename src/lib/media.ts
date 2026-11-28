'use client';
/**
 * Theatre photo uploads, in the browser.
 * Each photo is decoded, scaled to at most 2400 px and re-encoded as JPEG before upload.
 * That keeps files small and strips EXIF metadata, including the GPS location phones embed.
 */
import { createClient } from '@/lib/supabase/client';

export const MEDIA_BUCKET = 'city-media';
const MAX_SIDE = 2400;
const MAX_INPUT_BYTES = 40 * 1024 * 1024;

export class PhotoError extends Error {}

export async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError(`${file.name} is over 40 MB.`);
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoError(`${file.name} isn't a photo this browser can read. Use JPEG, PNG or WebP.`);
  }
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) throw new PhotoError('Your browser could not process this photo.');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); // flatten transparent PNGs
  g.drawImage(bmp, 0, 0, w, h); bmp.close();
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new PhotoError('Your browser could not process this photo.');
  return blob;
}

/** Uploads into the signed-in user's own folder (Storage policies enforce this) and returns the public URL. */
export async function uploadPhoto(uid: string, file: File): Promise<string> {
  const blob = await preparePhoto(file);
  const supabase = createClient();
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  if (error) throw new PhotoError(error.message.includes('exceeded') ? `${file.name} is too large after resizing.` : `Couldn't upload ${file.name}. Try again.`);
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}
