import { useState } from 'react';
import { createGear, listGearUsage } from '../lib/api';
import { useCrew, useSession } from '../lib/session';
import { useAsync } from '../lib/useAsync';
import type { GearUsage } from '../lib/types';
import { Icon } from '../components/Icon';

type Filter = 'all' | 'common' | 'idle' | 'sold';
type Owner = 'mine' | 'everyone';
const IDLE_DAYS = 180;

function daysSince(date: string | null) {
  if (!date) return Infinity;
  return (Date.now() - new Date(date + 'T00:00:00').getTime()) / 86400000;
}

function isIdle(g: GearUsage) {
  return g.status !== 'sold' && !g.seasonal && daysSince(g.last_used ?? g.purchase_date) > IDLE_DAYS;
}

export function GearPage() {
  const crew = useCrew();
  const { session } = useSession();
  const me = session?.user.id;
  const { data: rows, error, reload } = useAsync(() => listGearUsage(crew.id), [crew.id]);
  const [filter, setFilter] = useState<Filter>('all');
  const [owner, setOwner] = useState<Owner>('mine');
  const owners = new Set((rows ?? []).map((g) => g.owner_id));
  const data = rows?.filter((g) => owner === 'everyone' || g.owner_id === me) ?? null;
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', category: '', price: '', purchase_date: '' });

  const list = (data ?? []).filter((g) => {
    if (filter === 'sold') return g.status === 'sold';
    if (g.status === 'sold') return false;
    if (filter === 'idle') return isIdle(g);
    if (filter === 'common') return !isIdle(g);
    return true;
  });
  const total = (data ?? []).reduce((s, g) => s + (g.price ?? 0), 0);
  const recovered = (data ?? []).reduce((s, g) => s + (g.sold_price ?? 0), 0);
  const idleCount = (data ?? []).filter(isIdle).length;

  const add = async () => {
    await createGear({
      crew_id: crew.id, name: form.name,
      category: form.category || null,
      price: form.price ? Number(form.price) : null,
      purchase_date: form.purchase_date || null,
    });
    setForm({ name: '', category: '', price: '', purchase_date: '' });
    setAdding(false);
    reload();
  };

  return (
    <div className="screen">
      <div className="between">
        <h1>裝備庫</h1>
        <button className="icon-btn" aria-label="新增裝備" onClick={() => setAdding(!adding)}><Icon name={adding ? 'close' : 'plus'} size={20} stroke={2.4} /></button>
      </div>

      {adding && (
        <div className="card">
          <label className="field">名稱<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="grid2">
            <label className="field">分類<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="睡眠、炊事…" /></label>
            <label className="field">價格<input inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          </div>
          <label className="field">購買日期（之後的露營才會算使用次數）<input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} /></label>
          <button className="btn green" disabled={!form.name} onClick={add}>加入裝備庫</button>
        </div>
      )}

      {owners.size > 1 && (
        <div className="segment" style={{ alignSelf: 'flex-start' }}>
          <button className={owner === 'mine' ? 'on' : ''} onClick={() => setOwner('mine')}>我的</button>
          <button className={owner === 'everyone' ? 'on' : ''} onClick={() => setOwner('everyone')}>全部團員</button>
        </div>
      )}

      <div className="card dark">
        <div className="grid3">
          <div><div className="small" style={{ color: 'var(--nav-muted)' }}>總投入</div><div className="num" style={{ fontSize: 20 }}>${total.toLocaleString()}</div></div>
          <div><div className="small" style={{ color: 'var(--nav-muted)' }}>賣掉回收</div><div className="num" style={{ fontSize: 20 }}>${recovered.toLocaleString()}</div></div>
          <div><div className="small" style={{ color: 'var(--nav-muted)' }}>半年沒用</div><div className="num" style={{ fontSize: 20, color: 'var(--sun)' }}>{idleCount} 件</div></div>
        </div>
        <span className="small" style={{ color: 'var(--nav-muted)' }}>使用次數由營地紀錄自動計算</span>
      </div>

      <div className="chips">
        {([['all', '全部'], ['common', '常用'], ['idle', '閒置'], ['sold', '已賣']] as const).map(([k, label]) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      {error && <div className="error">{error}</div>}
      {list.length > 0 && (
        <div className="list">
          {list.map((g) => (
            <div key={g.id} className="list-row">
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <strong>{g.name}</strong>
                <span className="small muted">{owner === 'everyone' && g.owner_name ? `${g.owner_name}・` : ''}{g.price != null ? `$${g.price.toLocaleString()}` : ''}{g.last_used ? `・上次 ${g.last_used.replaceAll('-', '/')}` : '・還沒用過'}</span>
              </div>
              {isIdle(g) && <span className="tag" style={{ background: 'var(--coral)' }}>考慮賣</span>}
              {g.seasonal && <span className="tag" style={{ background: 'var(--sky-soft)', color: 'var(--sky-ink)' }}>季節</span>}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: 64 }}>
                <span className="num">{g.cost_per_use != null ? `$${g.cost_per_use.toLocaleString()}` : '–'}</span>
                <span className="small muted">{g.use_count} 次</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {data?.length === 0 && <p className="muted">還沒有裝備，按右上角的 + 新增。</p>}
    </div>
  );
}
