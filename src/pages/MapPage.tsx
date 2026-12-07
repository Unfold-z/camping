import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { listTrips, listWishlist } from '../lib/api';
import { useCrew } from '../lib/session';
import { useAsync } from '../lib/useAsync';
import { TAIWAN_COUNTY_COUNT } from '../domain/geo';
import { TAIWAN_COUNTIES } from '../domain/county';
import type { Campsite, TripWithCampsite } from '../lib/types';

// 國土測繪中心 通用版電子地圖（WMTS，z/y/x 順序）
const NLSC_EMAP = 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}';

interface SitePin {
  site: Campsite;
  visits: TripWithCampsite[];
}

function pinIcon(label: string, kind: 'visited' | 'wish') {
  return L.divIcon({
    className: '',
    html: `<div class="pin ${kind}">${label}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

export function MapPage() {
  const crew = useCrew();
  const trips = useAsync(() => listTrips(crew.id), [crew.id]);
  const wish = useAsync(() => listWishlist(crew.id), [crew.id]);
  const [layer, setLayer] = useState<'sites' | 'counties'>('sites');
  const [selected, setSelected] = useState<SitePin | null>(null);

  const pins = useMemo<SitePin[]>(() => {
    const map = new Map<string, SitePin>();
    for (const t of trips.data ?? []) {
      const p = map.get(t.campsite_id) ?? { site: t.campsite, visits: [] };
      p.visits.push(t);
      map.set(t.campsite_id, p);
    }
    return [...map.values()];
  }, [trips.data]);

  const visitedCounties = useMemo(() => new Set(pins.map((p) => p.site.county).filter(Boolean) as string[]), [pins]);
  const nights = (trips.data ?? []).reduce((s, t) => s + t.nights, 0);
  const wishOnly = (wish.data ?? []).filter((w) => !pins.some((p) => p.site.id === w.campsite_id));

  return (
    <div className="map-page">
      <MapContainer center={[23.75, 120.95]} zoom={8} zoomControl={false} style={{ background: '#DCE8D6' }}>
        <TileLayer url={NLSC_EMAP} attribution="© 內政部國土測繪中心" maxZoom={19} />

        {layer === 'sites' && pins.map((p) => (
          <Marker
            key={p.site.id}
            position={[p.site.lat, p.site.lng]}
            icon={pinIcon(String(p.visits.length), 'visited')}
            eventHandlers={{ click: () => setSelected(p) }}
          />
        ))}
        {layer === 'sites' && wishOnly.map((w) => (
          <Marker key={w.campsite_id} position={[w.campsite.lat, w.campsite.lng]} icon={pinIcon('+', 'wish')} />
        ))}
      </MapContainer>

      <div className="map-top">
        <div className="between">
          <div className="segment float">
            <button className={layer === 'sites' ? 'on' : ''} onClick={() => setLayer('sites')}>營地</button>
            <button className={layer === 'counties' ? 'on' : ''} onClick={() => setLayer('counties')}>
              制霸 {visitedCounties.size}/{TAIWAN_COUNTY_COUNT}
            </button>
          </div>
          <div className="row num" style={{ gap: 6, fontSize: 13 }}>
            <span className="chip" style={{ background: 'var(--sun)' }}>{trips.data?.length ?? 0} 次</span>
            <span className="chip float">{nights} 晚</span>
          </div>
        </div>
        {layer === 'counties' && (
          <div className="card float">
            <div className="between">
              <strong>台灣制霸</strong>
              <span className="small muted"><strong className="num" style={{ color: 'var(--green)', fontSize: 18 }}>{visitedCounties.size}</strong> / {TAIWAN_COUNTY_COUNT} 縣市</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gridAutoRows: 30, gap: 6 }}>
              {TAIWAN_COUNTIES.map((c) => {
                const on = visitedCounties.has(c.name);
                return (
                  <div key={c.code} style={{
                    gridColumn: c.col, gridRow: c.row, borderRadius: 6, fontSize: 12,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: on ? 'var(--sun)' : '#EBEFEA', color: on ? 'var(--ink)' : 'var(--muted)', fontWeight: on ? 700 : 400,
                  }}>{c.short}</div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div className="sheet">
          <div className="between">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="small muted">{selected.site.county ?? ''}・去過 {selected.visits.length} 次</span>
              <strong style={{ fontSize: 20, fontWeight: 900 }}>{selected.site.name}</strong>
            </div>
            <button className="icon-btn" style={{ background: 'var(--bg)' }} aria-label="關閉" onClick={() => setSelected(null)}>✕</button>
          </div>
          <div className="chips">
            {selected.visits.map((v) => (
              <Link key={v.id} to={`/trip/${v.id}`} className="chip green">{v.start_date.replaceAll('-', '/')}</Link>
            ))}
          </div>
          <Link to={`/trip/${selected.visits[0].id}`} className="btn green">看最近一次的回憶</Link>
        </div>
      )}
    </div>
  );
}
