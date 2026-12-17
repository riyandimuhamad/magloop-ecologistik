import { useCallback, useEffect, useState } from 'react';
import { pesanGalat } from './supabase';

/**
 * Muat data sekali (dan saat deps berubah). fn mengembalikan { data, error } seperti hasil Supabase.
 * reload() memuat ulang tanpa mengosongkan data lama, jadi layar tidak berkedip.
 */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(fn)
      .then((r) => alive && setState({ data: r?.data ?? null, error: r?.error ? pesanGalat(r.error) : '', loading: false }))
      .catch((e) => alive && setState((s) => ({ ...s, error: pesanGalat(e), loading: false })));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}
