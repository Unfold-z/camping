import { listTrips } from '../lib/api';
import { useCrew } from '../lib/session';
import { useAsync } from '../lib/useAsync';
import { computeBadges } from '../domain/badges';
import { Icon } from '../components/Icon';

export function BadgesPage() {
  const crew = useCrew();
  const { data } = useAsync(() => listTrips(crew.id), [crew.id]);
  const badges = computeBadges(
    (data ?? []).map((t) => ({
      campsite_id: t.campsite_id, county: t.campsite.county, start_date: t.start_date,
      temp_min: t.temp_min, rain_on_leave: t.rain_on_leave, altitude_m: t.campsite.altitude_m,
    })),
  );
  const unlocked = badges.filter((b) => b.unlocked).length;

  return (
    <div className="screen">
      <div className="card dark" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1>徽章</h1>
          <span className="small" style={{ color: 'var(--nav-muted)' }}>記錄就會自動解鎖</span>
        </div>
        <span className="num" style={{ fontSize: 40, color: 'var(--sun)' }}>{unlocked}<span style={{ fontSize: 18, color: 'var(--nav-muted)' }}>/{badges.length}</span></span>
      </div>

      <div className="grid2">
        {badges.map((b) => (
          <div key={b.id} className={`badge ${b.unlocked ? '' : 'locked'}`}>
            <div className="medal" style={{ background: b.unlocked ? b.color : '#DCE2DC' }}>
              <Icon name={b.icon} size={24} color={b.unlocked ? (b.color === '#FFB224' ? '#10261C' : '#FFFFFF') : '#5B6B62'} stroke={2.2} />
            </div>
            <strong style={{ fontWeight: 900, color: b.unlocked ? 'var(--ink)' : '#3E4D45' }}>{b.name}</strong>
            <span className="small muted">{b.description}{!b.unlocked && b.target > 1 ? `・${b.progress}/${b.target}` : ''}</span>
            {!b.unlocked && b.target > 1 && (
              <div className="bar"><div style={{ width: `${(b.progress / b.target) * 100}%` }} /></div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
