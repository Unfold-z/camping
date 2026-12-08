import { Link, useParams } from 'react-router-dom';
import { getTrip, listGear, listMembers, listPhotos, rateTrip, tripGear, tripMembers, visibleRatings } from '../lib/api';
import { useCrew, useSession } from '../lib/session';
import { useAsync } from '../lib/useAsync';
import { Icon } from '../components/Icon';
import { StarPicker } from '../components/StarPicker';

const RETURN_LABEL = { yes: '想再去', maybe: '普通', no: '不會再去' } as const;

export function TripPage() {
  const { id = '' } = useParams();
  const crew = useCrew();
  const { session } = useSession();
  const trip = useAsync(() => getTrip(id), [id]);
  const photos = useAsync(() => listPhotos(id), [id]);
  const ratings = useAsync(() => visibleRatings(id), [id]);
  const gear = useAsync(async () => {
    const [all, overrides, came] = await Promise.all([listGear(crew.id), tripGear(id), tripMembers(id)]);
    const used = new Map(overrides.map((o) => [o.gear_id, o.used]));
    const defaultUsed = crew.gear_mode === 'all_by_default';
    // 只列有來的人的裝備（沒記錄參加者的舊資料＝全團）
    return all
      .filter((g) => came.length === 0 || !g.owner_id || came.includes(g.owner_id))
      .map((g) => ({ ...g, used: used.get(g.id) ?? defaultUsed }));
  }, [id, crew.id, crew.gear_mode]);

  const people = useAsync(async () => {
    const [all, came] = await Promise.all([listMembers(crew.id), tripMembers(id)]);
    return came.length ? all.filter((m) => came.includes(m.user_id)) : all;
  }, [id, crew.id]);

  if (trip.error) return <div className="screen"><div className="error">{trip.error}</div></div>;
  if (!trip.data) return <div className="screen muted">載入中…</div>;

  const t = trip.data;
  const mine = ratings.data?.find((r) => r.user_id === session?.user.id);
  const revealed = ratings.data?.[0]?.revealed ?? false;
  const cover = photos.data?.[0]?.url;

  return (
    <div>
      <div className="hero">
        {cover && <img src={cover} alt="" />}
        <div className="shade" />
        <Link to="/" className="icon-btn" aria-label="返回地圖" style={{ position: 'absolute', top: 16, left: 16 }}><Icon name="back" /></Link>
        {photos.data && photos.data.length > 0 && (
          <span className="chip num" style={{ position: 'absolute', top: 24, right: 16, background: 'var(--ink)', color: '#fff' }}>{photos.data.length} 張</span>
        )}
        <div className="title">
          {t.would_return && <span className="chip" style={{ alignSelf: 'flex-start', background: 'var(--sun)', fontWeight: 700 }}>{RETURN_LABEL[t.would_return]}</span>}
          <h1>{t.campsite.name}</h1>
          <span style={{ fontSize: 13, color: '#D5E6DB' }}>
            {t.campsite.county ?? ''}・{t.start_date.replaceAll('-', '/')}・{t.nights} 晚{t.fee ? `・營位 $${t.fee.toLocaleString()}` : ''}
          </span>
        </div>
      </div>

      <div className="sheet-body">
        <div className="grid3">
          <div className="stat" style={{ background: 'var(--sun-soft)' }}><span className="label" style={{ color: 'var(--sun-ink)' }}>夜間最低</span><span className="value">{t.temp_min != null ? `${Math.round(t.temp_min)}°C` : '–'}</span></div>
          <div className="stat" style={{ background: 'var(--sky-soft)' }}><span className="label" style={{ color: 'var(--sky-ink)' }}>降雨</span><span className="value">{t.precip_mm != null ? `${Math.round(t.precip_mm)} mm` : '–'}</span></div>
          <div className="stat" style={{ background: 'var(--green-soft)' }}><span className="label" style={{ color: 'var(--green)' }}>海拔</span><span className="value">{t.campsite.altitude_m != null ? `${t.campsite.altitude_m}m` : '–'}</span></div>
        </div>

        {people.data && people.data.length > 1 && (
          <div className="chips">{people.data.map((m) => <span key={m.user_id} className="chip">{m.display_name}</span>)}</div>
        )}

        <div className="card">
          <div className="between">
            <strong>盲評</strong>
            <span className="small muted">{revealed ? '已揭曉' : '有來的人都送出後揭曉'}</span>
          </div>
          {!mine && (
            <>
              <span className="small muted">你還沒評分</span>
              <StarPicker value={0} onChange={async (v) => { await rateTrip(id, v); ratings.reload(); }} />
            </>
          )}
          <div className="chips">
            {ratings.data?.map((r) => (
              <span key={r.user_id} className="chip" style={{ background: 'var(--bg)', gap: 6 }}>
                {r.display_name} <strong className="num">{r.score ?? '？'}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="between"><strong>這次用到的裝備</strong><Link to="/gear" className="small" style={{ color: 'var(--green)', fontWeight: 700 }}>{gear.data?.filter((g) => g.used).length ?? 0} / {gear.data?.length ?? 0} 件 ›</Link></div>
          <div className="chips">
            {gear.data?.map((g) => <span key={g.id} className={`chip ${g.used ? 'green' : 'off'}`}>{g.name}</span>)}
          </div>
        </div>

        {t.tags.length > 0 && <div className="chips">{t.tags.map((tag) => <span key={tag} className="chip green">{tag}</span>)}</div>}

        {t.memory && (
          <div className="card"><strong>回憶</strong><p style={{ margin: 0, lineHeight: 1.6 }}>{t.memory}</p></div>
        )}

        {photos.data && photos.data.length > 1 && (
          <div className="grid3">
            {photos.data.slice(1).map((p) => <img key={p.id} src={p.url} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12 }} />)}
          </div>
        )}
      </div>
    </div>
  );
}
