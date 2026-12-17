import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, mergeCoin, mergeContent, SettingsContext } from './settings';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const CACHE = 'magloop:pengaturan';

function fromRaw(raw, source) {
  return {
    coin: mergeCoin(raw?.coin),
    content: mergeContent(raw?.content),
    products: Array.isArray(raw?.products) ? raw.products : [],
    source,
  };
}

function cached() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE));
    return raw ? fromRaw(raw, 'tembolok') : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

// Halaman depan tidak memuat pustaka Supabase: cukup satu panggilan fetch ke fungsi public_settings.
export default function SettingsProvider({ children }) {
  const [state, setState] = useState(cached);

  const reload = useCallback(async () => {
    if (!URL || !KEY) return;
    try {
      const res = await fetch(`${URL}/rest/v1/rpc/public_settings`, {
        method: 'POST',
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) return;
      const raw = await res.json();
      localStorage.setItem(CACHE, JSON.stringify(raw));
      setState(fromRaw(raw, 'server'));
    } catch {
      /* tetap pakai tembolok/bawaan */
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan server saat dibuka
    reload();
  }, [reload]);

  const value = useMemo(() => ({ ...state, reload }), [state, reload]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
