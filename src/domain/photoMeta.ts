import exifr from 'exifr';
import { centroid, type LatLng } from './geo';

export interface PhotoMeta {
  file: File;
  takenAt: Date | null;
  position: LatLng | null;
}

export interface PhotoSummary {
  position: LatLng | null; // 所有有座標照片的平均位置
  startDate: string | null; // 最早拍攝日
  endDate: string | null; // 最晚拍攝日
  withGps: number;
  total: number;
}

export async function readPhotoMeta(file: File): Promise<PhotoMeta> {
  try {
    const data = await exifr.parse(file, { gps: true, pick: ['DateTimeOriginal', 'CreateDate', 'latitude', 'longitude'] });
    const takenAt: Date | null = data?.DateTimeOriginal ?? data?.CreateDate ?? null;
    const position =
      typeof data?.latitude === 'number' && typeof data?.longitude === 'number'
        ? { lat: data.latitude, lng: data.longitude }
        : null;
    return { file, takenAt, position };
  } catch {
    return { file, takenAt: null, position: null };
  }
}

export function toLocalDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function summarizePhotos(metas: PhotoMeta[]): PhotoSummary {
  const positions = metas.map((m) => m.position).filter((p): p is LatLng => p !== null);
  const dates = metas.map((m) => m.takenAt).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime());
  return {
    position: centroid(positions),
    startDate: dates.length ? toLocalDate(dates[0]) : null,
    endDate: dates.length ? toLocalDate(dates[dates.length - 1]) : null,
    withGps: positions.length,
    total: metas.length,
  };
}
