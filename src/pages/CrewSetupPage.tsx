import { useState } from 'react';
import { createCrew, joinCrew } from '../lib/api';
import { useSession } from '../lib/session';

/** 第一次登入：建立露營團，或用邀請碼加入另一半／朋友的團 */
export function CrewSetupPage() {
  const { reloadCrews, setCrewId } = useSession();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    try {
      const id = await fn();
      setCrewId(id);
      await reloadCrews();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      <h1>先建立你的露營團</h1>
      <p className="muted">情侶、家庭或朋友團都可以。團員會共用營地紀錄、裝備和徽章。</p>

      <div className="card">
        <label className="field">露營團名稱
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：我們家" />
        </label>
        <button className="btn green" disabled={!name || busy} onClick={() => run(async () => (await createCrew(name)).id)}>建立</button>
      </div>

      <div className="card">
        <label className="field">已經有人建好了？輸入邀請碼
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="8 碼邀請碼" />
        </label>
        <button className="btn ghost" style={{ border: '2px solid var(--line)' }} disabled={!code || busy} onClick={() => run(() => joinCrew(code))}>加入</button>
      </div>

      {error && <div className="error">{error}</div>}
    </div>
  );
}
