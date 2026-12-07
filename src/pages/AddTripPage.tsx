import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createCampsite, createTrip, listGear, nearbyCampsites, rateTrip, saveTripGear, uploadPhoto } from '../lib/api';
import { useCrew } from '../lib/session';
import { countyAt } from '../lib/counties';
import { readPhotoMeta, summarizePhotos, toLocalDate, type PhotoMeta } from '../domain/photoMeta';
import { fetchElevation, fetchTripWeather, type TripWeather } from '../domain/weather';
import type { LatLng } from '../domain/geo';
import type { Gear, WouldReturn } from '../lib/types';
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
  const navigate = useNavigate();
  const today = toLocalDate(new Date());

  const [source, setSource] = useState<'here' | 'photos' | null>(null);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 1));
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [match, setMatch] = useState<{ id: string; name: string } | null>(null);
  const [newName, setNewName] = useState('');
  const [county, setCounty] = useState<string | null>(null);
  const [altitude, setAltitude] = useState<number | null>(null);
  const [weather, setWeather] = useState<TripWeather | null>(null);
  const [score, setScore] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [wouldReturn, setWouldReturn] = useState<WouldReturn | null>(null);
  const [memory, setMemory] = useState('');
  const [gear, setGear] = useState<(Gear & { used: boolean })[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listGear(crew.id).then((g) => setGear(g.map((x) => ({ ...x, used: crew.gear_mode === 'all_by_default' }))));
  }, [crew.id, crew.gear_mode]);

  // 有位置後：找已知營地、判斷縣市、查海拔
  useEffect(() => {
    if (!position) return;
    nearbyCampsites(position.lat, position.lng).then((r) => setMatch(r[0] ?? null)).catch(() => setMatch(null));
    countyAt(position).then(setCounty);
    fetchElevation(position.lat, position.lng).then(setAltitude);
  }, [position]);

  // 有位置與日期後：抓天氣
  useEffect(() => {
    if (!position || !startDate || !endDate) return;
    fetchTripWeather(position.lat, position.lng, startDate, endDate).then(setWeather);
  }, [position, startDate, endDate]);

  const useHere = () => {
    setSource('here');
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => setPosition({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setError('拿不到定位，請確認瀏覽器有允許位置權限'),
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
    else setError(`這 ${s.total} 張照片讀不到位置，改用「我在這裡」或之後在地圖上選`);
    if (s.startDate) setStartDate(s.startDate);
    if (s.endDate) setEndDate(s.endDate === s.startDate ? addDays(s.startDate, 1) : s.endDate);
  };

  const save = async () => {
    if (!position) return setError('還沒有位置');
    if (!match && !newName.trim()) return setError('第一次來這個營地，幫它取個名字');
    setError(null);
    try {
      setStatus('儲存營地…');
      const campsiteId = match?.id ?? (await createCampsite({
        name: newName.trim(), lat: position.lat, lng: position.lng, county, town: null, altitude_m: altitude, google_url: null,
      })).id;

      setStatus('儲存紀錄…');
      const trip = await createTrip({
        crew_id: crew.id, campsite_id: campsiteId, start_date: startDate, end_date: endDate, fee: null,
        would_return: wouldReturn, tags, memory: memory.trim() || null,
        temp_min: weather?.temp_min ?? null, temp_max: weather?.temp_max ?? null,
        precip_mm: weather?.precip_mm ?? null, rain_on_leave: weather?.rain_on_leave ?? null,
      });
      if (score) await rateTrip(trip.id, score);

      // 只存跟預設不同的
      const defaultUsed = crew.gear_mode === 'all_by_default';
      await saveTripGear(trip.id, gear.filter((g) => g.used !== defaultUsed).map((g) => ({ gear_id: g.id, used: g.used })));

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
          <span className="small" style={{ opacity: 0.8 }}>現場打卡用定位</span>
        </button>
        <label className={`option ${source === 'photos' ? 'on' : ''}`} style={{ cursor: 'pointer' }}>
          <Icon name="photo" />
          <strong>從相簿選照片</strong>
          <span className="small" style={{ opacity: 0.8 }}>讀位置跟日期</span>
          <input type="file" accept="image/*" multiple hidden onChange={(e) => pickPhotos(e.target.files)} />
        </label>
      </div>

      {position && (
        <div className="card">
          <span className="small muted" style={{ fontWeight: 700 }}>自動帶入</span>
          <div className="between small"><span className="muted">位置</span><span>{county ?? `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`}{altitude != null ? `・${altitude}m` : ''}</span></div>
          <div className="between small"><span className="muted">天氣</span><span>{weather?.temp_min != null ? `最低 ${Math.round(weather.temp_min)}°C・雨量 ${Math.round(weather.precip_mm ?? 0)}mm` : '查詢中…'}</span></div>
          {photos.length > 0 && <div className="between small"><span className="muted">照片</span><span>{photos.length} 張</span></div>}
          {match ? (
            <div className="notice">認出來了：{match.name}</div>
          ) : (
            <label className="field">第一次來，營地叫什麼？
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如：漠爾露營區" />
            </label>
          )}
        </div>
      )}

      <div className="grid2">
        <label className="field">第一天<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label className="field">最後一天<input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      </div>

      <div className="field">我的評分・大家都送出前其他人看不到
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

      {gear.length > 0 && (
        <div className="field">
          {crew.gear_mode === 'all_by_default' ? '用到的裝備（預設全帶，點掉沒用到的）' : '這次用到的裝備'}
          <div className="chips">
            {gear.map((g) => (
              <button key={g.id} type="button" className={`chip ${g.used ? 'green' : 'off'}`}
                onClick={() => setGear(gear.map((x) => (x.id === g.id ? { ...x, used: !x.used } : x)))}>{g.name}</button>
            ))}
          </div>
        </div>
      )}

      <label className="field">一句話記下這次
        <textarea value={memory} onChange={(e) => setMemory(e.target.value)} placeholder="例如：半夜冷到把暖爐開到最大" />
      </label>

      {error && <div className="error">{error}</div>}
      <button className="btn primary" disabled={!position || status !== null} onClick={save}>{status ?? '存起來'}</button>
    </div>
  );
}
