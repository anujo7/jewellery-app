import { NavLink } from 'react-router-dom';
import { LayoutDashboard, BookOpen, ShoppingBag, Settings, Gem, BarChart3 } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/debt', label: 'Gold Loans', icon: BookOpen },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/sales', label: 'Sales', icon: ShoppingBag },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const { settings } = useSettings();

  return (
    <aside className="w-56 shrink-0 h-screen bg-white border-r border-gray-100 flex flex-col">
      <div className="px-5 py-5 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gold-500 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
            <Gem size={17} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="shop-name text-base text-gray-900 truncate">{settings.shop_name}</p>
            <p className="text-xs text-gray-400">Jewellery Manager</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-gray-100">
        <p className="text-xs text-gray-400">v1.0.0</p>
      </div>
    </aside>
  );
}
