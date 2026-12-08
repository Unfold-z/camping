import { HashRouter, Route, Routes } from 'react-router-dom';
import { useSession } from './lib/session';
import { configProblem, isConfigured } from './lib/supabase';
import { BottomNav } from './components/BottomNav';
import { LoginPage } from './pages/LoginPage';
import { CrewSetupPage } from './pages/CrewSetupPage';
import { MapPage } from './pages/MapPage';
import { TripsPage } from './pages/TripsPage';
import { TripPage } from './pages/TripPage';
import { AddTripPage } from './pages/AddTripPage';
import { BadgesPage } from './pages/BadgesPage';
import { GearPage } from './pages/GearPage';

export function App() {
  const { session, loading, crew } = useSession();

  if (!isConfigured) {
    return (
      <div className="screen">
        <h1>還沒設定 Supabase</h1>
        <div className="error">{configProblem}</div>
        <p className="muted">到 GitHub repo 的 Settings → Secrets and variables → Actions，確認兩個 Secret 名稱完全一致：VITE_SUPABASE_URL、VITE_SUPABASE_ANON_KEY，再重新部署。</p>
        <p className="muted small">本機開發則是把 .env.example 複製成 .env.local 後填入。</p>
      </div>
    );
  }
  if (loading) return <div className="screen muted">載入中…</div>;
  if (!session) return <LoginPage />;
  if (!crew) return <CrewSetupPage />;

  // GitHub Pages 不支援前端路由重寫，所以用 HashRouter（網址會是 /#/trips）
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/trips" element={<TripsPage />} />
        <Route path="/trip/:id" element={<TripPage />} />
        <Route path="/add" element={<AddTripPage />} />
        <Route path="/badges" element={<BadgesPage />} />
        <Route path="/gear" element={<GearPage />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  );
}
