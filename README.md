# 露營日記

記錄每一次露營：制霸地圖、營地回憶、兩人盲評、徽章、裝備每次使用成本。

技術：React + TypeScript（Vite）、Supabase（Postgres、Auth、Storage、RLS）、Leaflet + 國土測繪中心電子地圖、OpenStreetMap（Nominatim）反查縣市、Open-Meteo 天氣與海拔。

## 專案結構

```
src/
  domain/      純計算邏輯（距離、縣市解析、徽章、天氣、日期）← 之後做 Expo App 直接沿用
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
2. SQL Editor → 依序貼上 `supabase/migrations/` 裡的 0001～0004 依序各執行一次
3. Authentication → URL Configuration：
   - Site URL 填 `https://<你的帳號>.github.io/camping/`
   - Redirect URLs 加上同一個網址，以及本機開發的 `http://localhost:5173/camping/`
4. Authentication → Sign In / Providers → Email：關掉 **Confirm email**（註冊後直接登入，不用收驗證信）
5. Authentication → Email Templates → **Magic Link**：內文加上 `驗證碼：{{ .Token }}`（忘記密碼時用驗證碼登入）
6. 專案頁上方的 **Connect**，記下 Project URL 和 publishable key（`sb_publishable_` 開頭）

### 2. 本機開發

```bash
npm install
cp .env.example .env.local   # 填入 URL 和 anon key
npm run dev                  # 打開 http://localhost:5173/camping/
npm test                     # 跑領域邏輯測試
```

手機要測試定位、選照片的話，同一個 Wi-Fi 下執行 `npm run dev -- --host`，用手機開終端機顯示的網址。
（iPhone 的定位需要 HTTPS，正式測試建議直接用 GitHub Pages 的網址。）

### 3.（選用）Google 地圖搜尋營地

沒設定時，搜尋營地會用 OpenStreetMap（免費但營地資料比較少）。要改用 Google 地圖：

1. [Google Cloud Console](https://console.cloud.google.com/) 建立專案，綁定帳單帳戶（Text Search Pro 每月前 5,000 次免費，兩三個人用不會超過）
2. APIs & Services → Library → 啟用 **Places API (New)**
3. Credentials → Create credentials → API key，然後編輯這把金鑰：
   - Application restrictions：**Websites**，加入 `https://unfold-z.github.io/*` 和 `http://localhost:5173/*`
   - API restrictions：只勾 **Places API (New)**
4. 在 GitHub Secrets 新增 `VITE_GOOGLE_MAPS_KEY`，重新部署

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
| 營地共用、座標固定 | `campsites` 所有人共用一份，座標在建立時就固定。新增紀錄時先找記錄過的營地（名稱或附近），找不到再用 Google 地圖搜尋，或自己在地圖上點位置 |
| 縣市判斷 | 新增營地時呼叫一次 OpenStreetMap Nominatim 反查縣市鄉鎮，存進營地資料；之後不再查詢 |
| 裝備連動 | 預設「每次全帶」，`trip_gear` 只記例外；`gear_usage` View 自動算次數、上次使用、每次成本 |
| 盲評 | 直接查表只看得到自己的分數；`trip_ratings_visible()` 在團員都評完後才揭曉 |
| 制霸地圖 | 依營地的縣市欄位，在 22 縣市格子上色，不需要縣市界圖資 |
| 徽章 | 不存資料庫，由 `src/domain/badges.ts` 依紀錄即時計算 |

## 下一步

- [ ] 想去清單：匯入 Google 地圖清單、貼 Google 地圖連結新增
- [ ] 營地編輯（名稱、營位費、標籤）
- [ ] 年度回顧頁
- [ ] PWA 圖示與離線快取
- [ ] 第二階段：Expo App（沿用 `src/domain` 與 `src/lib/types.ts`）
