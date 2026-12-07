// 天氣與海拔：Open-Meteo（免費、免金鑰）

export interface TripWeather {
  temp_min: number | null;
  temp_max: number | null;
  precip_mm: number | null;
  rain_on_leave: boolean | null;
}

interface DailyResponse {
  daily?: {
    time: string[];
    temperature_2m_min: (number | null)[];
    temperature_2m_max: (number | null)[];
    precipitation_sum: (number | null)[];
  };
}

const DAILY = 'temperature_2m_min,temperature_2m_max,precipitation_sum';

function summarize(res: DailyResponse): TripWeather | null {
  const d = res.daily;
  if (!d || d.time.length === 0) return null;
  const nums = (xs: (number | null)[]) => xs.filter((x): x is number => typeof x === 'number');
  const mins = nums(d.temperature_2m_min);
  const maxs = nums(d.temperature_2m_max);
  const rain = nums(d.precipitation_sum);
  if (mins.length === 0) return null;
  const lastRain = d.precipitation_sum[d.precipitation_sum.length - 1];
  return {
    temp_min: Math.min(...mins),
    temp_max: maxs.length ? Math.max(...maxs) : null,
    precip_mm: rain.reduce((a, b) => a + b, 0),
    rain_on_leave: typeof lastRain === 'number' ? lastRain >= 1 : null,
  };
}

/** 依日期與位置抓天氣：先查歷史資料，太近的日期改查預報端點 */
export async function fetchTripWeather(lat: number, lng: number, start: string, end: string): Promise<TripWeather | null> {
  const q = `latitude=${lat}&longitude=${lng}&start_date=${start}&end_date=${end}&daily=${DAILY}&timezone=Asia%2FTaipei`;
  try {
    const archive = await fetch(`https://archive-api.open-meteo.com/v1/archive?${q}`);
    if (archive.ok) {
      const r = summarize(await archive.json());
      if (r) return r;
    }
    const forecast = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
    if (forecast.ok) return summarize(await forecast.json());
  } catch {
    /* 沒網路就先不填 */
  }
  return null;
}

export async function fetchElevation(lat: number, lng: number): Promise<number | null> {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { elevation?: number[] };
    return json.elevation?.[0] != null ? Math.round(json.elevation[0]) : null;
  } catch {
    return null;
  }
}
