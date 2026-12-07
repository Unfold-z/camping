import { describe, expect, it } from 'vitest';
import { centroid, distanceM, findCounty, matchCampsite } from './geo';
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

  it('300 公尺內才算同一個營地', () => {
    const sites = [{ id: 'a', lat: 24.0, lng: 121.0 }, { id: 'b', lat: 24.1, lng: 121.1 }];
    expect(matchCampsite(sites, { lat: 24.001, lng: 121.001 })?.id).toBe('a'); // 約 150m
    expect(matchCampsite(sites, { lat: 24.01, lng: 121.01 })).toBeNull(); // 約 1.5km
  });

  it('判斷點在哪個縣市（含挖洞）', () => {
    const fc = {
      features: [
        {
          properties: { COUNTYNAME: '方形縣' },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [
              [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
              [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
            ],
          },
        },
      ],
    };
    expect(findCounty(fc, { lat: 2, lng: 2 })).toBe('方形縣');
    expect(findCounty(fc, { lat: 5, lng: 5 })).toBeNull();
    expect(findCounty(fc, { lat: 20, lng: 20 })).toBeNull();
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
