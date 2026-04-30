import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Trash2, Edit2, ChevronDown } from 'lucide-react';
import { SaleRecord } from '../types/electron';
import { formatCurrency, formatWeight, formatDate, today, calcSaleTotal } from '../lib/utils';
import { useSettings } from '../contexts/SettingsContext';
import Modal from '../components/Modal';

type PaymentMode = 'Cash' | 'UPI' | 'Credit' | 'Cheque';
const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Credit', 'Cheque'];

export default function Sales() {
  const { settings } = useSettings();
  const [records, setRecords] = useState<SaleRecord[]>([]);
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [editRecord, setEditRecord] = useState<SaleRecord | null>(null);

  const load = useCallback(() => {
    window.api.sales.getAll().then(setRecords);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = records.filter(r => {
    const matchPay = payFilter === 'All' || r.payment_mode === payFilter;
    const matchSearch = !search ||
      (r.customer_name || '').toLowerCase().includes(search.toLowerCase()) ||
      r.item_description.toLowerCase().includes(search.toLowerCase());
    return matchPay && matchSearch;
  });

  const totalRevenue = filtered.reduce((s, r) => s + r.total_amount, 0);
  const totalWeight = filtered.reduce((s, r) => s + r.weight_grams, 0);

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this sale record?')) return;
    await window.api.sales.delete(id);
    load();
  };

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Sales</h1>
            <p className="text-sm text-gray-500 mt-1">Record and track jewellery sales</p>
          </div>
          <button onClick={() => setShowAdd(true)} className="btn-primary">
            <Plus size={16} /> New Sale
          </button>
        </div>

        {/* Summary strip */}
        {filtered.length > 0 && (
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="card px-4 py-3">
              <p className="text-xs text-gray-500">Records shown</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{filtered.length}</p>
            </div>
            <div className="card px-4 py-3">
              <p className="text-xs text-gray-500">Total weight</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{formatWeight(totalWeight)}</p>
            </div>
            <div className="card px-4 py-3">
              <p className="text-xs text-gray-500">Total revenue</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{formatCurrency(totalRevenue, settings.currency)}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input-field pl-9"
              placeholder="Search customer or item..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5">
            {['All', ...PAYMENT_MODES].map(m => (
              <button
                key={m}
                onClick={() => setPayFilter(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  payFilter === m ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">No sales found</p>
              <p className="text-xs mt-1">Add a sale to get started</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Date', 'Customer', 'Item', 'Weight', 'Purity', 'Rate', 'Total', 'Payment', ''].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 first:pl-5 last:pr-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 pl-5 text-gray-500 whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{r.customer_name || '—'}</td>
                    <td className="px-4 py-3 text-gray-600 max-w-[150px] truncate">{r.item_description}</td>
                    <td className="px-4 py-3 text-gray-700">{formatWeight(r.weight_grams)}</td>
                    <td className="px-4 py-3 text-gray-700">{r.purity}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">
                      {formatCurrency(r.gold_rate, settings.currency)}/{r.rate_unit === 'per_10g' ? '10g' : 'g'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{formatCurrency(r.total_amount, settings.currency)}</td>
                    <td className="px-4 py-3">
                      <PaymentBadge mode={r.payment_mode} />
                    </td>
                    <td className="px-4 py-3 pr-5">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setEditRecord(r)}
                          className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600">
                          <Edit2 size={13} />
                        </button>
                        <button onClick={() => handleDelete(r.id)}
                          className="p-1.5 rounded-md hover:bg-red-50 text-gray-400 hover:text-red-500">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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

      <SaleFormModal
        open={showAdd || !!editRecord}
        onClose={() => { setShowAdd(false); setEditRecord(null); }}
        record={editRecord}
        onSaved={() => { setShowAdd(false); setEditRecord(null); load(); }}
        settings={settings}
      />
    </div>
  );
}

function PaymentBadge({ mode }: { mode: string }) {
  const styles: Record<string, string> = {
    Cash: 'bg-green-50 text-green-700 border-green-100',
    UPI: 'bg-blue-50 text-blue-700 border-blue-100',
    Credit: 'bg-orange-50 text-orange-700 border-orange-100',
    Cheque: 'bg-purple-50 text-purple-700 border-purple-100',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${styles[mode] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>
      {mode}
    </span>
  );
}

// ─── Sale Form Modal ──────────────────────────────────────────────────────────
interface FormSettings {
  purity_options: string[];
  default_gst: number;
  gold_rate_unit: 'per_gram' | 'per_10g';
  currency: string;
}

function SaleFormModal({ open, onClose, record, onSaved, settings }: {
  open: boolean; onClose: () => void; record: SaleRecord | null;
  onSaved: () => void; settings: FormSettings;
}) {
  const blank = useCallback(() => ({
    date: today(),
    customer_name: '',
    item_description: '',
    weight_grams: '',
    purity: settings.purity_options[1] || '22K (916)',
    gold_rate: '',
    rate_unit: settings.gold_rate_unit,
    making_charges: '0',
    making_charges_type: 'fixed' as 'fixed' | 'percent',
    gst_percent: String(settings.default_gst),
    total_amount: '',
    payment_mode: 'Cash' as PaymentMode,
    notes: '',
  }), [settings]);

  const [form, setForm] = useState(blank());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (record) {
      setForm({
        date: record.date, customer_name: record.customer_name || '',
        item_description: record.item_description, weight_grams: String(record.weight_grams),
        purity: record.purity, gold_rate: String(record.gold_rate),
        rate_unit: record.rate_unit, making_charges: String(record.making_charges),
        making_charges_type: record.making_charges_type, gst_percent: String(record.gst_percent),
        total_amount: String(record.total_amount), payment_mode: record.payment_mode as PaymentMode,
        notes: record.notes || '',
      });
    } else {
      setForm(blank());
    }
    setError('');
  }, [record, open, blank]);

  const set = (field: string, val: string) => setForm(f => ({ ...f, [field]: val }));

  // Auto-calculate total when relevant fields change
  useEffect(() => {
    const w = parseFloat(form.weight_grams);
    const r = parseFloat(form.gold_rate);
    if (w > 0 && r > 0) {
      const total = calcSaleTotal(w, r, form.rate_unit as 'per_gram' | 'per_10g',
        parseFloat(form.making_charges) || 0, form.making_charges_type,
        parseFloat(form.gst_percent) || 0);
      setForm(f => ({ ...f, total_amount: total.toFixed(2) }));
    }
  }, [form.weight_grams, form.gold_rate, form.rate_unit, form.making_charges, form.making_charges_type, form.gst_percent]);

  const handleSave = async () => {
    setError('');
    if (!form.item_description.trim()) { setError('Item description is required'); return; }
    if (!form.weight_grams || isNaN(+form.weight_grams)) { setError('Enter a valid weight'); return; }
    if (!form.gold_rate || isNaN(+form.gold_rate)) { setError('Enter a valid gold rate'); return; }
    if (!form.total_amount || isNaN(+form.total_amount)) { setError('Total amount is invalid'); return; }
    setSaving(true);
    const payload = {
      date: form.date, customer_name: form.customer_name, item_description: form.item_description,
      weight_grams: +form.weight_grams, purity: form.purity, gold_rate: +form.gold_rate,
      rate_unit: form.rate_unit as 'per_gram' | 'per_10g', making_charges: +form.making_charges,
      making_charges_type: form.making_charges_type, gst_percent: +form.gst_percent,
      total_amount: +form.total_amount, payment_mode: form.payment_mode, notes: form.notes,
    };
    if (record) {
      await window.api.sales.update(record.id, payload);
    } else {
      await window.api.sales.add(payload);
    }
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={record ? 'Edit Sale' : 'New Sale'} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Date *</label>
            <input type="date" className="input-field" value={form.date} onChange={e => set('date', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Customer Name</label>
            <input className="input-field" placeholder="Optional" value={form.customer_name} onChange={e => set('customer_name', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Item Description *</label>
          <input className="input-field" placeholder="e.g. 22K Gold Necklace, Diamond ring" value={form.item_description}
            onChange={e => set('item_description', e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Weight (grams) *</label>
            <input type="number" step="0.001" className="input-field" placeholder="0.000" value={form.weight_grams}
              onChange={e => set('weight_grams', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Purity</label>
            <div className="relative">
              <select className="input-field appearance-none pr-8" value={form.purity} onChange={e => set('purity', e.target.value)}>
                {settings.purity_options.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Gold Rate ({settings.currency}) *</label>
            <input type="number" step="0.01" className="input-field" placeholder="0.00" value={form.gold_rate}
              onChange={e => set('gold_rate', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Per</label>
            <div className="relative">
              <select className="input-field appearance-none pr-8" value={form.rate_unit} onChange={e => set('rate_unit', e.target.value)}>
                <option value="per_gram">Gram</option>
                <option value="per_10g">10 Grams</option>
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Making Charges</label>
            <input type="number" step="0.01" className="input-field" placeholder="0" value={form.making_charges}
              onChange={e => set('making_charges', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Type</label>
            <div className="relative">
              <select className="input-field appearance-none pr-8" value={form.making_charges_type}
                onChange={e => set('making_charges_type', e.target.value)}>
                <option value="fixed">Fixed (₹)</option>
                <option value="percent">% of gold</option>
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">GST (%)</label>
            <input type="number" step="0.1" className="input-field" value={form.gst_percent}
              onChange={e => set('gst_percent', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Payment Mode</label>
            <div className="relative">
              <select className="input-field appearance-none pr-8" value={form.payment_mode}
                onChange={e => set('payment_mode', e.target.value)}>
                {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Auto-calculated total */}
        <div className="bg-gray-50 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Total Amount</span>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-gray-900">
              {form.total_amount ? formatCurrency(+form.total_amount, settings.currency) : '—'}
            </span>
            <input type="number" step="0.01" className="input-field w-32 text-right text-sm"
              value={form.total_amount} onChange={e => set('total_amount', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1.5">Notes</label>
          <textarea className="input-field resize-none" rows={2} placeholder="Optional notes..."
            value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>

        {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
            {saving ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : record ? 'Save Changes' : 'Add Sale'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
