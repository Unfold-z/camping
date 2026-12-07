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

/** 顯示用：1.2 km / 350 m */
export function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

export const TAIWAN_COUNTY_COUNT = 22;
