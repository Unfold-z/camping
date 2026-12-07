// 台灣 22 縣市，以及從 OpenStreetMap（Nominatim）反查結果取出縣市、鄉鎮

/** ISO 3166-2:TW 代碼 → 縣市名稱；順序也用在制霸格子地圖 */
export const TAIWAN_COUNTIES: { code: string; name: string; short: string; col: number; row: number }[] = [
  { code: 'TPE', name: '臺北市', short: '臺北', col: 3, row: 1 },
  { code: 'KEE', name: '基隆市', short: '基隆', col: 4, row: 1 },
  { code: 'LIE', name: '連江縣', short: '馬祖', col: 1, row: 1 },
  { code: 'TAO', name: '桃園市', short: '桃園', col: 2, row: 2 },
  { code: 'NWT', name: '新北市', short: '新北', col: 3, row: 2 },
  { code: 'ILA', name: '宜蘭縣', short: '宜蘭', col: 4, row: 2 },
  { code: 'HSZ', name: '新竹市', short: '竹市', col: 1, row: 3 },
  { code: 'HSQ', name: '新竹縣', short: '竹縣', col: 2, row: 3 },
  { code: 'MIA', name: '苗栗縣', short: '苗栗', col: 2, row: 4 },
  { code: 'TXG', name: '臺中市', short: '臺中', col: 2, row: 5 },
  { code: 'NAN', name: '南投縣', short: '南投', col: 3, row: 5 },
  { code: 'HUA', name: '花蓮縣', short: '花蓮', col: 4, row: 5 },
  { code: 'CHA', name: '彰化縣', short: '彰化', col: 1, row: 6 },
  { code: 'YUN', name: '雲林縣', short: '雲林', col: 2, row: 6 },
  { code: 'CYI', name: '嘉義市', short: '嘉市', col: 1, row: 7 },
  { code: 'CYQ', name: '嘉義縣', short: '嘉縣', col: 2, row: 7 },
  { code: 'PEN', name: '澎湖縣', short: '澎湖', col: 5, row: 7 },
  { code: 'TNN', name: '臺南市', short: '臺南', col: 1, row: 8 },
  { code: 'KHH', name: '高雄市', short: '高雄', col: 2, row: 8 },
  { code: 'TTT', name: '臺東縣', short: '臺東', col: 4, row: 8 },
  { code: 'PIF', name: '屏東縣', short: '屏東', col: 2, row: 9 },
  { code: 'KIN', name: '金門縣', short: '金門', col: 5, row: 9 },
];

const NAMES = new Set(TAIWAN_COUNTIES.map((c) => c.name));

/** 台→臺，讓「台中市」「臺中市」視為同一個 */
export function normalizeCounty(name: string): string {
  return name.trim().replace(/^台/, '臺');
}

export interface AdminArea {
  county: string | null;
  town: string | null;
}

/** 解析 Nominatim reverse 回傳的 address 物件 */
export function parseNominatimAddress(address: Record<string, string | undefined>): AdminArea {
  // 1. 最可靠：ISO 代碼，例如 "TW-NAN"
  const iso = Object.entries(address).find(([k, v]) => k.startsWith('ISO3166-2') && v?.startsWith('TW-'))?.[1];
  let county = iso ? TAIWAN_COUNTIES.find((c) => c.code === iso.slice(3))?.name ?? null : null;

  // 2. 退而求其次：在常見欄位裡找符合 22 縣市名稱的值
  if (!county) {
    for (const key of ['county', 'city', 'state', 'province', 'region']) {
      const v = address[key];
      if (v && NAMES.has(normalizeCounty(v))) {
        county = normalizeCounty(v);
        break;
      }
    }
  }

  // 鄉鎮市區
  let town: string | null = null;
  for (const key of ['town', 'city_district', 'suburb', 'municipality', 'village', 'city']) {
    const v = address[key];
    if (v && /[鄉鎮市區]$/.test(v) && normalizeCounty(v) !== county) {
      town = v;
      break;
    }
  }
  return { county, town };
}
