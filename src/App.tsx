import { useState } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { SettingsProvider } from './contexts/SettingsContext';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Debt from './pages/Debt';
import Insights from './pages/Insights';
import Sales from './pages/Sales';
import SettingsPage from './pages/Settings';

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const isElectron = typeof window !== 'undefined' && !!window.api;

  if (!isElectron) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">💎</div>
          <h1 className="text-xl font-bold text-gray-900">Jewellery Manager</h1>
          <p className="text-sm text-gray-500 mt-2">Run this app via Electron desktop</p>
          <p className="text-xs text-gray-400 mt-1">npm run dev</p>
        </div>
      </div>
    );
  }

  if (!loggedIn) {
    return <Login onLogin={() => setLoggedIn(true)} />;
  }

  return (
    <SettingsProvider>
      <HashRouter>
        <div className="flex h-screen bg-gray-50 overflow-hidden">
          <Sidebar />
          <main className="flex-1 flex flex-col overflow-hidden">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/debt" element={<Debt />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/sales" element={<Sales />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </main>
        </div>
      </HashRouter>
    </SettingsProvider>
  );
}
