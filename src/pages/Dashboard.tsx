import { useState, useEffect } from 'react';
import { TrendingUp, Coins, ShoppingBag, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency, formatWeight } from '../lib/utils';
import { useSettings } from '../contexts/SettingsContext';

interface Stats {
  activeDebts: { count: number; weight: number; amount: number };
  todaySales: { count: number; total: number };
  monthSales: { total: number };
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const { settings } = useSettings();
  const navigate = useNavigate();

  useEffect(() => {
    window.api.dashboard.stats().then(setStats);
  }, []);

  const cur = settings.currency;

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <StatCard
            label="Active Gold Loans"
            value={stats?.activeDebts.count.toString() ?? '—'}
            sub={stats ? `${formatWeight(stats.activeDebts.weight)} pledged` : ''}
            icon={<Coins size={20} className="text-gold-500" />}
            color="gold"
            onClick={() => navigate('/debt')}
          />
          <StatCard
            label="Today's Sales"
            value={stats ? formatCurrency(stats.todaySales.total, cur) : '—'}
            sub={stats ? `${stats.todaySales.count} transaction${stats.todaySales.count !== 1 ? 's' : ''}` : ''}
            icon={<ShoppingBag size={20} className="text-gray-600" />}
            onClick={() => navigate('/sales')}
          />
          <StatCard
            label="This Month"
            value={stats ? formatCurrency(stats.monthSales.total, cur) : '—'}
            sub="Total revenue"
            icon={<TrendingUp size={20} className="text-gray-600" />}
            onClick={() => navigate('/sales')}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuickAction
            title="New Gold Loan"
            desc="Record a new customer gold pledge"
            onClick={() => navigate('/debt')}
          />
          <QuickAction
            title="Record Sale"
            desc="Log a new jewellery sale"
            onClick={() => navigate('/sales')}
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, color, onClick }: {
  label: string; value: string; sub: string; icon: React.ReactNode; color?: string; onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`card p-5 cursor-pointer hover:shadow-md transition-shadow ${color === 'gold' ? 'border-gold-100' : ''}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color === 'gold' ? 'bg-gold-50' : 'bg-gray-50'}`}>
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm font-medium text-gray-600 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function QuickAction({ title, desc, onClick }: { title: string; desc: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="card p-5 text-left hover:shadow-md transition-shadow flex items-center justify-between group w-full"
    >
      <div>
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
      </div>
      <ArrowRight size={16} className="text-gray-300 group-hover:text-gray-600 transition-colors" />
    </button>
  );
}
