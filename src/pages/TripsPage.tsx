import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { listTrips } from '../lib/api';
import { useCrew } from '../lib/session';
import { useAsync } from '../lib/useAsync';

export function TripsPage() {
  const crew = useCrew();
  const { data, error, loading } = useAsync(() => listTrips(crew.id), [crew.id]);

  return (
    <div className="screen">
      <h1>露營紀錄</h1>
      {loading && <p className="muted">載入中…</p>}
      {error && <div className="error">{error}</div>}
      {data?.length === 0 && (
        <div className="card">
          <strong>還沒有紀錄</strong>
          <span className="muted small">按下方的 + 記下第一次露營，就能解鎖「首露」徽章。</span>
          <Link to="/add" className="btn primary">新增第一筆</Link>
        </div>
      )}
      {data && data.length > 0 && (
        <div className="list">
          {data.map((t) => (
            <Link key={t.id} to={`/trip/${t.id}`} className="list-row">
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <strong>{t.campsite.name}</strong>
                <span className="small muted">{t.campsite.county ?? ''}・{t.start_date.replaceAll('-', '/')}・{t.nights} 晚</span>
              </div>
              {t.temp_min != null && <span className="num small">{Math.round(t.temp_min)}°C</span>}
              <span className="muted">›</span>
            </Link>
          ))}
        </div>
      )}
      <div className="card">
        <span className="small muted">邀請另一半或朋友加入「{crew.name}」</span>
        <span className="num" style={{ fontSize: 22, letterSpacing: 2 }}>{crew.invite_code}</span>
      </div>
      <PasswordCard />
    </div>
  );
}

/** 設定或修改密碼（用驗證碼登入的人，可以在這裡補設密碼） */
function PasswordCard() {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? error.message : '密碼已更新，下次可以直接用密碼登入');
    if (!error) setPw('');
  };
  return (
    <div className="card">
      <label className="field">設定／修改密碼
        <input type="password" minLength={6} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="至少 6 個字" />
      </label>
      <button className="btn ghost" style={{ border: '2px solid var(--line)' }} disabled={pw.length < 6} onClick={save}>儲存密碼</button>
      {msg && <span className="small muted">{msg}</span>}
      <button className="chip" style={{ alignSelf: 'flex-start', background: 'transparent', color: 'var(--muted)' }} onClick={() => supabase.auth.signOut()}>登出</button>
    </div>
  );
}
