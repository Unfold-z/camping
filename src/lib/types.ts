// 對應 supabase/migrations/0001_init.sql 的資料型別
// 之後做 Expo App 時可以整個檔案直接沿用

export type WouldReturn = 'yes' | 'maybe' | 'no';
export type GearStatus = 'active' | 'idle' | 'for_sale' | 'sold';
export type GearMode = 'all_by_default' | 'pick_each_time';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Crew {
  id: string;
  name: string;
  gear_mode: GearMode;
  invite_code: string;
  created_by: string;
}

export interface Campsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  county: string | null;
  town: string | null;
  altitude_m: number | null;
  google_url: string | null;
}

export interface Trip {
  id: string;
  crew_id: string;
  campsite_id: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  nights: number;
  fee: number | null;
  would_return: WouldReturn | null;
  tags: string[];
  memory: string | null;
  temp_min: number | null;
  temp_max: number | null;
  precip_mm: number | null;
  rain_on_leave: boolean | null;
  created_at: string;
}

export interface TripWithCampsite extends Trip {
  campsite: Campsite;
}

export interface VisibleRating {
  user_id: string;
  display_name: string;
  score: number | null; // 還沒揭曉時，別人的分數是 null
  revealed: boolean;
}

export interface TripPhoto {
  id: string;
  trip_id: string;
  storage_path: string;
  taken_at: string | null;
  lat: number | null;
  lng: number | null;
}

export interface Gear {
  id: string;
  crew_id: string;
  name: string;
  category: string | null;
  price: number | null;
  purchase_date: string | null;
  status: GearStatus;
  seasonal: boolean;
  sold_price: number | null;
  sold_date: string | null;
  photo_path: string | null;
  note: string | null;
  owner_id: string | null; // 裝備主人；朋友加入後各自管理自己的裝備
}

export interface CrewMember {
  user_id: string;
  display_name: string;
}

export interface GearUsage extends Gear {
  owner_name: string | null;
  use_count: number;
  last_used: string | null;
  cost_per_use: number | null;
}

export interface WishlistItem {
  crew_id: string;
  campsite_id: string;
  note: string | null;
  campsite: Campsite;
}
