import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createCampsite, createTrip, findCampsiteByGoogleUrl, getCampsite, listGear, listMembers, nearbyCampsites, rateTrip,
  saveTripGear, saveTripMembers, searchCampsites, type CampsiteHit,
} from '../lib/api';
import { useCrew, useSession } from '../lib/session';
import { reverseAdminArea } from '../lib/counties';
import { hasGoogle, searchPlaces, type PlaceResult } from '../lib/places';
import { addDays, toLocalDate } from '../domain/dates';
import { fetchElevation, fetchTripWeather, type TripWeather } from '../domain/weather';
import { formatDistance, type LatLng } from '../domain/geo';
import type { AdminArea } from '../domain/county';
import type { Campsite, CrewMember, Gear, WouldReturn } from '../lib/types';
import { Icon } from '../components/Icon';
import { StarPicker } from '../components/StarPicker';
import { LocationPicker } from '../components/LocationPicker';

const TAGS = ['廁所乾淨', '營位平坦', '有雨棚', '寵物友善', '景觀好', '安靜'];

export function AddTripPage() {
  const crew = useCrew();
  const { session } = useSession();
  const me = session?.user.id ?? '';
  const navigate = useNavigate();
  const today = toLocalDate(new Date());

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 1));

  // ---- 營地 ----
  const [here, setHere] = useState<LatLng | null>(null); // 我目前的位置，只用來列附近營地
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CampsiteHit[]>([]); // 已經記錄過的營地
  const [places, setPlaces] = useState<PlaceResult[] | null>(null); // Google / OSM 搜尋結果
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Campsite | null>(null);
  // 新增營地
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPos, setNewPos] = useState<LatLng | null>(null);
  const [newGoogleUrl, setNewGoogleUrl] = useState<string | null>(null);
  const [newArea, setNewArea] = useState<AdminArea>({ county: null, town: null });
  const [newAltitude, setNewAltitude] = useState<number | null>(null);

  // ---- 其他欄位 ----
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
    listMembers(crew.id).then((m) => {
      setMembers(m);
      setAttendees(m.map((x) => x.user_id));
    });
  }, [crew.id, crew.gear_mode]);

  // 已記錄的營地：有輸入用名稱找，沒輸入就列我附近的
  useEffect(() => {
    const q = query.trim();
    setPlaces(null);
    const timer = setTimeout(() => {
      if (q) searchCampsites(q, here ?? undefined).then(setHits).catch(() => setHits([]));
      else if (here) nearbyCampsites(here.lat, here.lng, 10000).then(setHits).catch(() => setHits([]));
      else setHits([]);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, here]);

  // 新營地位置確定後：查縣市鄉鎮與海拔
  useEffect(() => {
    if (!creating || !newPos) return;
    const t = setTimeout(() => {
      reverseAdminArea(newPos).then(setNewArea);
      fetchElevation(newPos.lat, newPos.lng).then(setNewAltitude);
    }, 600); // 拖曳圖釘時不要一直查
    return () => clearTimeout(t);
  }, [creating, newPos?.lat, newPos?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // 天氣：用營地的座標
  const weatherAt: LatLng | null = selected ?? (creating ? newPos : null);
  useEffect(() => {
    if (!weatherAt || !startDate || !endDate) return;
    fetchTripWeather(weatherAt.lat, weatherAt.lng, startDate, endDate).then(setWeather);
  }, [weatherAt?.lat, weatherAt?.lng, startDate, endDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const locateMe = () =>
    new Promise<LatLng>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => reject(new Error('拿不到定位，請確認 Safari 有允許位置權限')),
        { enableHighAccuracy: true, timeout: 15000 },
      ),
    );

  const nearMe = async () => {
    setError(null);
    try {
      setHere(await locateMe());
      setQuery('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const searchMap = async () => {
    setSearching(true);
    setError(null);
    try {
      setPlaces(await searchPlaces(query.trim(), here ?? undefined));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const chooseExisting = async (id: string) => {
    setCreating(false);
    setSelected(await getCampsite(id));
  };

  const choosePlace = async (p: PlaceResult) => {
    if (p.googleUrl) {
      const existing = await findCampsiteByGoogleUrl(p.googleUrl);
      if (existing) return chooseExisting(existing.id);
    }
    setCreating(true);
    setNewName(p.name);
    setNewPos({ lat: p.lat, lng: p.lng });
    setNewGoogleUrl(p.googleUrl);
  };

  const startManual = () => {
    setCreating(true);
    setNewName(query.trim());
    setNewPos(here);
    setNewGoogleUrl(null);
  };

  const tripGearList = gear.filter((g) => !g.owner_id || attendees.includes(g.owner_id));
  const ownerName = (id: string | null) => members.find((m) => m.user_id === id)?.display_name;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const canSave = Boolean(selected || (creating && newPos && newName.trim()));

  const save = async () => {
    if (!canSave) return setError('請選擇營地，或新增一個');
    setError(null);
    try {
      setStatus('儲存營地…');
      const campsite = selected ?? (await createCampsite({
        name: newName.trim(), lat: newPos!.lat, lng: newPos!.lng,
        county: newArea.county, town: newArea.town, altitude_m: newAltitude, google_url: newGoogleUrl,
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
      navigate(`/trip/${trip.id}`);
    } catch (e) {
      setError((e as Error).message);
      setStatus(null);
    }
  };

  const rowBtn = { width: '100%', border: 0, background: 'transparent', textAlign: 'left' as const, padding: 0 };

  return (
    <div className="screen">
      <div className="between">
        <h1>新增紀錄</h1>
        <Link to="/" className="icon-btn" aria-label="關閉"><Icon name="close" size={18} stroke={2.4} /></Link>
      </div>

      {/* ---- 營地 ---- */}
      <div className="card">
        <strong>哪個營地？</strong>

        {selected && (
          <div className="between">
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <strong style={{ fontSize: 18 }}>{selected.name}</strong>
              <span className="small muted">{[selected.county, selected.town].filter(Boolean).join(' ')}{selected.altitude_m != null ? `・${selected.altitude_m}m` : ''}</span>
            </div>
            <button className="chip" style={{ background: 'var(--bg)' }} onClick={() => setSelected(null)}>換一個</button>
          </div>
        )}

        {!selected && creating && (
          <>
            <label className="field">營地名稱
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如：漠爾露營區" />
            </label>
            <span className="small muted">在地圖上點一下放圖釘，可以拖曳微調</span>
            <LocationPicker value={newPos} onChange={setNewPos} />
            <div className="between">
              <span className="small muted">
                {newPos ? `${newArea.county ?? '查詢縣市中…'} ${newArea.town ?? ''}${newAltitude != null ? `・${newAltitude}m` : ''}` : '還沒選位置'}
              </span>
              <button className="chip" style={{ background: 'var(--bg)' }} onClick={async () => {
                try { setNewPos(await locateMe()); } catch (e) { setError((e as Error).message); }
              }}>用我的位置</button>
            </div>
            <button className="chip" style={{ alignSelf: 'flex-start', background: 'var(--bg)' }} onClick={() => setCreating(false)}>返回搜尋</button>
          </>
        )}

        {!selected && !creating && (
          <>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="輸入營地名稱" aria-label="輸入營地名稱"
                  onKeyDown={(e) => { if (e.key === 'Enter' && query.trim()) searchMap(); }} />
              </label>
              <button className="icon-btn" style={{ background: 'var(--bg)', height: 48, width: 48 }} aria-label="列出我附近的營地" onClick={nearMe}>
                <Icon name="pin" size={20} />
              </button>
            </div>

            {hits.length > 0 && (
              <>
                <span className="small muted" style={{ fontWeight: 700 }}>{query.trim() ? '記錄過的營地' : '附近記錄過的營地'}</span>
                <div className="list" style={{ padding: 0, background: 'transparent' }}>
                  {hits.map((h) => (
                    <button key={h.id} className="list-row" style={rowBtn} onClick={() => chooseExisting(h.id)}>
                      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                        <strong>{h.name}</strong>
                        <span className="small muted">{[h.county, h.town].filter(Boolean).join(' ')}</span>
                      </div>
                      {h.distance_m != null && <span className="small muted num">{formatDistance(h.distance_m)}</span>}
                    </button>
                  ))}
                </div>
              </>
            )}

            {query.trim() && places === null && (
              <button className="btn green" style={{ height: 46 }} disabled={searching} onClick={searchMap}>
                {searching ? '搜尋中…' : `在${hasGoogle ? ' Google 地圖' : '地圖'}搜尋「${query.trim()}」`}
              </button>
            )}

            {places && (
              <>
                <span className="small muted" style={{ fontWeight: 700 }}>{hasGoogle ? 'Google 地圖' : '地圖'}搜尋結果</span>
                {places.length === 0 && <span className="small muted">找不到，換個關鍵字或自己在地圖上選</span>}
                <div className="list" style={{ padding: 0, background: 'transparent' }}>
                  {places.map((p) => (
                    <button key={p.id} className="list-row" style={rowBtn} onClick={() => choosePlace(p)}>
                      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                        <strong>{p.name}</strong>
                        <span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.address}</span>
                      </div>
                      <span className="muted">›</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <button className="btn ghost" style={{ border: '2px dashed var(--line)', height: 46 }} onClick={startManual}>
              <Icon name="map" size={18} /> 自己在地圖上選位置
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
