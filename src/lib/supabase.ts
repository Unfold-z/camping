import { createClient } from '@supabase/supabase-js';

// GitHub Actions 沒設定 Secrets 時，這兩個值會是空字串（不是 undefined），
// 所以要用 trim 後判斷，並確認網址格式正確，避免整個頁面白掉
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function validUrl(u: string) {
  try {
    return /^https?:$/.test(new URL(u).protocol);
  } catch {
    return false;
  }
}

export const isConfigured = validUrl(url) && key.length > 0;

/** 設定有問題時給畫面顯示用的提示 */
export const configProblem = !url
  ? '沒有讀到 VITE_SUPABASE_URL'
  : !validUrl(url)
    ? `VITE_SUPABASE_URL 格式不對（目前是「${url.slice(0, 40)}」，應該是 https://xxxx.supabase.co）`
    : !key
      ? '沒有讀到 VITE_SUPABASE_ANON_KEY'
      : null;

export const supabase = createClient(isConfigured ? url : 'http://localhost', isConfigured ? key : 'missing-key');
