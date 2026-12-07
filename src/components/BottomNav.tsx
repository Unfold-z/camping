import { NavLink } from 'react-router-dom';
import { Icon } from './Icon';

const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');

export function BottomNav() {
  return (
    <nav className="nav" aria-label="主選單">
      <NavLink to="/" end className={cls}><Icon name="map" />地圖</NavLink>
      <NavLink to="/trips" className={cls}><Icon name="book" />紀錄</NavLink>
      <NavLink to="/add" className="add" aria-label="新增紀錄"><Icon name="plus" size={24} stroke={2.6} /></NavLink>
      <NavLink to="/badges" className={cls}><Icon name="badge" />徽章</NavLink>
      <NavLink to="/gear" className={cls}><Icon name="gear" />裝備</NavLink>
    </nav>
  );
}
