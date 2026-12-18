// Signed-in user + their profile, shared by all screens.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { hydrateStatusColors } from '@/hooks/use-status-colors';
import { auth, onAuthStateChanged } from './firebase';
import { loadProfile, type Profile } from './schedule';

type SessionUser = { uid: string; email: string | null };
type Session = {
  user: SessionUser | null;
  profile: Profile | null;
  loading: boolean;
  reloadProfile: () => Promise<void>;
  setProfile: (profile: Profile | null) => void; // optimistic update after a local save
  daysVersion: number; // bumps when days change outside the current screen (e.g. confirmed from a notification)
  refreshDays: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [daysVersion, setDaysVersion] = useState(0);
  const refreshDays = useCallback(() => setDaysVersion((v) => v + 1), []);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setLoading(true);
        setUser(u ? { uid: u.uid, email: u.email } : null);
        try {
          const loaded = u ? await loadProfile(u.uid) : null;
          hydrateStatusColors(loaded?.statusColors);
          setProfile(loaded);
        } catch (e) {
          console.warn('Profile load failed', e);
          setProfile(null);
        } finally {
          // Always leave the skeleton, even when the network or Firestore fails.
          setLoading(false);
        }
      }),
    [],
  );

  const reloadProfile = useCallback(async () => {
    if (!user) return;
    const loaded = await loadProfile(user.uid);
    hydrateStatusColors(loaded?.statusColors);
    setProfile(loaded);
  }, [user]);

  return <SessionContext.Provider value={{ user, profile, loading, reloadProfile, setProfile, daysVersion, refreshDays }}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside SessionProvider');
  return s;
}
