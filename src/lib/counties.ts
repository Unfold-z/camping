import { findCounty, type CountyCollection, type LatLng } from '../domain/geo';

// 縣市界放在 public/data/counties.geojson（說明見 README）
let cache: Promise<CountyCollection | null> | null = null;

export function loadCounties(): Promise<CountyCollection | null> {
  if (!cache) {
    cache = fetch(`${import.meta.env.BASE_URL}data/counties.geojson`)
      .then((r) => (r.ok ? (r.json() as Promise<CountyCollection>) : null))
      .catch(() => null);
  }
  return cache;
}

export async function countyAt(at: LatLng): Promise<string | null> {
  const fc = await loadCounties();
  return fc ? findCounty(fc, at) : null;
}
