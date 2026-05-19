import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Network,
  TrendingUp,
  Bell,
  List,
  Droplets,
} from 'lucide-react';
import { useScadaStore } from '../../store/scadaStore';

interface NavItem {
  to:    string;
  label: string;
  icon:  React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard',    label: 'Dashboard',     icon: <LayoutDashboard size={18} /> },
  { to: '/process-view', label: 'Process View',  icon: <Network size={18} /> },
  { to: '/trends',       label: 'Trends',        icon: <TrendingUp size={18} /> },
  { to: '/alarms',       label: 'Alarms',        icon: <Bell size={18} /> },
  { to: '/tags',         label: 'Tag Browser',   icon: <List size={18} /> },
];

export default function Sidebar() {
  const unackedCount = useScadaStore(s => s.unackedCount);

  return (
    <aside
      className="flex flex-col w-56 flex-shrink-0 border-r"
      style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      {/* Logo / plant name */}
      <div
        className="flex items-center gap-3 px-5 py-5 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div
          className="flex items-center justify-center w-9 h-9 rounded-lg"
          style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
        >
          <Droplets size={20} />
        </div>
        <div>
          <div className="text-xs font-semibold text-white leading-tight">WTP-01</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Water Treatment</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 space-y-0.5 px-2">
        {NAV_ITEMS.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer select-none ${
                isActive ? 'nav-active' : 'nav-inactive'
              }`
            }
          >
            {icon}
            <span>{label}</span>
            {to === '/alarms' && unackedCount > 0 && (
              <span className="ml-auto bg-red-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full alarm-flash">
                {unackedCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div
        className="px-4 py-3 border-t text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <div>SCADA v1.0.0</div>
        <div>ISA-18.2 Compliant</div>
      </div>
    </aside>
  );
}
