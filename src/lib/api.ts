// 所有 Supabase 存取集中在這裡，畫面只呼叫這些函式
import { supabase } from './supabase';
import type { Campsite, Crew, CrewMember, Gear, GearUsage, TripPhoto, TripWithCampsite, VisibleRating, WishlistItem, WouldReturn } from './types';

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---- 露營團 ----
export async function myCrews(): Promise<Crew[]> {
  return must(await supabase.from('crews').select('*').order('created_at'));
}

export async function createCrew(name: string): Promise<Crew> {
  return must(await supabase.from('crews').insert({ name }).select().single());
}

export async function joinCrew(code: string): Promise<string> {
  return must(await supabase.rpc('join_crew', { p_code: code.trim() }));
}

export async function listMembers(crewId: string): Promise<CrewMember[]> {
  // profile 是多對一關聯，實際回傳物件（型別推斷成陣列，所以轉型）
  const rows = must(
    await supabase.from('crew_members').select('user_id, profile:profiles(display_name)').eq('crew_id', crewId).order('joined_at'),
  ) as unknown as { user_id: string; profile: { display_name: string } | null }[];
  return rows.map((r) => ({ user_id: r.user_id, display_name: r.profile?.display_name ?? '團員' }));
}

// ---- 營地 ----
export interface CampsiteHit {
  id: string;
  name: string;
  county: string | null;
  town: string | null;
  distance_m: number | null;
}

/** 附近 3 公里內的營地，給使用者自己選 */
export async function nearbyCampsites(lat: number, lng: number, radius = 3000): Promise<CampsiteHit[]> {
  return must(await supabase.rpc('nearby_campsites', { p_lat: lat, p_lng: lng, p_radius_m: radius }));
}

/** 用名稱搜尋營地 */
export async function searchCampsites(q: string, at?: { lat: number; lng: number }): Promise<CampsiteHit[]> {
  return must(await supabase.rpc('search_campsites', { p_query: q, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null }));
}

export async function getCampsite(id: string): Promise<Campsite> {
  return must(await supabase.from('campsites').select('*').eq('id', id).single());
}

export async function createCampsite(c: Omit<Campsite, 'id'>): Promise<Campsite> {
  return must(await supabase.from('campsites').insert(c).select().single());
}

// ---- 露營紀錄 ----
export async function listTrips(crewId: string): Promise<TripWithCampsite[]> {
  return must(
    await supabase.from('trips').select('*, campsite:campsites(*)').eq('crew_id', crewId).order('start_date', { ascending: false }),
  );
}

export async function getTrip(id: string): Promise<TripWithCampsite> {
  return must(await supabase.from('trips').select('*, campsite:campsites(*)').eq('id', id).single());
}

export interface NewTrip {
  crew_id: string;
  campsite_id: string;
  start_date: string;
  end_date: string;
  fee: number | null;
  would_return: WouldReturn | null;
  tags: string[];
  memory: string | null;
  temp_min: number | null;
  temp_max: number | null;
  precip_mm: number | null;
  rain_on_leave: boolean | null;
}

export async function createTrip(t: NewTrip): Promise<{ id: string }> {
  return must(await supabase.from('trips').insert(t).select('id').single());
}

export async function rateTrip(tripId: string, score: number) {
  must(await supabase.from('trip_ratings').upsert({ trip_id: tripId, score }));
}

export async function visibleRatings(tripId: string): Promise<VisibleRating[]> {
  return must(await supabase.rpc('trip_ratings_visible', { p_trip: tripId }));
}

/** 這次誰有來；沒有記錄的舊資料視為全團都有來 */
export async function tripMembers(tripId: string): Promise<string[]> {
  const rows = must<{ user_id: string }[]>(await supabase.from('trip_members').select('user_id').eq('trip_id', tripId));
  return rows.map((r) => r.user_id);
}

export async function saveTripMembers(tripId: string, userIds: string[]) {
  must(await supabase.from('trip_members').insert(userIds.map((user_id) => ({ trip_id: tripId, user_id }))));
}

// ---- 照片 ----
export async function uploadPhoto(crewId: string, tripId: string, file: File, meta: { takenAt: Date | null; lat?: number; lng?: number }) {
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${crewId}/${tripId}/${crypto.randomUUID()}.${ext}`;
  must(await supabase.storage.from('photos').upload(path, file, { contentType: file.type }));
  must(
    await supabase.from('trip_photos').insert({
      trip_id: tripId,
      storage_path: path,
      taken_at: meta.takenAt?.toISOString() ?? null,
      lat: meta.lat ?? null,
      lng: meta.lng ?? null,
    }),
  );
}

export async function listPhotos(tripId: string): Promise<(TripPhoto & { url: string })[]> {
  const photos = must<TripPhoto[]>(await supabase.from('trip_photos').select('*').eq('trip_id', tripId).order('taken_at'));
  if (photos.length === 0) return [];
  const signed = must<{ signedUrl: string | null }[]>(
    await supabase.storage.from('photos').createSignedUrls(photos.map((p) => p.storage_path), 3600),
  );
  return photos.map((p, i) => ({ ...p, url: signed[i]?.signedUrl ?? '' }));
}

// ---- 裝備 ----
export async function listGearUsage(crewId: string): Promise<GearUsage[]> {
  return must(await supabase.from('gear_usage').select('*').eq('crew_id', crewId).order('cost_per_use', { ascending: false, nullsFirst: false }));
}

export async function listGear(crewId: string): Promise<Gear[]> {
  return must(await supabase.from('gear').select('*').eq('crew_id', crewId).neq('status', 'sold').order('name'));
}

export async function createGear(g: Partial<Gear> & { crew_id: string; name: string }) {
  must(await supabase.from('gear').insert(g));
}

export async function tripGear(tripId: string): Promise<{ gear_id: string; used: boolean }[]> {
  return must(await supabase.from('trip_gear').select('gear_id, used').eq('trip_id', tripId));
}

/** 存「這次的例外」：全帶模式只存沒用到的，勾選模式只存有用到的 */
export async function saveTripGear(tripId: string, rows: { gear_id: string; used: boolean }[]) {
  if (rows.length === 0) return;
  must(await supabase.from('trip_gear').upsert(rows.map((r) => ({ ...r, trip_id: tripId }))));
}

// ---- 想去清單 ----
export async function listWishlist(crewId: string): Promise<WishlistItem[]> {
  return must(await supabase.from('wishlist').select('*, campsite:campsites(*)').eq('crew_id', crewId));
}
