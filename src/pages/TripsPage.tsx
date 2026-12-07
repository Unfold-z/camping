import { Link } from 'react-router-dom';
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
    </div>
  );
}
