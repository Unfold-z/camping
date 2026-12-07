import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { Icon } from '../components/Icon';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) setError(error.message);
    else setSent(true);
  };

  return (
    <form className="screen" onSubmit={submit} style={{ justifyContent: 'center' }}>
      <div className="row" style={{ gap: 12 }}>
        <span className="icon-btn" style={{ background: 'var(--sun)' }}><Icon name="tent" size={24} /></span>
        <h1>露營日記</h1>
      </div>
      <p className="muted">記錄每一次露營，集滿台灣地圖。</p>
      {sent ? (
        <div className="notice">登入連結已寄到 {email}，到信箱點開就能登入。</div>
      ) : (
        <>
          <label className="field">Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <button className="btn primary" type="submit">寄登入連結給我</button>
        </>
      )}
      {error && <div className="error">{error}</div>}
    </form>
  );
}
