import { useState, useEffect } from 'react';
import bcrypt from 'bcryptjs';
import { Eye, EyeOff, Gem, AlertCircle, Copy, Check } from 'lucide-react';
import { generateResetKey } from '../lib/utils';

interface LoginProps {
  onLogin: () => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [isFirstRun, setIsFirstRun] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'login' | 'setup' | 'reset'>('login');

  // Setup form
  const [shopName, setShopName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [generatedResetKey, setGeneratedResetKey] = useState('');
  const [keyCopied, setKeyCopied] = useState(false);
  const [showSetupKey, setShowSetupKey] = useState(false);

  // Login form
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Reset form
  const [resetKey, setResetKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirm, setNewConfirm] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    window.api.auth.isFirstRun().then(first => {
      setIsFirstRun(first);
      if (first) {
        setMode('setup');
        setGeneratedResetKey(generateResetKey());
      }
    });
  }, []);

  const handleSetup = async () => {
    setError('');
    if (!shopName.trim()) { setError('Shop name is required'); return; }
    if (setupPassword.length < 4) { setError('Password must be at least 4 characters'); return; }
    if (setupPassword !== setupConfirm) { setError('Passwords do not match'); return; }
    if (!showSetupKey) { setShowSetupKey(true); return; }
    setLoading(true);
    const hash = await bcrypt.hash(setupPassword, 10);
    await window.api.auth.setup(shopName.trim(), hash, generatedResetKey);
    setLoading(false);
    onLogin();
  };

  const handleLogin = async () => {
    setError('');
    if (!password) { setError('Enter your password'); return; }
    setLoading(true);
    const hash = await window.api.auth.getPasswordHash();
    const ok = await bcrypt.compare(password, hash);
    setLoading(false);
    if (ok) { onLogin(); }
    else { setError('Incorrect password'); setPassword(''); }
  };

  const handleReset = async () => {
    setError('');
    const stored = await window.api.auth.getResetKey();
    if (resetKey.trim().toUpperCase() !== stored.toUpperCase()) {
      setError('Invalid reset key');
      return;
    }
    if (newPassword.length < 4) { setError('Password must be at least 4 characters'); return; }
    if (newPassword !== newConfirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    const hash = await bcrypt.hash(newPassword, 10);
    await window.api.auth.updatePassword(hash);
    setLoading(false);
    setMode('login');
    setPassword('');
    setError('');
  };

  const copyKey = () => {
    navigator.clipboard.writeText(generatedResetKey);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  };

  if (isFirstRun === null) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gray-200 border-t-gray-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-gold-500 rounded-2xl shadow-lg mb-4">
            <Gem size={28} className="text-white" />
          </div>
          <h1 className="shop-name text-3xl text-gray-900">माते श्री</h1>
          <p className="text-xs font-medium tracking-widest text-gold-500 uppercase mt-1 mb-1">Jewellery Manager</p>
          <p className="text-sm text-gray-500 mt-1">
            {mode === 'setup' ? 'Set up your shop' : mode === 'reset' ? 'Reset password' : 'Welcome back'}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
          {/* ── Setup ── */}
          {mode === 'setup' && !showSetupKey && (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Shop Name</label>
                <input
                  className="input-field"
                  placeholder="e.g. Ravi Gold House"
                  value={shopName}
                  onChange={e => setShopName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input-field pr-10"
                    placeholder="Create a password"
                    value={setupPassword}
                    onChange={e => setSetupPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Repeat password"
                  value={setupConfirm}
                  onChange={e => setSetupConfirm(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSetup(); }}
                />
              </div>
            </>
          )}

          {/* ── Setup — show reset key ── */}
          {mode === 'setup' && showSetupKey && (
            <div>
              <p className="text-sm text-gray-700 mb-3">
                <strong>Save this reset key!</strong> You'll need it if you ever forget your password.
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3">
                <code className="text-base font-mono font-bold text-gray-900 tracking-wider">{generatedResetKey}</code>
                <button onClick={copyKey} className="shrink-0 text-gray-500 hover:text-gray-700">
                  {keyCopied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">Write this down and keep it safe. It cannot be recovered.</p>
            </div>
          )}

          {/* ── Login ── */}
          {mode === 'login' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field pr-10"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleLogin(); }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {/* ── Reset ── */}
          {mode === 'reset' && (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Reset Key</label>
                <input
                  className="input-field font-mono"
                  placeholder="XXXX-XXXX-XXXX"
                  value={resetKey}
                  onChange={e => setResetKey(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">New Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Confirm New Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={newConfirm}
                  onChange={e => setNewConfirm(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleReset(); }}
                />
              </div>
            </>
          )}

          {error && (
            <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          <button
            onClick={mode === 'setup' ? handleSetup : mode === 'login' ? handleLogin : handleReset}
            disabled={loading}
            className="btn-primary w-full justify-center"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : mode === 'setup' ? (showSetupKey ? 'Get Started' : 'Continue') :
              mode === 'login' ? 'Sign In' : 'Reset Password'}
          </button>

          {mode === 'login' && (
            <button
              onClick={() => { setMode('reset'); setError(''); }}
              className="w-full text-center text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              Forgot password?
            </button>
          )}
          {mode === 'reset' && (
            <button
              onClick={() => { setMode('login'); setError(''); }}
              className="w-full text-center text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
