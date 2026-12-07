import { HashRouter, Route, Routes } from 'react-router-dom';
import { useSession } from './lib/session';
import { isConfigured } from './lib/supabase';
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
        <p className="muted">把 .env.example 複製成 .env.local，填入 Supabase 的 URL 與 anon key。</p>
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
