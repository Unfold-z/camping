-- 把你們現有的露營裝備放進裝備庫（資料來自分帳紀錄）
-- 先在 App 建好露營團，把下面的 '你的邀請碼' 換成 App 紀錄頁下方顯示的邀請碼再執行

with c as (select id from crews where invite_code = '你的邀請碼')
insert into gear (crew_id, name, category, price, purchase_date, seasonal)
select c.id, g.name, g.category, g.price, g.purchase_date::date, g.seasonal
from c, (values
  ('帳篷＋地布',        '睡眠',     17000, '2025-12-18', false),
  ('行軍床',            '睡眠',      4740, '2025-12-18', false),
  ('桌板・營釘・椅子・營燈組', '桌椅照明', 12210, '2025-12-18', false),
  ('IGT 爐',            '炊事',      3000, '2025-12-18', false),
  ('Marshall 喇叭',     '電器',      2800, '2025-12-18', false),
  ('煤油暖爐',          '保暖',      8400, '2026-01-02', true),
  ('營柱＋頂布架',      '遮蔽',      5220, '2026-02-03', false),
  ('燈串・掛鉤',        '照明',      1218, '2026-01-08', false),
  ('露營烤盤',          '炊事',       564, '2025-01-06', false),
  ('露營鍋具',          '炊事',       614, '2025-01-06', false)
) as g(name, category, price, purchase_date, seasonal);
