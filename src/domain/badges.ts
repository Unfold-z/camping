// 徽章規則：只吃紀錄資料，不需要另外存，前端或後端都能算

export interface BadgeTrip {
  campsite_id: string;
  county: string | null;
  start_date: string;
  temp_min: number | null;
  rain_on_leave: boolean | null;
  altitude_m: number | null;
}

export interface BadgeResult {
  id: string;
  name: string;
  description: string;
  icon: 'tent' | 'snow' | 'map' | 'rain' | 'mountain' | 'repeat' | 'calendar' | 'flag';
  color: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

function monthKey(d: string) {
  return d.slice(0, 7); // YYYY-MM
}

/** 最長連續有露營的月份數 */
export function longestMonthStreak(dates: string[]): number {
  const months = [...new Set(dates.map(monthKey))].sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const m of months) {
    const [y, mo] = m.split('-').map(Number);
    const idx = y * 12 + (mo - 1);
    run = prev !== null && idx === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = idx;
  }
  return best;
}

export function computeBadges(trips: BadgeTrip[]): BadgeResult[] {
  const counties = new Set(trips.map((t) => t.county).filter(Boolean)).size;
  const visitsPerSite = new Map<string, number>();
  for (const t of trips) visitsPerSite.set(t.campsite_id, (visitsPerSite.get(t.campsite_id) ?? 0) + 1);
  const maxRepeat = Math.max(0, ...visitsPerSite.values());
  const coldest = Math.min(Infinity, ...trips.map((t) => t.temp_min ?? Infinity));
  const highest = Math.max(0, ...trips.map((t) => t.altitude_m ?? 0));
  const rainy = trips.some((t) => t.rain_on_leave);
  const streak = longestMonthStreak(trips.map((t) => t.start_date));

  const b = (
    id: string, name: string, description: string, icon: BadgeResult['icon'], color: string,
    progress: number, target: number,
  ): BadgeResult => ({ id, name, description, icon, color, progress: Math.min(progress, target), target, unlocked: progress >= target });

  return [
    b('first', '首露', '記下第一次露營', 'tent', '#FFB224', trips.length, 1),
    b('cold', '凍未條', '在 5°C 以下過夜', 'snow', '#3D7FB0', coldest <= 5 ? 1 : 0, 1),
    b('explorer', '開拓者', '去過 3 個縣市', 'map', '#187548', counties, 3),
    b('rain', '雨中撤收', '撤收那天下雨', 'rain', '#5B6B62', rainy ? 1 : 0, 1),
    b('alpine', '高山派', '營地海拔 1,500m 以上', 'mountain', '#7A4E00', highest >= 1500 ? 1 : 0, 1),
    b('regular', '老地方', '同一營地去 3 次', 'repeat', '#F2603D', maxRepeat, 3),
    b('monthly', '月月露', '連續 6 個月都有去', 'calendar', '#8E4FB5', streak, 6),
    b('conqueror', '制霸達人', '去過 10 個縣市', 'flag', '#10261C', counties, 10),
  ];
}
