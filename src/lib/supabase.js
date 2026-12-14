import { createClient } from '@supabase/supabase-js';

const DEFAULT_URL = 'https://hkdarmdposznfhawjexr.supabase.co';
const DEFAULT_KEY = 'sb_publishable_d3kZi-OQyaD1exMSt8ngOw_Hfj9ZLTD';

const ENV_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const ENV_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

let cachedClient = null;
let cachedSignature = '';

export function getSupabaseConfig() {
  const savedUrl = (localStorage.getItem('salgueiral_supa_url') || '').trim();
  const savedKey = (localStorage.getItem('salgueiral_supa_key') || '').trim();

  const url = ENV_URL.startsWith('http') ? ENV_URL : (savedUrl.startsWith('http') ? savedUrl : DEFAULT_URL);
  const key = (ENV_KEY.length > 25 && !ENV_KEY.startsWith('COLE_'))
    ? ENV_KEY
    : (savedKey.length > 25 ? savedKey : DEFAULT_KEY);

  return {
    url,
    key,
    fromEnv: ENV_URL.startsWith('http') && ENV_KEY.length > 25,
    ok: url.startsWith('http') && key.length > 25,
  };
}

export function getSupabaseClient() {
  const cfg = getSupabaseConfig();
  if (!cfg.ok) return null;
  const sig = `${cfg.url}|${cfg.key}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = createClient(cfg.url, cfg.key);
    cachedSignature = sig;
  }
  return cachedClient;
}

export function resetSupabaseClientCache() {
  cachedClient = null;
  cachedSignature = '';
}
