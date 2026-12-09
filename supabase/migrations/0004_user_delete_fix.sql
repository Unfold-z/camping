-- 修正：刪除使用者時出現 "Database error deleting user"
-- 原因是營地、紀錄、露營團的「建立者」欄位擋住刪除；改成刪人時把建立者清空，資料保留

alter table crews alter column created_by drop not null;

alter table crews       drop constraint crews_created_by_fkey,
  add constraint crews_created_by_fkey       foreign key (created_by)  references profiles on delete set null;
alter table campsites   drop constraint campsites_created_by_fkey,
  add constraint campsites_created_by_fkey   foreign key (created_by)  references profiles on delete set null;
alter table trips       drop constraint trips_created_by_fkey,
  add constraint trips_created_by_fkey       foreign key (created_by)  references profiles on delete set null;
alter table trip_photos drop constraint trip_photos_uploaded_by_fkey,
  add constraint trip_photos_uploaded_by_fkey foreign key (uploaded_by) references profiles on delete set null;
alter table wishlist    drop constraint wishlist_added_by_fkey,
  add constraint wishlist_added_by_fkey      foreign key (added_by)    references profiles on delete set null;
