import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { AuthContext } from './auth';
import { cacheClear, cacheGet, cacheSet, isNetworkError, storedSession } from './offline';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = belum diketahui
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');

  const loadProfile = useCallback(async (s) => {
    if (!s?.user) { setProfile(null); return; }
    const offline = !navigator.onLine && cacheGet(`profile:${s.user.id}`)?.value;
    if (offline) { setProfileError(''); setProfile(offline); return; }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    // Tanpa sinyal: pakai profil terakhir yang tersimpan di perangkat ini, supaya driver tetap bisa bekerja.
    if (error && isNetworkError(error)) {
      const cached = cacheGet(`profile:${s.user.id}`)?.value;
      if (cached) { setProfileError(''); setProfile(cached); return; }
    }
    if (data) cacheSet(`profile:${data.id}`, data);
    setProfileError(error ? error.message : '');
    setProfile(data);
  }, []);

  // Token kedaluwarsa dan belum bisa diperbarui karena luring: pakai sesi tersimpan. Supabase
  // memperbaruinya sendiri begitu online; data tetap dijaga RLS di server.
  // Saat perangkat jelas luring, jangan tunggu Supabase mencoba memperbarui token (bisa ±30 detik).
  const resolveSession = useCallback(async () => {
    if (!navigator.onLine) { const s = storedSession(); if (s) return s; }
    const { data, error } = await supabase.auth.getSession();
    if (!data.session && error && isNetworkError(error)) return storedSession();
    return data.session;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    resolveSession().then((s) => {
      if (!alive) return;
      setSession(s);
      loadProfile(s);
    });
    const back = () => resolveSession().then((s) => { if (alive && s) { setSession(s); loadProfile(s); } });
    window.addEventListener('online', back);
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // Jangan memanggil Supabase langsung di dalam callback (bisa macet); tunda sebentar.
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'SIGNED_OUT') setTimeout(() => loadProfile(s), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); window.removeEventListener('online', back); };
  }, [loadProfile, resolveSession]);

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    loading: session === undefined || (session && !profile && !profileError),
    refreshProfile: () => loadProfile(session),
    signOut: async () => {
      cacheClear();
      const { error } = await supabase.auth.signOut();
      if (error) await supabase.auth.signOut({ scope: 'local' });
      setProfile(null);
    },
  }), [session, profile, profileError, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
