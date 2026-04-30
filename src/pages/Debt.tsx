import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Search, ChevronDown, Trash2, Edit2, PlusCircle, X, Info, TrendingUp, CheckCircle } from 'lucide-react';
import { DebtRecord, Repayment, Customer } from '../types/electron';
import { formatCurrency, formatWeight, formatDate, today, calcLoanInterest, computeLedger } from '../lib/utils';
import { useSettings } from '../contexts/SettingsContext';
import Modal from '../components/Modal';

export default function Debt() {
  const { settings } = useSettings();
  const [records, setRecords] = useState<DebtRecord[]>([]);
  const [allRepayments, setAllRepayments] = useState<Record<number, Repayment[]>>({});
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editRecord, setEditRecord] = useState<DebtRecord | null>(null);
  const [viewRecord, setViewRecord] = useState<DebtRecord | null>(null);

  const load = useCallback(async () => {
    const recs = await window.api.debt.getAll();
    setRecords(recs);
    // Fetch repayments for all records to compute live ledgers
    const map: Record<number, Repayment[]> = {};
    await Promise.all(recs.map(async (r) => {
      map[r.id] = await window.api.repayments.getByDebtId(r.id);
    }));
    setAllRepayments(map);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = records.filter(r => {
    const s = search.toLowerCase();
    return !search ||
      r.customer_first_name.toLowerCase().includes(s) ||
      r.customer_last_name.toLowerCase().includes(s) ||
      r.customer_name.toLowerCase().includes(s) ||
      (r.customer_phone || '').includes(s) ||
      r.item_description.toLowerCase().includes(s);
  });

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this record? This cannot be undone.')) return;
    await window.api.debt.delete(id);
    load();
  };

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gold Loans</h1>
            <p className="text-sm text-gray-500 mt-1">Track customer gold pledges</p>
          </div>
          <button onClick={() => setShowAddModal(true)} className="btn-primary">
            <Plus size={16} /> New Loan
          </button>
        </div>

        {/* Search */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input-field pl-9"
              placeholder="Search by name, phone, item..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">No records found</p>
              <p className="text-xs mt-1">Add a new gold loan to get started</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Customer', 'Item', 'Principal', 'Principal Bal', 'Interest Due', 'Total Due', 'Date', ''].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 first:pl-5 last:pr-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(r => {
                  const reps = allRepayments[r.id] || [];
                  const ledger = computeLedger(r, reps);
                  const isSettled = ledger.currentTotalDue <= 0.01;
                  return (
                    <tr
                      key={r.id}
                      onClick={() => setViewRecord(r)}
                      className={`cursor-pointer transition-colors ${isSettled ? 'bg-green-50/30 hover:bg-green-50' : 'hover:bg-gray-50'}`}
                    >
                      <td className="px-4 py-3 pl-5">
                        <p className="font-medium text-gray-900">{r.customer_first_name} {r.customer_last_name}</p>
                        {r.customer_phone && <p className="text-xs text-gray-400">{r.customer_phone}</p>}
                      </td>
                      <td className="px-4 py-3 text-gray-600 max-w-[120px] truncate">{r.item_description}</td>
                      <td className="px-4 py-3 text-gray-700">{formatCurrency(r.amount_given, settings.currency)}</td>
                      <td className="px-4 py-3 text-gray-900 font-medium">{formatCurrency(ledger.currentPrincipal, settings.currency)}</td>
                      <td className="px-4 py-3 text-amber-700">{formatCurrency(ledger.currentInterest, settings.currency)}</td>
                      <td className={`px-4 py-3 font-semibold ${isSettled ? 'text-green-700' : 'text-gray-900'}`}>
                        {isSettled ? 'Settled' : formatCurrency(ledger.currentTotalDue, settings.currency)}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{formatDate(r.date_given)}</td>
                      <td className="px-4 py-3 pr-5">
                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => setEditRecord(r)}
                            className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(r.id)}
                            className="p-1.5 rounded-md hover:bg-red-50 text-gray-400 hover:text-red-500"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {filtered.length > 0 && (
          <p className="text-xs text-gray-400 mt-3 px-1">
            Showing {filtered.length} of {records.length} records
          </p>
        )}
      </div>

      <DebtFormModal
        open={showAddModal || !!editRecord}
        onClose={() => { setShowAddModal(false); setEditRecord(null); }}
        record={editRecord}
        onSaved={() => { setShowAddModal(false); setEditRecord(null); load(); }}
        settings={settings}
      />

      {viewRecord && (
        <DebtDetailModal
          record={viewRecord}
          onClose={() => { setViewRecord(null); load(); }}
          settings={settings}
          onEdit={(r) => { setViewRecord(null); setEditRecord(r); }}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'Active') return <span className="badge-active">Active</span>;
  if (status === 'Partially Repaid') return <span className="badge-partial">Partial</span>;
  return <span className="badge-closed">Closed</span>;
}

// ─── Debt Form Modal ──────────────────────────────────────────────────────────
interface FormSettings {
  purity_options: string[];
  default_interest_rate: number;
  currency: string;
}

function CustomerAutocomplete({ firstName, lastName, phone, onChange, onPick }: {
  firstName: string; lastName: string; phone: string;
  onChange: (f: string, l: string, p: string) => void;
  onPick: (customer: Customer) => void;
}) {
  const [suggestions, setSuggestions] = useState<Customer[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const handleSearch = async (val: string, field: 'first' | 'last') => {
    const f = field === 'first' ? val : firstName;
    const l = field === 'last' ? val : lastName;
    onChange(f, l, phone);
    const query = val.trim();
    if (query.length < 1) { setSuggestions([]); setOpen(false); return; }
    if (!window.api) return;
    const results = await window.api.customers.search(query);
    setSuggestions(results);
    setOpen(results.length > 0);
  };

  const pick = (c: Customer) => {
    onPick(c);
    setSuggestions([]); setOpen(false);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">First Name *</label>
          <input className="input-field" placeholder="First name" value={firstName}
            onChange={e => handleSearch(e.target.value, 'first')} onFocus={() => suggestions.length > 0 && setOpen(true)} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Last Name</label>
          <input className="input-field" placeholder="Last name" value={lastName}
            onChange={e => handleSearch(e.target.value, 'last')} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Phone</label>
          <input className="input-field" placeholder="Phone number" value={phone}
            onChange={e => onChange(firstName, lastName, e.target.value)} />
        </div>
      </div>
      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          {suggestions.map(c => (
            <button key={c.id} onMouseDown={() => pick(c)}
              className="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-900">{c.first_name} {c.last_name}</span>
              <span className="text-xs text-gray-400">{c.phone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DebtFormModal({ open, onClose, record, onSaved, settings }: {
  open: boolean; onClose: () => void; record: DebtRecord | null;
  onSaved: () => void; settings: FormSettings;
}) {
  const [form, setForm] = useState({
    customer_first_name: '', customer_last_name: '', customer_phone: '', customer_address: '',
    aadhaar_image: null as string | null,
    item_description: '', weight_grams: '',
    purity: settings.purity_options[1] || '22K (916)',
    amount_given: '', interest_rate: String(settings.default_interest_rate),
    date_given: today(), due_date: '', notes: '', status: 'Active',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (record) {
      setForm({
        customer_first_name: record.customer_first_name || '',
        customer_last_name: record.customer_last_name || '',
        customer_phone: record.customer_phone,
        customer_address: record.customer_address || '',
        aadhaar_image: record.customer_aadhaar_image,
        item_description: record.item_description, weight_grams: String(record.weight_grams),
        purity: record.purity, amount_given: String(record.amount_given),
        interest_rate: String(record.interest_rate), date_given: record.date_given,
        due_date: record.due_date || '', notes: record.notes || '', status: record.status,
      });
    } else {
      setForm({
        customer_first_name: '', customer_last_name: '', customer_phone: '', customer_address: '',
        aadhaar_image: null,
        item_description: '', weight_grams: '',
        purity: settings.purity_options[1] || '22K (916)',
        amount_given: '', interest_rate: String(settings.default_interest_rate),
        date_given: today(), due_date: '', notes: '', status: 'Active',
      });
    }
    setError('');
  }, [record, open, settings]);

  const set = (field: string, val: string) => setForm(f => ({ ...f, [field]: val }));

  const handleSave = async () => {
    setError('');
    if (!form.customer_first_name.trim()) { setError('First name is required'); return; }
    if (!form.item_description.trim()) { setError('Item description is required'); return; }
    if (!form.weight_grams || isNaN(+form.weight_grams)) { setError('Enter a valid weight'); return; }
    if (!form.amount_given || isNaN(+form.amount_given)) { setError('Enter a valid amount'); return; }
    setSaving(true);
    if (record) {
      await window.api.debt.update(record.id, {
        customer_first_name: form.customer_first_name, customer_last_name: form.customer_last_name,
        customer_phone: form.customer_phone,
        item_description: form.item_description, weight_grams: +form.weight_grams,
        purity: form.purity, amount_given: +form.amount_given,
        interest_rate: +form.interest_rate, date_given: form.date_given,
        due_date: form.due_date || undefined, notes: form.notes, status: form.status as DebtRecord['status'],
      });
    } else {
      await window.api.debt.add({
        customer_first_name: form.customer_first_name, customer_last_name: form.customer_last_name,
        customer_phone: form.customer_phone, customer_address: form.customer_address,
        aadhaar_image: form.aadhaar_image,
        item_description: form.item_description, weight_grams: +form.weight_grams,
        purity: form.purity, amount_given: +form.amount_given,
        interest_rate: +form.interest_rate, date_given: form.date_given,
        due_date: form.due_date || null, notes: form.notes, status: 'Active',
      });
    }
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={record ? 'Edit Gold Loan' : 'New Gold Loan'} size="md">
      <div className="space-y-4">
        <CustomerAutocomplete
          firstName={form.customer_first_name}
          lastName={form.customer_last_name}
          phone={form.customer_phone}
          onChange={(f, l, p) => setForm(prev => ({ ...prev, customer_first_name: f, customer_last_name: l, customer_phone: p }))}
          onPick={(c) => setForm(prev => ({ ...prev, customer_first_name: c.first_name, customer_last_name: c.last_name, customer_phone: c.phone, customer_address: c.address || '', aadhaar_image: c.aadhaar_image }))}
        />

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Address</label>
          <textarea className="input-field resize-none" rows={2} placeholder="Customer address..."
            value={form.customer_address} onChange={e => setForm(prev => ({ ...prev, customer_address: e.target.value }))} />
        </div>

        <div className="border border-gray-200 rounded-xl p-3 space-y-2">
          <label className="block text-xs font-medium text-gray-700">Aadhaar Card Photo</label>
          {form.aadhaar_image ? (
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                <img src={`data:image/jpeg;base64,${form.aadhaar_image}`} alt="Aadhaar" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-green-600 font-medium">Image uploaded</p>
                <button
                  onClick={() => setForm(prev => ({ ...prev, aadhaar_image: null }))}
                  className="text-xs text-red-500 hover:text-red-600 mt-1"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={async () => {
                const result = await window.api.file.selectAndRead();
                if (result) {
                  setForm(prev => ({ ...prev, aadhaar_image: result.data }));
                }
              }}
              className="btn-secondary text-xs py-1.5 w-full justify-center"
            >
              Upload Aadhaar Image
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Item Description *</label>
          <input className="input-field" placeholder="e.g. Gold necklace, 2 bangles" value={form.item_description}
            onChange={e => set('item_description', e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Weight (grams) *</label>
            <input type="number" step="0.001" className="input-field" placeholder="0.000" value={form.weight_grams}
              onChange={e => set('weight_grams', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Purity *</label>
            <div className="relative">
              <select className="input-field appearance-none pr-8" value={form.purity} onChange={e => set('purity', e.target.value)}>
                {settings.purity_options.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Amount Given ({settings.currency}) *</label>
            <input type="number" step="0.01" className="input-field" placeholder="0.00" value={form.amount_given}
              onChange={e => set('amount_given', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Interest Rate (% /month)</label>
            <input type="number" step="0.1" className="input-field" placeholder="0" value={form.interest_rate}
              onChange={e => set('interest_rate', e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Date Given *</label>
            <input type="date" className="input-field" value={form.date_given}
              onChange={e => set('date_given', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Due Date</label>
            <input type="date" className="input-field" value={form.due_date}
              onChange={e => set('due_date', e.target.value)} />
          </div>
        </div>


        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Notes</label>
          <textarea className="input-field resize-none" rows={2} placeholder="Any additional notes..."
            value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>

        {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
            {saving ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : record ? 'Save Changes' : 'Add Loan'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Debt Detail Modal ────────────────────────────────────────────────────────
function DebtDetailModal({ record, onClose, settings, onEdit }: {
  record: DebtRecord; onClose: () => void; settings: FormSettings; onEdit: (r: DebtRecord) => void;
}) {
  const [tab, setTab] = useState<'loan' | 'ledger' | 'projection'>('loan');
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [pmtAmount, setPmtAmount] = useState('');
  const [pmtDate, setPmtDate] = useState(today());
  const [pmtNotes, setPmtNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [rec, setRec] = useState(record);
  const [closingLoan, setClosingLoan] = useState(false);
  const [showSettle, setShowSettle] = useState(false);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(today());
  const [settleNotes, setSettleNotes] = useState('');
  // Projection tab state
  const [calcDate, setCalcDate] = useState(today());

  const loadRepayments = useCallback(async () => {
    const data = await window.api.repayments.getByDebtId(rec.id);
    setRepayments(data);
    const updated = await window.api.debt.getById(rec.id);
    if (updated) setRec(updated);
  }, [rec.id]);

  useEffect(() => { loadRepayments(); }, [loadRepayments]);

  const handleAddRepayment = async () => {
    if (!pmtAmount || isNaN(+pmtAmount) || +pmtAmount <= 0) return;
    setSaving(true);
    await window.api.repayments.add(rec.id, +pmtAmount, pmtDate, pmtNotes);
    setPmtAmount(''); setPmtNotes(''); setShowAdd(false);
    await loadRepayments();
    setSaving(false);
  };

  const handleDeleteRepayment = async (id: number) => {
    if (!confirm('Remove this repayment?')) return;
    await window.api.repayments.delete(id);
    loadRepayments();
  };

  const handleCloseLoan = async () => {
    setClosingLoan(true);
    if (settleAmount && !isNaN(+settleAmount) && +settleAmount > 0) {
      await window.api.repayments.add(rec.id, +settleAmount, settleDate, settleNotes || 'Final settlement');
    }
    await window.api.debt.updateStatus(rec.id, 'Closed');
    setClosingLoan(false);
    setShowSettle(false);
    onClose();
  };

  // ── Ledger-based balance computation (interest-first allocation, reducing balance) ──
  const ledger = computeLedger(rec, repayments, today());
  const isSettled = ledger.currentTotalDue <= 0.01;

  const calcInterest = rec.interest_rate > 0
    ? calcLoanInterest(rec.amount_given, rec.interest_rate, rec.date_given, calcDate)
    : null;
  const dueInterest = rec.interest_rate > 0 && rec.due_date
    ? calcLoanInterest(rec.amount_given, rec.interest_rate, rec.date_given, rec.due_date)
    : null;

  // 12-month projection rows
  const projectionRows = (() => {
    if (!rec.interest_rate) return [];
    const rows = [];
    const start = new Date(rec.date_given);
    for (let m = 1; m <= 12; m++) {
      const d = new Date(start);
      d.setMonth(d.getMonth() + m);
      const projDate = d.toISOString().slice(0, 10);
      const calc = calcLoanInterest(rec.amount_given, rec.interest_rate, rec.date_given, projDate);
      rows.push({ month: m, date: projDate, totalInterest: calc.totalInterest, totalDue: calc.totalDue });
    }
    return rows;
  })();

  return (
    <Modal open onClose={onClose} title={`Loan — ${(`${rec.customer_first_name} ${rec.customer_last_name}`).trim() || rec.customer_name}`} size="lg">
      {/* ── Tabs ── */}
      <div className="flex gap-0 mb-5 border-b border-gray-100">
        {(['loan', 'ledger', 'projection'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}>
            {t === 'loan' ? 'Loan' : t === 'ledger' ? 'Ledger' : 'Interest Projection'}
          </button>
        ))}
      </div>

      {/* ════════════ LOAN TAB ════════════ */}
      {tab === 'loan' && (
        <div className="space-y-4">
          {/* Details grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Detail label="Customer" value={(`${rec.customer_first_name} ${rec.customer_last_name}`).trim() || rec.customer_name} />
            <Detail label="Phone" value={rec.customer_phone || '—'} />
            <Detail label="Item" value={rec.item_description} />
            <Detail label="Weight" value={formatWeight(rec.weight_grams)} />
            <Detail label="Purity" value={rec.purity} />
            <Detail label="Principal" value={formatCurrency(rec.amount_given, settings.currency)} />
            <Detail label="Interest Rate" value={rec.interest_rate > 0 ? `${rec.interest_rate}% / month` : 'None'} />
            <Detail label="Date Given" value={formatDate(rec.date_given)} />
            {rec.due_date && <Detail label="Due Date" value={formatDate(rec.due_date)} />}
            <Detail label="Total Repaid" value={formatCurrency(ledger.totalRepaid, settings.currency)} />
          </div>

          {rec.notes && <p className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">{rec.notes}</p>}

          {/* ── Outstanding balance summary (separate principal & interest) ── */}
          {!isSettled ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-400 mb-1">Principal Balance</p>
                <p className="font-bold text-gray-900">{formatCurrency(ledger.currentPrincipal, settings.currency)}</p>
              </div>
              <div className="bg-amber-50 rounded-xl p-3 text-center">
                <p className="text-xs text-amber-500 mb-1">Interest Pending</p>
                <p className="font-bold text-amber-800">{formatCurrency(ledger.currentInterest, settings.currency)}</p>
              </div>
              <div className="bg-gray-900 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-400 mb-1">Total Due Today</p>
                <p className="font-bold text-white">{formatCurrency(ledger.currentTotalDue, settings.currency)}</p>
              </div>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
              <p className="text-sm font-semibold text-green-800">✓ Loan fully settled</p>
              <p className="text-xs text-green-600 mt-1">Total repaid: {formatCurrency(ledger.totalRepaid, settings.currency)} (Principal {formatCurrency(ledger.totalPrincipalPaid, settings.currency)} + Interest {formatCurrency(ledger.totalInterestPaid, settings.currency)})</p>
            </div>
          )}

          {/* ── Repayments ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-900">Repayments</h3>
              {!isSettled && (
                <button onClick={() => setShowAdd(!showAdd)} className="btn-secondary text-xs py-1.5">
                  <PlusCircle size={13} /> Add Payment
                </button>
              )}
            </div>

            {showAdd && (
              <div className="bg-gray-50 rounded-xl p-4 mb-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Amount ({settings.currency})</label>
                    <input type="number" step="0.01" className="input-field" placeholder="0.00"
                      value={pmtAmount} onChange={e => setPmtAmount(e.target.value)} autoFocus />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
                    <input type="date" className="input-field" value={pmtDate} onChange={e => setPmtDate(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
                  <input className="input-field" placeholder="Optional notes" value={pmtNotes} onChange={e => setPmtNotes(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowAdd(false)} className="btn-secondary flex-1 justify-center text-xs py-1.5">Cancel</button>
                  <button onClick={handleAddRepayment} disabled={saving} className="btn-primary flex-1 justify-center text-xs py-1.5">
                    {saving ? '...' : 'Save Payment'}
                  </button>
                </div>
              </div>
            )}

            {repayments.length === 0 ? (
              <p className="text-xs text-gray-400 py-2">No repayments recorded yet</p>
            ) : (
              <div className="space-y-1.5">
                {repayments.map(rp => (
                  <div key={rp.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-gray-900">{formatCurrency(rp.amount, settings.currency)}</span>
                      <span className="text-xs text-gray-400">{formatDate(rp.date)}</span>
                      {rp.notes && <span className="text-xs text-gray-500 italic">{rp.notes}</span>}
                    </div>
                    <button onClick={() => handleDeleteRepayment(rp.id)} className="p-1 text-gray-300 hover:text-red-400">
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Settlement / Close panel ── */}
          {!isSettled && showSettle && (() => {
            const settleDue = ledger.currentTotalDue;
            return (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-green-800 uppercase tracking-wide">Close Loan — Final Settlement</p>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-white rounded-lg p-2">
                    <p className="text-xs text-gray-400">Principal Bal</p>
                    <p className="font-bold text-gray-900">{formatCurrency(ledger.currentPrincipal, settings.currency)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-2">
                    <p className="text-xs text-gray-400">Interest Pending</p>
                    <p className="font-bold text-amber-700">{formatCurrency(ledger.currentInterest, settings.currency)}</p>
                  </div>
                  <div className="bg-green-100 rounded-lg p-2">
                    <p className="text-xs text-green-700">Balance due now</p>
                    <p className="font-extrabold text-green-900">{formatCurrency(settleDue, settings.currency)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Amount received ({settings.currency})</label>
                    <input type="number" step="0.01" className="input-field" placeholder={String(settleDue)}
                      value={settleAmount} onChange={e => setSettleAmount(e.target.value)} autoFocus />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
                    <input type="date" className="input-field" value={settleDate} onChange={e => setSettleDate(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Notes (optional)</label>
                  <input className="input-field" placeholder="e.g. Cash received in full" value={settleNotes} onChange={e => setSettleNotes(e.target.value)} />
                </div>
                <p className="text-xs text-gray-500">Leave amount empty to close without recording a final payment.</p>
                <div className="flex gap-2">
                  <button onClick={() => setShowSettle(false)} className="btn-secondary flex-1 justify-center text-xs py-1.5">Cancel</button>
                  <button onClick={handleCloseLoan} disabled={closingLoan}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors">
                    <CheckCircle size={14} /> {closingLoan ? 'Closing...' : 'Confirm & Close Loan'}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ── Actions ── */}
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <button onClick={() => onEdit(rec)} className="btn-secondary gap-2">
              <Edit2 size={14} /> Edit
            </button>
            {!isSettled && !showSettle && (
              <button onClick={() => { setSettleAmount(String(ledger.currentTotalDue)); setShowSettle(true); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors">
                <CheckCircle size={14} /> Close Loan
              </button>
            )}
            <button onClick={onClose} className="btn-primary ml-auto">Dismiss</button>
          </div>
        </div>
      )}

      {/* ════════════ LEDGER TAB ════════════ */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Loan Ledger — Interest-First Allocation</p>

          {/* Summary cards */}
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 mb-1">Principal Given</p>
              <p className="font-bold text-gray-900">{formatCurrency(rec.amount_given, settings.currency)}</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-center">
              <p className="text-xs text-blue-500 mb-1">Principal Bal</p>
              <p className="font-bold text-blue-800">{formatCurrency(ledger.currentPrincipal, settings.currency)}</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-3 text-center">
              <p className="text-xs text-amber-500 mb-1">Interest Pending</p>
              <p className="font-bold text-amber-800">{formatCurrency(ledger.currentInterest, settings.currency)}</p>
            </div>
            <div className="bg-gray-900 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 mb-1">Total Due</p>
              <p className="font-bold text-white">{formatCurrency(ledger.currentTotalDue, settings.currency)}</p>
            </div>
          </div>

          {/* Paid breakdown */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-green-50 rounded-xl p-3 text-center">
              <p className="text-xs text-green-600 mb-1">Total Paid</p>
              <p className="font-bold text-green-800">{formatCurrency(ledger.totalRepaid, settings.currency)}</p>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 mb-1">→ to Principal</p>
              <p className="font-bold text-gray-800">{formatCurrency(ledger.totalPrincipalPaid, settings.currency)}</p>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 mb-1">→ to Interest</p>
              <p className="font-bold text-amber-700">{formatCurrency(ledger.totalInterestPaid, settings.currency)}</p>
            </div>
          </div>

          {/* Ledger table */}
          <div className="rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-3 py-2 font-medium text-gray-500">Date</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-500">Description</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-500">Paid → Int</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-500">Paid → Prin</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-500">Principal Bal</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-500">Interest Bal</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-500 pr-3">Total Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {ledger.events.map((ev, i) => (
                  <tr key={i} className={
                    ev.type === 'opening' ? 'hover:bg-gray-50' : 'hover:bg-green-50 bg-green-50/30'
                  }>
                    <td className="px-3 py-2 text-gray-600">{formatDate(ev.date)}</td>
                    <td className="px-3 py-2 text-gray-800">
                      {ev.description}
                      {ev.type === 'payment' && ev.interestAdded > 0 && (
                        <span className="text-xs text-amber-500 ml-1">(+{formatCurrency(ev.interestAdded, settings.currency)} interest accrued)</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-amber-700 font-medium">
                      {ev.interestPaid > 0 ? formatCurrency(ev.interestPaid, settings.currency) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-blue-700 font-medium">
                      {ev.principalPaid > 0 ? formatCurrency(ev.principalPaid, settings.currency) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-gray-900 font-medium">{formatCurrency(ev.principalBalance, settings.currency)}</td>
                    <td className="px-3 py-2 text-right text-amber-600">{formatCurrency(ev.interestBalance, settings.currency)}</td>
                    <td className="px-3 py-2 text-right text-gray-900 font-bold pr-3">{formatCurrency(ev.principalBalance + ev.interestBalance, settings.currency)}</td>
                  </tr>
                ))}
                {/* Final accrual to today (if not settled) */}
                {!isSettled && ledger.currentInterest > 0 && (
                  <tr className="bg-amber-50/40">
                    <td className="px-3 py-2 text-gray-500 italic">{formatDate(today())}</td>
                    <td className="px-3 py-2 text-gray-600 italic">Interest accrued to today</td>
                    <td className="px-3 py-2 text-right text-gray-400">—</td>
                    <td className="px-3 py-2 text-right text-gray-400">—</td>
                    <td className="px-3 py-2 text-right text-gray-900 font-medium">{formatCurrency(ledger.currentPrincipal, settings.currency)}</td>
                    <td className="px-3 py-2 text-right text-amber-700 font-medium">{formatCurrency(ledger.currentInterest, settings.currency)}</td>
                    <td className="px-3 py-2 text-right text-gray-900 font-bold pr-3">{formatCurrency(ledger.currentTotalDue, settings.currency)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-gray-400">
            * Each repayment is applied to <span className="text-amber-600 font-medium">interest first</span>, then to principal. Future interest accrues on the reduced principal balance.
          </p>

          <div className="flex justify-end pt-1 border-t border-gray-100">
            <button onClick={onClose} className="btn-primary">Dismiss</button>
          </div>
        </div>
      )}

      {/* ════════════ PROJECTION TAB ════════════ */}
      {tab === 'projection' && (
        <div className="space-y-5">

          {/* Due date highlight */}
          {dueInterest ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-3">
                Amount at Due Date — {formatDate(rec.due_date!)}
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-amber-600">Principal</p>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(rec.amount_given, settings.currency)}</p>
                </div>
                <div>
                  <p className="text-xs text-amber-600">Interest at due</p>
                  <p className="text-lg font-bold text-amber-800">{formatCurrency(dueInterest.totalInterest, settings.currency)}</p>
                </div>
                <div className="bg-amber-100 rounded-lg p-2 text-center">
                  <p className="text-xs text-amber-700 font-medium">Total to collect</p>
                  <p className="text-xl font-extrabold text-amber-900">{formatCurrency(dueInterest.totalDue, settings.currency)}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gray-50 rounded-xl p-4 text-center text-sm text-gray-500">
              No due date set — add one in Edit to see the projected amount.
            </div>
          )}

          {/* Custom date calculator */}
          {rec.interest_rate > 0 && (
            <div className="border border-gray-100 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Calculate for any date</p>
                <input type="date" className="input-field py-1.5 text-sm w-40"
                  value={calcDate} onChange={e => setCalcDate(e.target.value)} />
              </div>
              {calcInterest && (
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <p className="text-xs text-gray-400">Months elapsed</p>
                    <p className="text-sm font-semibold text-gray-800">{calcInterest.months} mo</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Monthly interest</p>
                    <p className="text-sm font-semibold text-gray-800">{formatCurrency(calcInterest.principalInterest, settings.currency)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">
                      Late surcharge
                      {calcInterest.extraHalfMonth
                        ? <span className="text-red-500"> (+{calcInterest.daysIntoCurrentMonth}d)</span>
                        : <span className="text-green-600"> (≤7d ✓)</span>}
                    </p>
                    <p className="text-sm font-semibold text-gray-800">{formatCurrency(calcInterest.lateInterest, settings.currency)}</p>
                  </div>
                  <div className="bg-gray-900 rounded-lg p-2 text-center">
                    <p className="text-xs text-gray-400">Total due</p>
                    <p className="text-base font-bold text-white">{formatCurrency(calcInterest.totalDue, settings.currency)}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Month-by-month table */}
          {rec.interest_rate > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Month-by-month projection</p>
              <div className="rounded-xl border border-gray-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Month</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500">Date</th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-gray-500">Interest</th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-gray-500 pr-4">Total to collect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {projectionRows.map(row => {
                      const isDue = rec.due_date === row.date;
                      return (
                        <tr key={row.month} className={isDue ? 'bg-amber-50' : 'hover:bg-gray-50'}>
                          <td className="px-4 py-2.5 text-gray-700 font-medium">
                            Month {row.month}
                            {isDue && <span className="ml-2 text-xs bg-amber-200 text-amber-800 rounded px-1.5 py-0.5">due</span>}
                          </td>
                          <td className="px-4 py-2.5 text-gray-500">{formatDate(row.date)}</td>
                          <td className="px-4 py-2.5 text-right text-amber-700">{formatCurrency(row.totalInterest, settings.currency)}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-gray-900 pr-4">{formatCurrency(row.totalDue, settings.currency)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1 border-t border-gray-100">
            <button onClick={onClose} className="btn-primary">Dismiss</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-400 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-gray-900">{value}</p>
    </div>
  );
}

