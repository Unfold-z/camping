import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { Icon } from '../components/Icon';

type Mode = 'login' | 'signup' | 'code';

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'Email 或密碼錯誤',
  'User already registered': '這個 Email 已經註冊過，請直接登入',
  'Email not confirmed': '這個帳號還沒驗證 Email（可以到 Supabase 關掉 Email 驗證，見 README）',
  'Token has expired or is invalid': '驗證碼錯誤或已過期',
};

function zh(msg: string) {
  if (msg.includes('Password should be at least')) return '密碼至少要 6 個字';
  return ERRORS[msg] ?? msg;
}

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (fn: () => Promise<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setError(zh(error.message));
    return !error;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await run(() => supabase.auth.signInWithPassword({ email, password }));
    } else if (mode === 'signup') {
      const ok = await run(() =>
        supabase.auth.signUp({ email, password, options: { data: { display_name: name.trim() || undefined } } }),
      );
      // 有開 Email 驗證時，Supabase 不會直接登入
      if (ok) {
        const { data } = await supabase.auth.getSession();
        if (!data.session) setInfo('註冊成功，請到信箱點驗證信後再登入');
      }
    } else if (!codeSent) {
      const ok = await run(() => supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }));
      if (ok) setCodeSent(true);
    } else {
      await run(() => supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' }));
    }
  };

  const switchTo = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
    setCodeSent(false);
  };

  return (
    <form className="screen" onSubmit={submit} style={{ justifyContent: 'center' }}>
      <div className="row" style={{ gap: 12 }}>
        <span className="icon-btn" style={{ background: 'var(--sun)' }}><Icon name="tent" size={24} /></span>
        <h1>露營日記</h1>
      </div>
      <p className="muted">記錄每一次露營，集滿台灣地圖。</p>

      {mode !== 'code' && (
        <div className="segment" style={{ alignSelf: 'flex-start' }}>
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => switchTo('login')}>登入</button>
          <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => switchTo('signup')}>註冊</button>
        </div>
      )}

      {mode === 'signup' && (
        <label className="field">暱稱（團員會看到）
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：阿展" />
        </label>
      )}

      <label className="field">Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>

      {mode !== 'code' && (
        <label className="field">密碼
          <input type="password" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 6 個字" />
        </label>
      )}

      {mode === 'code' && codeSent && (
        <label className="field">信箱收到的驗證碼
          <input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)}
            style={{ fontFamily: 'var(--num)', fontSize: 22, letterSpacing: 4 }} />
        </label>
      )}

      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? '處理中…' : mode === 'login' ? '登入' : mode === 'signup' ? '註冊並登入' : codeSent ? '驗證並登入' : '寄驗證碼給我'}
      </button>

      {info && <div className="notice">{info}</div>}
      {error && <div className="error">{error}</div>}

      <button type="button" className="chip" style={{ alignSelf: 'center', background: 'transparent', color: 'var(--muted)' }}
        onClick={() => switchTo(mode === 'code' ? 'login' : 'code')}>
        {mode === 'code' ? '改用密碼登入' : '忘記密碼？用 Email 驗證碼登入'}
      </button>
    </form>
  );
}
