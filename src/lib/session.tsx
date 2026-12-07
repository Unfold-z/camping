import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { myCrews } from './api';
import type { Crew } from './types';

interface Ctx {
  session: Session | null;
  loading: boolean;
  crews: Crew[];
  crew: Crew | null;
  setCrewId: (id: string) => void;
  reloadCrews: () => Promise<void>;
}

const SessionContext = createContext<Ctx | null>(null);
const CREW_KEY = 'camping.crewId';

function readCrewId() {
  try {
    return localStorage.getItem(CREW_KEY);
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [crewId, setCrewIdState] = useState<string | null>(readCrewId());

  const reloadCrews = async () => {
    const list = await myCrews();
    setCrews(list);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    reloadCrews().finally(() => setLoading(false));
  }, [session]);

  const setCrewId = (id: string) => {
    setCrewIdState(id);
    try {
      localStorage.setItem(CREW_KEY, id);
    } catch {
      /* 無痕模式等情況存不了也沒關係 */
    }
  };

  const crew = crews.find((c) => c.id === crewId) ?? crews[0] ?? null;

  return (
    <SessionContext.Provider value={{ session, loading, crews, crew, setCrewId, reloadCrews }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession 必須在 SessionProvider 裡使用');
  return ctx;
}

/** 已登入且有露營團時才會用到的頁面，直接拿 crew */
export function useCrew(): Crew {
  const { crew } = useSession();
  if (!crew) throw new Error('尚未選擇露營團');
  return crew;
}
