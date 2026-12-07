-- 露營日記 初始資料結構（多人版）
-- 在 Supabase Dashboard → SQL Editor 整段執行即可

------------------------------------------------------------
-- 0. 列舉型別
------------------------------------------------------------
create type would_return as enum ('yes', 'maybe', 'no');
create type gear_status  as enum ('active', 'idle', 'for_sale', 'sold');
create type gear_mode    as enum ('all_by_default', 'pick_each_time');
create type crew_role    as enum ('owner', 'member');

------------------------------------------------------------
-- 1. 使用者資料（註冊時自動建立）
------------------------------------------------------------
create table profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null default '露營人',
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

------------------------------------------------------------
-- 2. 露營團（情侶、家庭、朋友團）
------------------------------------------------------------
create table crews (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  gear_mode   gear_mode not null default 'all_by_default', -- 每次全帶 / 每次自己勾
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_by  uuid not null references profiles default auth.uid(),
  created_at  timestamptz not null default now()
);

create table crew_members (
  crew_id   uuid references crews on delete cascade,
  user_id   uuid references profiles on delete cascade,
  role      crew_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

-- 建團的人自動成為 owner
create function add_crew_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into crew_members (crew_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end $$;

create trigger on_crew_created
  after insert on crews
  for each row execute function add_crew_owner();

-- RLS 用的判斷函式（security definer 避免 crew_members 自我遞迴）
create function is_crew_member(p_crew uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = p_crew and user_id = auth.uid());
$$;

-- 用邀請碼加入露營團
create function join_crew(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_crew uuid;
begin
  select id into v_crew from crews where invite_code = p_code;
  if v_crew is null then raise exception '邀請碼不存在'; end if;
  insert into crew_members (crew_id, user_id) values (v_crew, auth.uid())
  on conflict do nothing;
  return v_crew;
end $$;

------------------------------------------------------------
-- 3. 營地（所有人共用同一份）
------------------------------------------------------------
create table campsites (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  lat         double precision not null,
  lng         double precision not null,
  county      text,              -- 縣市（前端用縣市界判斷後寫入）
  town        text,              -- 鄉鎮
  altitude_m  integer,
  google_url  text,              -- 從 Google 地圖匯入或貼連結時保留
  created_by  uuid references profiles default auth.uid(),
  created_at  timestamptz not null default now()
);
create index campsites_latlng on campsites (lat, lng);

-- 營地座標固定：建立營地時定好，之後每筆紀錄都用營地的座標
-- 營地彼此距離很近，所以不自動判斷，而是列出附近的營地讓使用者自己選

create function distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 6371000 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- 附近的營地（預設 3 公里內，最近的排前面）
create function nearby_campsites(p_lat double precision, p_lng double precision, p_radius_m integer default 3000)
returns table (id uuid, name text, county text, town text, distance_m double precision)
language sql stable as $$
  select c.id, c.name, c.county, c.town, distance_m(p_lat, p_lng, c.lat, c.lng) as d
  from campsites c
  where c.lat between p_lat - p_radius_m / 111000.0 and p_lat + p_radius_m / 111000.0
    and c.lng between p_lng - p_radius_m / 100000.0 and p_lng + p_radius_m / 100000.0
    and distance_m(p_lat, p_lng, c.lat, c.lng) <= p_radius_m
  order by d
  limit 20;
$$;

-- 用名稱搜尋營地（有位置時依距離排序）
create function search_campsites(p_query text, p_lat double precision default null, p_lng double precision default null)
returns table (id uuid, name text, county text, town text, distance_m double precision)
language sql stable as $$
  select c.id, c.name, c.county, c.town,
         case when p_lat is not null then distance_m(p_lat, p_lng, c.lat, c.lng) end as d
  from campsites c
  where c.name ilike '%' || p_query || '%'
  order by d nulls last, c.name
  limit 20;
$$;

------------------------------------------------------------
-- 4. 露營紀錄
------------------------------------------------------------
create table trips (
  id            uuid primary key default gen_random_uuid(),
  crew_id       uuid not null references crews on delete cascade,
  campsite_id   uuid not null references campsites,
  start_date    date not null,
  end_date      date not null,
  nights        integer generated always as (end_date - start_date) stored,
  fee           integer,                      -- 營位費
  would_return  would_return,
  tags          text[] not null default '{}', -- 廁所乾淨、有雨棚、寵物友善…
  memory        text,                         -- 回憶、心得
  -- 天氣由 Open-Meteo 自動帶入
  temp_min      real,
  temp_max      real,
  precip_mm     real,
  rain_on_leave boolean,                      -- 撤收那天有沒有下雨（徽章用）
  created_by    uuid references profiles default auth.uid(),
  created_at    timestamptz not null default now(),
  check (end_date >= start_date)
);
create index trips_crew on trips (crew_id, start_date desc);

-- 盲評：每人一筆
create table trip_ratings (
  trip_id    uuid references trips on delete cascade,
  user_id    uuid references profiles on delete cascade default auth.uid(),
  score      numeric(2,1) not null check (score between 0.5 and 5),
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

-- 照片
create table trip_photos (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references trips on delete cascade,
  storage_path text not null,       -- Storage bucket「photos」內的路徑
  taken_at     timestamptz,
  lat          double precision,
  lng          double precision,
  uploaded_by  uuid references profiles default auth.uid(),
  created_at   timestamptz not null default now()
);

------------------------------------------------------------
-- 5. 裝備
------------------------------------------------------------
create table gear (
  id            uuid primary key default gen_random_uuid(),
  crew_id       uuid not null references crews on delete cascade,
  name          text not null,
  category      text,              -- 睡眠、炊事、照明、桌椅…
  price         integer,
  purchase_date date,
  status        gear_status not null default 'active',
  seasonal      boolean not null default false, -- 季節性裝備（例如暖爐），不列入閒置警示
  sold_price    integer,
  sold_date     date,
  photo_path    text,
  note          text,
  created_at    timestamptz not null default now()
);

-- 「全帶模式」：記錄這次沒用到的；「每次勾選模式」：記錄這次有用到的
create table trip_gear (
  trip_id uuid references trips on delete cascade,
  gear_id uuid references gear on delete cascade,
  used    boolean not null,
  primary key (trip_id, gear_id)
);

------------------------------------------------------------
-- 6. 想去清單
------------------------------------------------------------
create table wishlist (
  crew_id     uuid references crews on delete cascade,
  campsite_id uuid references campsites on delete cascade,
  note        text,
  added_by    uuid references profiles default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (crew_id, campsite_id)
);

------------------------------------------------------------
-- 7. 計算用的 View
------------------------------------------------------------
-- 裝備使用次數、上次使用、每次成本
create view gear_usage with (security_invoker = true) as
select
  g.*,
  count(t.id) filter (where u.used)            as use_count,
  max(t.start_date) filter (where u.used)      as last_used,
  case when count(t.id) filter (where u.used) > 0
       then round(g.price::numeric / count(t.id) filter (where u.used))
  end                                          as cost_per_use
from gear g
join crews c on c.id = g.crew_id
left join trips t
  on t.crew_id = g.crew_id
 and (g.purchase_date is null or t.start_date >= g.purchase_date)
 and (g.sold_date is null or t.start_date <= g.sold_date)
left join trip_gear tg on tg.trip_id = t.id and tg.gear_id = g.id
cross join lateral (
  select case
    when t.id is null then false
    when c.gear_mode = 'all_by_default' then coalesce(tg.used, true)
    else coalesce(tg.used, false)
  end as used
) u
group by g.id;

-- 盲評：全員都評完才看得到別人的分數
create function trip_ratings_visible(p_trip uuid)
returns table (user_id uuid, display_name text, score numeric, revealed boolean)
language sql stable security definer set search_path = public as $$
  with t as (select crew_id, created_at from trips where id = p_trip),
  allowed as (select is_crew_member((select crew_id from t)) as ok),
  -- 只算紀錄建立當下已經在團裡的人，之後才加入的新團員不會讓舊紀錄的分數又被藏起來
  members as (select count(*) as n from crew_members
              where crew_id = (select crew_id from t) and joined_at <= (select created_at from t)),
  rated as (select count(*) as n from trip_ratings where trip_id = p_trip),
  done as (select (select n from rated) >= (select n from members) as all_in)
  select r.user_id, p.display_name,
         case when (select all_in from done) or r.user_id = auth.uid() then r.score end,
         (select all_in from done)
  from trip_ratings r
  join profiles p on p.id = r.user_id
  where r.trip_id = p_trip and (select ok from allowed);
$$;

------------------------------------------------------------
-- 8. Row Level Security
------------------------------------------------------------
alter table profiles     enable row level security;
alter table crews        enable row level security;
alter table crew_members enable row level security;
alter table campsites    enable row level security;
alter table trips        enable row level security;
alter table trip_ratings enable row level security;
alter table trip_photos  enable row level security;
alter table gear         enable row level security;
alter table trip_gear    enable row level security;
alter table wishlist     enable row level security;

-- profiles：登入者都能看名字，只能改自己的
create policy "read profiles"  on profiles for select to authenticated using (true);
create policy "update self"    on profiles for update to authenticated using (id = auth.uid());

-- crews
create policy "members read crew"  on crews for select to authenticated using (is_crew_member(id));
create policy "create crew"        on crews for insert to authenticated with check (created_by = auth.uid());
create policy "owner update crew"  on crews for update to authenticated
  using (exists (select 1 from crew_members m where m.crew_id = id and m.user_id = auth.uid() and m.role = 'owner'));

-- crew_members
create policy "members read members" on crew_members for select to authenticated using (is_crew_member(crew_id));
create policy "leave crew"           on crew_members for delete to authenticated using (user_id = auth.uid());

-- campsites：共用資料，登入者都能讀、能新增；只有建立者能修改
create policy "read campsites"   on campsites for select to authenticated using (true);
create policy "add campsites"    on campsites for insert to authenticated with check (created_by = auth.uid());
create policy "edit own campsite" on campsites for update to authenticated using (created_by = auth.uid());

-- trips / gear / wishlist：只有團員能存取
create policy "crew trips"    on trips    for all to authenticated using (is_crew_member(crew_id)) with check (is_crew_member(crew_id));
create policy "crew gear"     on gear     for all to authenticated using (is_crew_member(crew_id)) with check (is_crew_member(crew_id));
create policy "crew wishlist" on wishlist for all to authenticated using (is_crew_member(crew_id)) with check (is_crew_member(crew_id));

-- trip_gear / trip_photos：透過 trip 判斷
create policy "crew trip_gear" on trip_gear for all to authenticated
  using (is_crew_member((select crew_id from trips where id = trip_id)))
  with check (is_crew_member((select crew_id from trips where id = trip_id)));
create policy "crew photos" on trip_photos for all to authenticated
  using (is_crew_member((select crew_id from trips where id = trip_id)))
  with check (is_crew_member((select crew_id from trips where id = trip_id)));

-- trip_ratings：直接查表只能看到自己的（別人的分數走 trip_ratings_visible）
create policy "own rating read"  on trip_ratings for select to authenticated using (user_id = auth.uid());
create policy "own rating write" on trip_ratings for insert to authenticated
  with check (user_id = auth.uid() and is_crew_member((select crew_id from trips where id = trip_id)));
create policy "own rating edit"  on trip_ratings for update to authenticated using (user_id = auth.uid());

------------------------------------------------------------
-- 9. 照片 Storage（路徑格式：<crew_id>/<trip_id>/<檔名>）
------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
on conflict do nothing;

create policy "crew read photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and is_crew_member(((storage.foldername(name))[1])::uuid));
create policy "crew upload photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and is_crew_member(((storage.foldername(name))[1])::uuid));
create policy "crew delete photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and is_crew_member(((storage.foldername(name))[1])::uuid));
