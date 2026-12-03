import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configurado = Boolean(url && key);
export const supabase = configurado ? createClient(url, key) : null;

// URL temporária para ver uma foto guardada (fotos são privadas)
const cache = new Map();
export async function urlArquivo(bucket, path) {
  if (!path || !supabase) return null;
  const k = bucket + '/' + path;
  const hit = cache.get(k);
  if (hit && hit.ate > Date.now()) return hit.url;
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  if (data?.signedUrl) cache.set(k, { url: data.signedUrl, ate: Date.now() + 3000 * 1000 });
  return data?.signedUrl || null;
}

export async function enviarArquivo(bucket, file, pasta = '') {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${pasta}${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export function idade(nasc) {
  if (!nasc) return null;
  const d = new Date(nasc + 'T12:00:00'), h = new Date();
  let a = h.getFullYear() - d.getFullYear();
  if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) a--;
  return a;
}
