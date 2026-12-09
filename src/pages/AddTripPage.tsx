import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createCampsite, createTrip, getCampsite, listGear, listMembers, nearbyCampsites, rateTrip, saveTripGear, saveTripMembers,
  searchCampsites, uploadPhoto,
  type CampsiteHit,
} from '../lib/api';
import { useCrew, useSession } from '../lib/session';
import { reverseAdminArea } from '../lib/counties';
import { readPhotoMeta, summarizePhotos, toLocalDate, type PhotoMeta } from '../domain/photoMeta';
import { fetchElevation, fetchTripWeather, type TripWeather } from '../domain/weather';
import { formatDistance, type LatLng } from '../domain/geo';
import type { AdminArea } from '../domain/county';
import type { Campsite, CrewMember, Gear, WouldReturn } from '../lib/types';
import { Icon } from '../components/Icon';
import { StarPicker } from '../components/StarPicker';

const TAGS = ['廁所乾淨', '營位平坦', '有雨棚', '寵物友善', '景觀好', '安靜'];

function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toLocalDate(d);
}

export function AddTripPage() {
  const crew = useCrew();
  const { session } = useSession();
  const me = session?.user.id ?? '';
  const navigate = useNavigate();
  const today = toLocalDate(new Date());

  // 位置只用來「列出附近營地」和「建立新營地」；紀錄本身用營地的固定座標
  const [source, setSource] = useState<'here' | 'photos' | null>(null);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 1));

  // 營地選擇
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CampsiteHit[]>([]);
  const [selected, setSelected] = useState<Campsite | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newArea, setNewArea] = useState<AdminArea>({ county: null, town: null });
  const [newAltitude, setNewAltitude] = useState<number | null>(null);

  const [weather, setWeather] = useState<TripWeather | null>(null);
  const [score, setScore] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [wouldReturn, setWouldReturn] = useState<WouldReturn | null>(null);
  const [memory, setMemory] = useState('');
  const [gear, setGear] = useState<(Gear & { used: boolean })[]>([]);
  const [members, setMembers] = useState<CrewMember[]>([]);
  const [attendees, setAttendees] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listGear(crew.id).then((g) => setGear(g.map((x) => ({ ...x, used: crew.gear_mode === 'all_by_default' }))));
    // 預設全團都有來，朋友沒來就點掉
    listMembers(crew.id).then((m) => {
      setMembers(m);
      setAttendees(m.map((x) => x.user_id));
    });
  }, [crew.id, crew.gear_mode]);

  // 只顯示有來的人的裝備
  const tripGearList = gear.filter((g) => !g.owner_id || attendees.includes(g.owner_id));
  const ownerName = (id: string | null) => members.find((m) => m.user_id === id)?.display_name;

  // 搜尋：有輸入就用名稱找，沒輸入就列附近的
  useEffect(() => {
    const q = query.trim();
    const timer = setTimeout(() => {
      if (q) searchCampsites(q, position ?? undefined).then(setHits).catch(() => setHits([]));
      else if (position) nearbyCampsites(position.lat, position.lng).then(setHits).catch(() => setHits([]));
      else setHits([]);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, position]);

  // 要建立新營地時：用 OSM 查縣市鄉鎮、查海拔（只查一次）
  useEffect(() => {
    if (!creating || !position) return;
    reverseAdminArea(position).then(setNewArea);
    fetchElevation(position.lat, position.lng).then(setNewAltitude);
  }, [creating, position]);

  // 天氣用營地的固定座標
  const weatherAt: LatLng | null = selected ?? (creating ? position : null);
  useEffect(() => {
    if (!weatherAt || !startDate || !endDate) return;
    fetchTripWeather(weatherAt.lat, weatherAt.lng, startDate, endDate).then(setWeather);
  }, [weatherAt?.lat, weatherAt?.lng, startDate, endDate]);

  const useHere = () => {
    setSource('here');
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => setPosition({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setError('拿不到定位，可以直接用名稱搜尋營地'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const pickPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setSource('photos');
    setError(null);
    const metas = await Promise.all([...files].map(readPhotoMeta));
    setPhotos(metas);
    const s = summarizePhotos(metas);
    if (s.position) setPosition(s.position);
    else setError(
      `這 ${s.total} 張照片讀不到位置。iPhone 選照片時，先點畫面上的「選項」，把「位置」打開再按完成；` +
      '或改按「我在這裡」、直接搜尋營地名稱。日期已經帶入。',
    );
    if (s.startDate) setStartDate(s.startDate);
    if (s.endDate) setEndDate(s.endDate === s.startDate ? addDays(s.startDate, 1) : s.endDate);
  };

  const choose = async (hit: CampsiteHit) => {
    setCreating(false);
    setSelected(await getCampsite(hit.id));
  };

  const save = async () => {
    if (!selected && !(creating && position && newName.trim())) return setError('請選擇營地，或新增一個');
    setError(null);
    try {
      setStatus('儲存營地…');
      const campsite = selected ?? (await createCampsite({
        name: newName.trim(), lat: position!.lat, lng: position!.lng,
        county: newArea.county, town: newArea.town, altitude_m: newAltitude, google_url: null,
      }));

      setStatus('儲存紀錄…');
      const trip = await createTrip({
        crew_id: crew.id, campsite_id: campsite.id, start_date: startDate, end_date: endDate, fee: null,
        would_return: wouldReturn, tags, memory: memory.trim() || null,
        temp_min: weather?.temp_min ?? null, temp_max: weather?.temp_max ?? null,
        precip_mm: weather?.precip_mm ?? null, rain_on_leave: weather?.rain_on_leave ?? null,
      });
      await saveTripMembers(trip.id, attendees);
      if (score) await rateTrip(trip.id, score);

      const defaultUsed = crew.gear_mode === 'all_by_default';
      await saveTripGear(trip.id, tripGearList.filter((g) => g.used !== defaultUsed).map((g) => ({ gear_id: g.id, used: g.used })));

      for (let i = 0; i < photos.length; i++) {
        setStatus(`上傳照片 ${i + 1}/${photos.length}…`);
        const m = photos[i];
        await uploadPhoto(crew.id, trip.id, m.file, { takenAt: m.takenAt, lat: m.position?.lat, lng: m.position?.lng });
      }
      navigate(`/trip/${trip.id}`);
    } catch (e) {
      setError((e as Error).message);
      setStatus(null);
    }
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const canSave = Boolean(selected || (creating && position && newName.trim()));

  return (
    <div className="screen">
      <div className="between">
        <h1>新增紀錄</h1>
        <Link to="/" className="icon-btn" aria-label="關閉"><Icon name="close" size={18} stroke={2.4} /></Link>
      </div>

      <div className="grid2">
        <button className={`option ${source === 'here' ? 'on' : ''}`} onClick={useHere}>
          <Icon name="pin" color={source === 'here' ? '#FFB224' : 'currentColor'} />
          <strong>我在這裡</strong>
          <span className="small" style={{ opacity: 0.8 }}>列出附近的營地</span>
        </button>
        <label className={`option ${source === 'photos' ? 'on' : ''}`} style={{ cursor: 'pointer' }}>
          <Icon name="photo" />
          <strong>從相簿選照片</strong>
          <span className="small" style={{ opacity: 0.8 }}>帶入日期與位置</span>
          <input type="file" accept="image/*" multiple hidden onChange={(e) => pickPhotos(e.target.files)} />
        </label>
      </div>

      {/* 營地：使用者自己選或新增 */}
      <div className="card">
        <strong>哪個營地？</strong>
        {selected ? (
          <div className="between">
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <strong style={{ fontSize: 18 }}>{selected.name}</strong>
              <span className="small muted">{[selected.county, selected.town].filter(Boolean).join(' ')}{selected.altitude_m != null ? `・${selected.altitude_m}m` : ''}</span>
            </div>
            <button className="chip" style={{ background: 'var(--bg)' }} onClick={() => setSelected(null)}>換一個</button>
          </div>
        ) : creating ? (
          <>
            <label className="field">營地名稱
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="照營地官方名稱填，例如：漠爾露營區" autoFocus />
            </label>
            {position ? (
              <span className="small muted">
                位置固定在{source === 'photos' ? '照片拍攝' : '目前'}的地點・{newArea.county ?? '查詢縣市中…'} {newArea.town ?? ''}{newAltitude != null ? `・${newAltitude}m` : ''}
              </span>
            ) : (
              <div className="notice">新增營地需要位置，請先按「我在這裡」或選有定位的照片</div>
            )}
            <button className="chip" style={{ alignSelf: 'flex-start', background: 'var(--bg)' }} onClick={() => setCreating(false)}>返回搜尋</button>
          </>
        ) : (
          <>
            <label className="field">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋營地名稱" aria-label="搜尋營地名稱" />
            </label>
            {hits.length > 0 && (
              <div className="list" style={{ padding: 0, background: 'transparent' }}>
                {hits.map((h) => (
                  <button key={h.id} className="list-row" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', padding: 0 }} onClick={() => choose(h)}>
                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                      <strong>{h.name}</strong>
                      <span className="small muted">{[h.county, h.town].filter(Boolean).join(' ')}</span>
                    </div>
                    {h.distance_m != null && <span className="small muted num">{formatDistance(h.distance_m)}</span>}
                  </button>
                ))}
              </div>
            )}
            {hits.length === 0 && (
              <span className="small muted">{position || query ? '沒有找到符合的營地' : '按「我在這裡」列出附近營地，或直接搜尋名稱'}</span>
            )}
            <button className="btn ghost" style={{ border: '2px dashed var(--line)', height: 46 }} onClick={() => { setCreating(true); setNewName(query); }}>
              <Icon name="plus" size={18} /> 找不到，新增營地
            </button>
          </>
        )}
        {weather?.temp_min != null && (
          <span className="small muted">當時天氣：最低 {Math.round(weather.temp_min)}°C・雨量 {Math.round(weather.precip_mm ?? 0)}mm</span>
        )}
      </div>

      <div className="grid2">
        <label className="field">第一天<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label className="field">最後一天<input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      </div>

      {members.length > 1 && (
        <div className="field">這次誰有來
          <div className="chips">
            {members.map((m) => (
              <button key={m.user_id} type="button" className={`chip ${attendees.includes(m.user_id) ? 'on' : ''}`}
                disabled={m.user_id === me}
                onClick={() => setAttendees(toggle(attendees, m.user_id))}>{m.display_name}{m.user_id === me ? '（我）' : ''}</button>
            ))}
          </div>
        </div>
      )}

      <div className="field">我的評分・有來的人都送出前其他人看不到
        <StarPicker value={score} onChange={setScore} />
      </div>

      <div className="field">這個營地
        <div className="chips">
          {TAGS.map((t) => <button key={t} type="button" className={`chip ${tags.includes(t) ? 'on' : ''}`} onClick={() => setTags(toggle(tags, t))}>{t}</button>)}
        </div>
      </div>

      <div className="field">會再來嗎
        <div className="segment" style={{ alignSelf: 'flex-start' }}>
          {(['yes', 'maybe', 'no'] as const).map((v) => (
            <button key={v} type="button" className={wouldReturn === v ? 'on' : ''} onClick={() => setWouldReturn(v)}>{{ yes: '想再去', maybe: '普通', no: '不會再去' }[v]}</button>
          ))}
        </div>
      </div>

      {tripGearList.length > 0 && (
        <div className="field">
          {crew.gear_mode === 'all_by_default' ? '用到的裝備（預設全帶，點掉沒用到的）' : '這次用到的裝備'}
          <div className="chips">
            {tripGearList.map((g) => (
              <button key={g.id} type="button" className={`chip ${g.used ? 'green' : 'off'}`}
                onClick={() => setGear(gear.map((x) => (x.id === g.id ? { ...x, used: !x.used } : x)))}>
                {g.name}{members.length > 1 && g.owner_id !== me && ownerName(g.owner_id) ? `・${ownerName(g.owner_id)}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="field">一句話記下這次
        <textarea value={memory} onChange={(e) => setMemory(e.target.value)} placeholder="例如：半夜冷到把暖爐開到最大" />
      </label>

      {error && <div className="error">{error}</div>}
      <button className="btn primary" disabled={!canSave || status !== null} onClick={save}>{status ?? '存起來'}</button>
    </div>
  );
}
