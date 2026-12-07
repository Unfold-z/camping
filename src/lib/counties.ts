import { parseNominatimAddress, type AdminArea } from '../domain/county';
import type { LatLng } from '../domain/geo';

/**
 * 用 OpenStreetMap 的 Nominatim 反查縣市、鄉鎮。
 * 只在「新增營地」時呼叫一次（營地座標固定，之後不用再查），
 * 符合 Nominatim 每秒最多 1 次、少量使用的規範。
 */
export async function reverseAdminArea(at: LatLng): Promise<AdminArea> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${at.lat}&lon=${at.lng}&accept-language=zh-TW`;
    const res = await fetch(url);
    if (!res.ok) return { county: null, town: null };
    const json = (await res.json()) as { address?: Record<string, string> };
    return json.address ? parseNominatimAddress(json.address) : { county: null, town: null };
  } catch {
    return { county: null, town: null };
  }
}
