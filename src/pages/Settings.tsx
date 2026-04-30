import { useState, useEffect } from 'react';
import { Plus, X, GripVertical, Download, Save, Eye, EyeOff, Check, AlertCircle } from 'lucide-react';
import bcrypt from 'bcryptjs';
import { useSettings } from '../contexts/SettingsContext';
import { downloadCsv } from '../lib/utils';

export default function Settings() {
  const { settings, reload } = useSettings();

  // Shop
  const [shopName, setShopName] = useState('');
  const [currency, setCurrency] = useState('₹');

  // Purity
  const [purities, setPurities] = useState<string[]>([]);
  const [newPurity, setNewPurity] = useState('');

  // Defaults
  const [defaultGst, setDefaultGst] = useState('');
  const [defaultInterest, setDefaultInterest] = useState('');
  const [rateUnit, setRateUnit] = useState<'per_gram' | 'per_10g'>('per_gram');

  // Password
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    setShopName(settings.shop_name);
    setCurrency(settings.currency);
    setPurities([...settings.purity_options]);
    setDefaultGst(String(settings.default_gst));
    setDefaultInterest(String(settings.default_interest_rate));
    setRateUnit(settings.gold_rate_unit);
  }, [settings]);

  const handleSave = async () => {
    setSaveError('');
    if (!shopName.trim()) { setSaveError('Shop name cannot be empty'); return; }
    await window.api.settings.set('shop_name', shopName.trim());
    await window.api.settings.set('currency', currency);
    await window.api.settings.set('purity_options', JSON.stringify(purities));
    await window.api.settings.set('default_gst', defaultGst);
    await window.api.settings.set('default_interest_rate', defaultInterest);
    await window.api.settings.set('gold_rate_unit', rateUnit);
    await reload();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleAddPurity = () => {
    const p = newPurity.trim();
    if (!p || purities.includes(p)) return;
    setPurities(prev => [...prev, p]);
    setNewPurity('');
  };

  const handleRemovePurity = (p: string) => {
    setPurities(prev => prev.filter(x => x !== p));
  };

  const handleMovePurity = (index: number, dir: -1 | 1) => {
    const arr = [...purities];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    setPurities(arr);
  };

  const handleChangePassword = async () => {
    setPwdMsg(null);
    if (!currentPwd) { setPwdMsg({ type: 'error', text: 'Enter current password' }); return; }
    if (newPwd.length < 4) { setPwdMsg({ type: 'error', text: 'New password must be at least 4 characters' }); return; }
    if (newPwd !== confirmPwd) { setPwdMsg({ type: 'error', text: 'Passwords do not match' }); return; }
    const hash = await window.api.auth.getPasswordHash();
    const ok = await bcrypt.compare(currentPwd, hash);
    if (!ok) { setPwdMsg({ type: 'error', text: 'Current password is incorrect' }); return; }
    const newHash = await bcrypt.hash(newPwd, 10);
    await window.api.auth.updatePassword(newHash);
    setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    setPwdMsg({ type: 'success', text: 'Password changed successfully' });
  };

  const handleExportDebt = async () => {
    const csv = await window.api.export.debtCsv();
    downloadCsv(csv, `gold-loans-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleExportSales = async () => {
    const csv = await window.api.export.salesCsv();
    downloadCsv(csv, `sales-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
            <p className="text-sm text-gray-500 mt-1">Customise your shop preferences</p>
          </div>
          <button onClick={handleSave} className={saved ? 'btn-gold' : 'btn-primary'}>
            {saved ? <><Check size={16} /> Saved</> : <><Save size={16} /> Save Settings</>}
          </button>
        </div>

        {saveError && (
          <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">
            <AlertCircle size={14} /> {saveError}
          </div>
        )}

        {/* ── Shop Info ── */}
        <Section title="Shop Information">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Shop Name</label>
              <input className="input-field shop-name text-base" value={shopName} onChange={e => setShopName(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Currency Symbol</label>
              <input className="input-field w-24" value={currency} onChange={e => setCurrency(e.target.value)} />
            </div>
          </div>
        </Section>

        {/* ── Defaults ── */}
        <Section title="Default Values">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Default GST (%)</label>
              <input type="number" step="0.1" className="input-field" value={defaultGst}
                onChange={e => setDefaultGst(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Default Interest (% /month)</label>
              <input type="number" step="0.1" className="input-field" value={defaultInterest}
                onChange={e => setDefaultInterest(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Gold Rate Unit</label>
              <select className="input-field" value={rateUnit} onChange={e => setRateUnit(e.target.value as 'per_gram' | 'per_10g')}>
                <option value="per_gram">Per Gram</option>
                <option value="per_10g">Per 10 Grams</option>
              </select>
            </div>
          </div>
        </Section>

        {/* ── Purity Options ── */}
        <Section title="Purity Options">
          <p className="text-xs text-gray-500 mb-3">These appear as choices in loan and sale forms. Drag to reorder.</p>
          <div className="space-y-1.5 mb-3">
            {purities.map((p, i) => (
              <div key={p} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                <div className="flex flex-col gap-0.5 mr-1">
                  <button onClick={() => handleMovePurity(i, -1)} disabled={i === 0}
                    className="text-gray-300 hover:text-gray-600 disabled:opacity-20 leading-none">
                    <GripVertical size={14} className="rotate-90" />
                  </button>
                </div>
                <span className="flex-1 text-sm font-medium text-gray-800">{p}</span>
                <button onClick={() => handleRemovePurity(p)}
                  className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors">
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              className="input-field flex-1"
              placeholder='e.g. 21K (875) or "Silver 999"'
              value={newPurity}
              onChange={e => setNewPurity(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAddPurity(); }}
            />
            <button onClick={handleAddPurity} className="btn-secondary">
              <Plus size={15} /> Add
            </button>
          </div>
        </Section>

        {/* ── Change Password ── */}
        <Section title="Change Password">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Current Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="input-field pr-10"
                  value={currentPwd}
                  onChange={e => setCurrentPwd(e.target.value)}
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">New Password</label>
                <input type="password" className="input-field" value={newPwd} onChange={e => setNewPwd(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Confirm New Password</label>
                <input type="password" className="input-field" value={confirmPwd}
                  onChange={e => setConfirmPwd(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleChangePassword(); }} />
              </div>
            </div>
            {pwdMsg && (
              <div className={`flex items-center gap-2 text-sm rounded-lg px-3 py-2 ${pwdMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {pwdMsg.type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
                {pwdMsg.text}
              </div>
            )}
            <button onClick={handleChangePassword} className="btn-secondary">
              Update Password
            </button>
          </div>
        </Section>

        {/* ── Export ── */}
        <Section title="Export Data">
          <p className="text-xs text-gray-500 mb-4">Download your records as CSV files for backup or reporting.</p>
          <div className="flex gap-3">
            <button onClick={handleExportDebt} className="btn-secondary">
              <Download size={15} /> Export Gold Loans
            </button>
            <button onClick={handleExportSales} className="btn-secondary">
              <Download size={15} /> Export Sales
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-6">
      <h2 className="text-sm font-semibold text-gray-900 mb-4">{title}</h2>
      {children}
    </div>
  );
}
