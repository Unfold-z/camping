import { describe, expect, it } from 'vitest';
import { centroid, distanceM, formatDistance } from './geo';
import { parseNominatimAddress, TAIWAN_COUNTIES } from './county';
import { computeBadges, longestMonthStreak } from './badges';

describe('geo', () => {
  it('算距離：緯度差 0.1 度約 11.1 公里', () => {
    const d = distanceM({ lat: 24.0, lng: 121.0 }, { lat: 24.1, lng: 121.0 });
    expect(d).toBeGreaterThan(11000);
    expect(d).toBeLessThan(11200);
  });

  it('照片平均位置', () => {
    expect(centroid([{ lat: 24, lng: 121 }, { lat: 25, lng: 122 }])).toEqual({ lat: 24.5, lng: 121.5 });
    expect(centroid([])).toBeNull();
  });

  it('距離顯示', () => {
    expect(formatDistance(350.4)).toBe('350 m');
    expect(formatDistance(1234)).toBe('1.2 km');
  });
});

describe('county（OSM 反查）', () => {
  it('22 縣市代碼不重複', () => {
    expect(TAIWAN_COUNTIES).toHaveLength(22);
    expect(new Set(TAIWAN_COUNTIES.map((c) => c.code)).size).toBe(22);
  });

  it('優先用 ISO 代碼', () => {
    expect(parseNominatimAddress({ village: '發祥村', town: '仁愛鄉', county: '南投縣', 'ISO3166-2-lvl4': 'TW-NAN', country: '臺灣' }))
      .toEqual({ county: '南投縣', town: '仁愛鄉' });
  });

  it('直轄市與區', () => {
    expect(parseNominatimAddress({ suburb: '和平區', city: '臺中市', 'ISO3166-2-lvl4': 'TW-TXG' }))
      .toEqual({ county: '臺中市', town: '和平區' });
  });

  it('沒有 ISO 代碼時用名稱比對，台→臺', () => {
    expect(parseNominatimAddress({ town: '尖石鄉', county: '新竹縣' })).toEqual({ county: '新竹縣', town: '尖石鄉' });
    expect(parseNominatimAddress({ city: '台中市', suburb: '新社區' })).toEqual({ county: '臺中市', town: '新社區' });
  });

  it('不在台灣就回傳空值', () => {
    expect(parseNominatimAddress({ city: '東京都', country: '日本' })).toEqual({ county: null, town: null });
  });
});

describe('badges', () => {
  const trip = (o: Partial<Parameters<typeof computeBadges>[0][number]> = {}) => ({
    campsite_id: 's1', county: '南投縣', start_date: '2026-04-18', temp_min: 12, rain_on_leave: false, altitude_m: 1100, ...o,
  });

  it('連續月份', () => {
    expect(longestMonthStreak(['2026-01-05', '2026-02-10', '2026-03-01', '2026-05-01'])).toBe(3);
    expect(longestMonthStreak(['2025-12-30', '2026-01-02'])).toBe(2); // 跨年
    expect(longestMonthStreak([])).toBe(0);
  });

  it('沒有紀錄時全部未解鎖', () => {
    expect(computeBadges([]).every((b) => !b.unlocked)).toBe(true);
  });

  it('依紀錄解鎖', () => {
    const got = Object.fromEntries(
      computeBadges([
        trip({ temp_min: 4 }),
        trip({ county: '臺中市', rain_on_leave: true }),
        trip({ county: '苗栗縣', altitude_m: 1600 }),
      ]).map((b) => [b.id, b]),
    );
    expect(got.first.unlocked).toBe(true);
    expect(got.cold.unlocked).toBe(true);
    expect(got.explorer.unlocked).toBe(true);
    expect(got.rain.unlocked).toBe(true);
    expect(got.alpine.unlocked).toBe(true);
    expect(got.regular.unlocked).toBe(true); // 同一個 s1 去了 3 次
    expect(got.conqueror.progress).toBe(3);
    expect(got.conqueror.unlocked).toBe(false);
  });
});
