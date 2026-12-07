# 露營日記

記錄每一次露營：制霸地圖、營地回憶、兩人盲評、徽章、裝備每次使用成本。

技術：React + TypeScript（Vite）、Supabase（Postgres、Auth、Storage、RLS）、Leaflet + 國土測繪中心電子地圖、Open-Meteo 天氣。

## 專案結構

```
src/
  domain/      純計算邏輯（距離、營地辨識、縣市判斷、徽章、照片 EXIF、天氣）← 之後做 Expo App 直接沿用
  lib/         Supabase 存取（api.ts）、資料型別（types.ts）、登入狀態
  pages/       各畫面：地圖、紀錄列表、紀錄內頁、新增、徽章、裝備庫
  components/  導覽列、圖示、星星評分
supabase/
  migrations/0001_init.sql   資料表、RLS、View、函式
  seed_gear.sql              你們現有的裝備（從分帳紀錄整理）
```

## 第一次設定

### 1. Supabase

1. 到 [supabase.com](https://supabase.com) 開一個新專案（跟記帳的分開）
2. SQL Editor → 貼上 `supabase/migrations/0001_init.sql` 整段執行
3. Authentication → URL Configuration：
   - Site URL 填 `https://<你的帳號>.github.io/camping/`
   - Redirect URLs 加上同一個網址，以及本機開發的 `http://localhost:5173/camping/`
4. Project Settings → API，記下 Project URL 和 anon key

### 2. 本機開發

```bash
npm install
cp .env.example .env.local   # 填入 URL 和 anon key
npm run dev                  # 打開 http://localhost:5173/camping/
npm test                     # 跑領域邏輯測試
```

手機要測試定位、選照片的話，同一個 Wi-Fi 下執行 `npm run dev -- --host`，用手機開終端機顯示的網址。
（iPhone 的定位需要 HTTPS，正式測試建議直接用 GitHub Pages 的網址。）

### 3. 縣市界資料（制霸地圖用）

1. 到政府資料開放平臺下載國土測繪中心的「直轄市、縣市界線」（SHP 檔）
2. 用 [mapshaper.org](https://mapshaper.org) 開啟 → 右上 Simplify 簡化到 5% 左右 → Console 輸入 `-proj wgs84` → Export 選 GeoJSON
3. 存成 `public/data/counties.geojson`

欄位名稱需要是 `COUNTYNAME`（國土測繪中心的檔案預設就是）。沒有這個檔案時 App 仍可使用，只是不會自動判斷縣市。

### 4. 部署到 GitHub Pages

1. 在 GitHub 建立 `camping` repo 並推上去
2. Settings → Secrets and variables → Actions，新增 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`
3. Settings → Pages → Source 選 **GitHub Actions**
4. 之後推到 `main` 就會自動測試、建置、部署

anon key 本來就會公開在前端，資料安全靠的是 RLS（只有團員看得到自己團的紀錄）。

### 5. 放入現有裝備

登入、建立露營團後，在「紀錄」頁下方可以看到邀請碼。把 `supabase/seed_gear.sql` 裡的 `你的邀請碼` 換掉，在 SQL Editor 執行。

## 資料設計重點

| 規則 | 怎麼做 |
|---|---|
| 多人共用 | 一切掛在「露營團」底下，用邀請碼加入 |
| 營地共用 | `campsites` 所有人共用一份，300 公尺內視為同一個營地（`nearby_campsites`） |
| 裝備連動 | 預設「每次全帶」，`trip_gear` 只記例外；`gear_usage` View 自動算次數、上次使用、每次成本 |
| 盲評 | 直接查表只看得到自己的分數；`trip_ratings_visible()` 在團員都評完後才揭曉 |
| 徽章 | 不存資料庫，由 `src/domain/badges.ts` 依紀錄即時計算 |
| 照片 | Storage 私有 bucket `photos`，路徑 `<團 id>/<紀錄 id>/檔名`，只有團員能讀 |

## 下一步

- [ ] 想去清單：匯入 Google 地圖清單、貼 Google 地圖連結新增
- [ ] 營地編輯（名稱、營位費、標籤）
- [ ] 年度回顧頁
- [ ] PWA 圖示與離線快取
- [ ] 第二階段：Expo App（沿用 `src/domain` 與 `src/lib/types.ts`）
