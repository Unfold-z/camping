-- 修正 1：新的 Supabase 專案不會自動把資料表權限開給登入使用者，要明確 grant
-- （出現 "permission denied for table ..." 就是這個原因）
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- 之後新增的資料表、函式也自動開權限
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- 修正 2：建立露營團時，建立者要能馬上讀到剛建的團
-- （團長身分是在新增之後才由 trigger 補上，原本的政策會擋掉回傳結果）
drop policy if exists "members read crew" on crews;
create policy "members read crew" on crews for select to authenticated
  using (is_crew_member(id) or created_by = auth.uid());
