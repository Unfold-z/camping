// 地點搜尋：有 Google 金鑰就用 Google 地圖（Places API New），沒有就用 OpenStreetMap
import type { LatLng } from '../domain/geo';

export interface PlaceResult {
  id: string; // Google place id，或 OSM 的 osm_type+osm_id
  name: string;
  address: string;
  lat: number;
  lng: number;
  googleUrl: string | null;
  source: 'google' | 'osm';
}

const GOOGLE_KEY = (import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined)?.trim() ?? '';
export const hasGoogle = GOOGLE_KEY.length > 0;

async function searchGoogle(q: string, near?: LatLng): Promise<PlaceResult[]> {
  const body: Record<string, unknown> = { textQuery: q, languageCode: 'zh-TW', regionCode: 'TW', pageSize: 10 };
  if (near) body.locationBias = { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 50000 } };
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google 搜尋失敗（${res.status}）`);
  const json = (await res.json()) as {
    places?: { id: string; displayName?: { text: string }; formattedAddress?: string; location?: { latitude: number; longitude: number } }[];
  };
  return (json.places ?? [])
    .filter((p) => p.location)
    .map((p) => ({
      id: p.id,
      name: p.displayName?.text ?? '',
      address: p.formattedAddress ?? '',
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      googleUrl: `https://www.google.com/maps/place/?q=place_id:${p.id}`,
      source: 'google' as const,
    }));
}

async function searchOsm(q: string): Promise<PlaceResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=tw&accept-language=zh-TW&limit=8&q=${encodeURIComponent(q)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`地點搜尋失敗（${res.status}）`);
  const json = (await res.json()) as { osm_type: string; osm_id: number; name?: string; display_name: string; lat: string; lon: string }[];
  return json.map((p) => ({
    id: `${p.osm_type}${p.osm_id}`,
    name: p.name || p.display_name.split(',')[0],
    address: p.display_name,
    lat: Number(p.lat),
    lng: Number(p.lon),
    googleUrl: null,
    source: 'osm' as const,
  }));
}

export function searchPlaces(q: string, near?: LatLng): Promise<PlaceResult[]> {
  return hasGoogle ? searchGoogle(q, near) : searchOsm(q);
}
