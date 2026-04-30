import { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, TrendingUp, Coins, Wallet, AlertCircle, CheckCircle } from 'lucide-react';
import { DebtRecord, Repayment } from '../types/electron';
import { formatCurrency, formatDate, computeLedger } from '../lib/utils';
import { useSettings } from '../contexts/SettingsContext';

interface LoanWithLedger {
  record: DebtRecord;
  ledger: ReturnType<typeof computeLedger>;
}

export default function Insights() {
  const { settings } = useSettings();
  const [loans, setLoans] = useState<LoanWithLedger[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const recs = await window.api.debt.getAll();
    const withLedgers: LoanWithLedger[] = await Promise.all(
      recs.map(async (r) => {
        const reps: Repayment[] = await window.api.repayments.getByDebtId(r.id);
        return { record: r, ledger: computeLedger(r, reps) };
      })
    );
    setLoans(withLedgers);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Aggregated insights ──
  const insights = useMemo(() => {
    const totalPrincipalGiven = loans.reduce((s, l) => s + l.record.amount_given, 0);
    const outstandingPrincipal = loans.reduce((s, l) => s + l.ledger.currentPrincipal, 0);
    const principalRecovered = loans.reduce((s, l) => s + l.ledger.totalPrincipalPaid, 0);
    const interestEarned = loans.reduce((s, l) => s + l.ledger.totalInterestPaid, 0);
    const interestPending = loans.reduce((s, l) => s + l.ledger.currentInterest, 0);
    const totalInterestAccrued = loans.reduce((s, l) => s + l.ledger.totalInterestAccrued, 0);
    const totalReceivable = loans.reduce((s, l) => s + l.ledger.currentTotalDue, 0);
    const activeCount = loans.filter(l => l.ledger.currentTotalDue > 0.01).length;
    const settledCount = loans.length - activeCount;

    return {
      totalPrincipalGiven, outstandingPrincipal, principalRecovered,
      interestEarned, interestPending, totalInterestAccrued,
      totalReceivable, activeCount, settledCount,
      totalLoans: loans.length,
    };
  }, [loans]);

  // ── Filtered loans by search ──
  const filtered = useMemo(() => {
    if (!search.trim()) return loans;
    const s = search.toLowerCase();
    return loans.filter(({ record: r }) =>
      r.customer_first_name.toLowerCase().includes(s) ||
      r.customer_last_name.toLowerCase().includes(s) ||
      (r.customer_name || '').toLowerCase().includes(s) ||
      (r.customer_phone || '').includes(s) ||
      (r.customer_address || '').toLowerCase().includes(s) ||
      r.item_description.toLowerCase().includes(s)
    );
  }, [loans, search]);

  const cur = settings.currency;

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Insights</h1>
          <p className="text-sm text-gray-500 mt-1">Overall view of your gold loan book</p>
        </div>

        {loading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : (
          <>
            {/* ── Top metrics ── */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <MetricCard
                label="Total Principal Given"
                value={formatCurrency(insights.totalPrincipalGiven, cur)}
                sub={`${insights.totalLoans} loan${insights.totalLoans !== 1 ? 's' : ''} total`}
                icon={<Coins size={18} className="text-gold-500" />}
                color="gold"
              />
              <MetricCard
                label="Outstanding Principal"
                value={formatCurrency(insights.outstandingPrincipal, cur)}
                sub={`${insights.activeCount} active`}
                icon={<Wallet size={18} className="text-blue-500" />}
                color="blue"
              />
              <MetricCard
                label="Interest Pending"
                value={formatCurrency(insights.interestPending, cur)}
                sub="Yet to be collected"
                icon={<AlertCircle size={18} className="text-amber-500" />}
                color="amber"
              />
              <MetricCard
                label="Total Receivable"
                value={formatCurrency(insights.totalReceivable, cur)}
                sub="Principal + Interest"
                icon={<TrendingUp size={18} className="text-gray-700" />}
              />
            </div>

            {/* ── Secondary metrics ── */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
              <MetricCard
                label="Principal Recovered"
                value={formatCurrency(insights.principalRecovered, cur)}
                sub="Already returned"
                icon={<CheckCircle size={18} className="text-green-500" />}
                color="green"
              />
              <MetricCard
                label="Interest Earned"
                value={formatCurrency(insights.interestEarned, cur)}
                sub="Already collected"
                icon={<TrendingUp size={18} className="text-green-500" />}
                color="green"
              />
              <MetricCard
                label="Total Interest Accrued"
                value={formatCurrency(insights.totalInterestAccrued, cur)}
                sub="Earned + Pending"
                icon={<Coins size={18} className="text-amber-500" />}
              />
              <MetricCard
                label="Settled Loans"
                value={String(insights.settledCount)}
                sub={`out of ${insights.totalLoans}`}
                icon={<CheckCircle size={18} className="text-green-500" />}
              />
            </div>

            {/* ── Search ── */}
            <div className="mb-4">
              <div className="relative max-w-md">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="input-field pl-9"
                  placeholder="Search records by name, phone, address, item..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              {search && (
                <p className="text-xs text-gray-400 mt-2">
                  Showing {filtered.length} of {loans.length} records
                </p>
              )}
            </div>

            {/* ── Records table ── */}
            <div className="card overflow-hidden">
              {filtered.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <p className="text-sm">No records match your search</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      {['Customer', 'Item', 'Date', 'Principal', 'Prin. Bal', 'Int. Pending', 'Int. Earned', 'Total Due', ''].map(h => (
                        <th key={h} className="text-left px-3 py-3 text-xs font-medium text-gray-500 first:pl-5 last:pr-5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filtered.map(({ record: r, ledger }) => {
                      const settled = ledger.currentTotalDue <= 0.01;
                      return (
                        <tr key={r.id} className={settled ? 'bg-green-50/30' : 'hover:bg-gray-50'}>
                          <td className="px-3 py-3 pl-5">
                            <p className="font-medium text-gray-900">{r.customer_first_name} {r.customer_last_name}</p>
                            {r.customer_phone && <p className="text-xs text-gray-400">{r.customer_phone}</p>}
                          </td>
                          <td className="px-3 py-3 text-gray-600 max-w-[140px] truncate">{r.item_description}</td>
                          <td className="px-3 py-3 text-gray-500 whitespace-nowrap">{formatDate(r.date_given)}</td>
                          <td className="px-3 py-3 text-gray-700">{formatCurrency(r.amount_given, cur)}</td>
                          <td className="px-3 py-3 text-blue-700 font-medium">{formatCurrency(ledger.currentPrincipal, cur)}</td>
                          <td className="px-3 py-3 text-amber-700">{formatCurrency(ledger.currentInterest, cur)}</td>
                          <td className="px-3 py-3 text-green-700">{formatCurrency(ledger.totalInterestPaid, cur)}</td>
                          <td className={`px-3 py-3 font-semibold ${settled ? 'text-green-700' : 'text-gray-900'}`}>
                            {settled ? 'Settled' : formatCurrency(ledger.currentTotalDue, cur)}
                          </td>
                          <td className="px-3 py-3 pr-5 text-right">
                            {settled ? (
                              <span className="text-xs text-green-700 bg-green-100 rounded-full px-2 py-0.5">✓</span>
                            ) : (
                              <span className="text-xs text-gray-400">Active</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, sub, icon, color }: {
  label: string; value: string; sub: string;
  icon: React.ReactNode;
  color?: 'gold' | 'blue' | 'amber' | 'green';
}) {
  const bg = color === 'gold' ? 'bg-gold-50'
    : color === 'blue' ? 'bg-blue-50'
    : color === 'amber' ? 'bg-amber-50'
    : color === 'green' ? 'bg-green-50'
    : 'bg-gray-50';

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between mb-2">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${bg}`}>
          {icon}
        </div>
      </div>
      <p className="text-lg font-bold text-gray-900">{value}</p>
      <p className="text-xs font-medium text-gray-600 mt-0.5">{label}</p>
      {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}
