// 純計算，不依賴瀏覽器或 Supabase，Expo App 可直接沿用

export interface LatLng {
  lat: number;
  lng: number;
}

/** 兩點距離（公尺） */
export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 多個點的中心（取平均，用在多張照片） */
export function centroid(points: LatLng[]): LatLng | null {
  if (points.length === 0) return null;
  const s = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
  return { lat: s.lat / points.length, lng: s.lng / points.length };
}

/** 在已知營地裡找最近、且在半徑內的那一個 */
export function matchCampsite<T extends LatLng>(sites: T[], at: LatLng, radiusM = 300): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const s of sites) {
    const d = distanceM(s, at);
    if (d <= radiusM && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

// ---- 縣市判斷（點在多邊形內） ----

type Ring = number[][]; // [lng, lat][]
type Polygon = Ring[];

interface CountyFeature {
  properties: Record<string, unknown>;
  geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] };
}

export interface CountyCollection {
  features: CountyFeature[];
}

function inRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(lng: number, lat: number, poly: Polygon): boolean {
  if (!inRing(lng, lat, poly[0])) return false;
  for (let k = 1; k < poly.length; k++) if (inRing(lng, lat, poly[k])) return false; // 挖洞
  return true;
}

/**
 * 回傳座標所在縣市名稱。
 * nameKey 依你用的縣市界資料而定（國土測繪中心的檔案是 COUNTYNAME）。
 */
export function findCounty(fc: CountyCollection, at: LatLng, nameKey = 'COUNTYNAME'): string | null {
  for (const f of fc.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some((p) => inPolygon(at.lng, at.lat, p))) return String(f.properties[nameKey] ?? '');
  }
  return null;
}

export const TAIWAN_COUNTY_COUNT = 22;
