-- 讓朋友加入後，各自管理自己的裝備；每次露營記錄「誰有來」

------------------------------------------------------------
-- 1. 裝備有主人
------------------------------------------------------------
alter table gear add column owner_id uuid references profiles on delete set null default auth.uid();

-- 已經存在的裝備（例如 seed_gear.sql 匯入的）先歸給建團的人
update gear g set owner_id = c.created_by from crews c where c.id = g.crew_id and g.owner_id is null;

-- 權限：團員都看得到；只有主人能新增、修改、刪除自己的裝備
drop policy if exists "crew gear" on gear;
create policy "crew read gear"   on gear for select to authenticated using (is_crew_member(crew_id));
create policy "add own gear"     on gear for insert to authenticated with check (is_crew_member(crew_id) and owner_id = auth.uid());
create policy "edit own gear"    on gear for update to authenticated using (owner_id = auth.uid());
create policy "delete own gear"  on gear for delete to authenticated using (owner_id = auth.uid());

------------------------------------------------------------
-- 2. 這次誰有來
------------------------------------------------------------
create table trip_members (
  trip_id uuid references trips on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (trip_id, user_id)
);
alter table trip_members enable row level security;
grant select, insert, update, delete on trip_members to authenticated;

create policy "crew trip_members" on trip_members for all to authenticated
  using (is_crew_member((select crew_id from trips where id = trip_id)))
  with check (is_crew_member((select crew_id from trips where id = trip_id)));

-- 判斷某人有沒有參加某次露營：沒記錄參加者的舊資料，視為全團都有去
create function attended(p_trip uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from trip_members where trip_id = p_trip)
      or exists (select 1 from trip_members where trip_id = p_trip and user_id = p_user);
$$;
grant execute on function attended(uuid, uuid) to authenticated;

------------------------------------------------------------
-- 3. 裝備使用次數：只算主人有參加的那幾次
------------------------------------------------------------
drop view if exists gear_usage;
create view gear_usage with (security_invoker = true) as
select
  g.*,
  p.display_name                               as owner_name,
  count(t.id) filter (where u.used)            as use_count,
  max(t.start_date) filter (where u.used)      as last_used,
  case when count(t.id) filter (where u.used) > 0
       then round(g.price::numeric / count(t.id) filter (where u.used))
  end                                          as cost_per_use
from gear g
join crews c on c.id = g.crew_id
left join profiles p on p.id = g.owner_id
left join trips t
  on t.crew_id = g.crew_id
 and (g.purchase_date is null or t.start_date >= g.purchase_date)
 and (g.sold_date is null or t.start_date <= g.sold_date)
 and (g.owner_id is null or attended(t.id, g.owner_id))
left join trip_gear tg on tg.trip_id = t.id and tg.gear_id = g.id
cross join lateral (
  select case
    when t.id is null then false
    when c.gear_mode = 'all_by_default' then coalesce(tg.used, true)
    else coalesce(tg.used, false)
  end as used
) u
group by g.id, p.display_name;
grant select on gear_usage to authenticated;

------------------------------------------------------------
-- 4. 盲評：有記錄參加者時，等「有來的人」都評完就揭曉
------------------------------------------------------------
create or replace function trip_ratings_visible(p_trip uuid)
returns table (user_id uuid, display_name text, score numeric, revealed boolean)
language sql stable security definer set search_path = public as $$
  with t as (select crew_id, created_at from trips where id = p_trip),
  allowed as (select is_crew_member((select crew_id from t)) as ok),
  expected as (
    select case
      when exists (select 1 from trip_members where trip_id = p_trip)
        then (select count(*) from trip_members where trip_id = p_trip)
      else (select count(*) from crew_members
            where crew_id = (select crew_id from t) and joined_at <= (select created_at from t))
    end as n
  ),
  rated as (select count(*) as n from trip_ratings where trip_id = p_trip),
  done as (select (select n from rated) >= (select n from expected) as all_in)
  select r.user_id, p.display_name,
         case when (select all_in from done) or r.user_id = auth.uid() then r.score end,
         (select all_in from done)
  from trip_ratings r
  join profiles p on p.id = r.user_id
  where r.trip_id = p_trip and (select ok from allowed);
$$;
