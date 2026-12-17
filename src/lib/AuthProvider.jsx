import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { AuthContext } from './auth';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = belum diketahui
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');

  const loadProfile = useCallback(async (s) => {
    if (!s?.user) { setProfile(null); return; }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    setProfileError(error ? error.message : '');
    setProfile(data);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      loadProfile(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // Jangan memanggil Supabase langsung di dalam callback (bisa macet); tunda sebentar.
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'SIGNED_OUT') setTimeout(() => loadProfile(s), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    loading: session === undefined || (session && !profile && !profileError),
    refreshProfile: () => loadProfile(session),
    signOut: async () => { await supabase.auth.signOut(); setProfile(null); },
  }), [session, profile, profileError, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
