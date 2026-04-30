import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

interface Settings {
  shop_name: string;
  purity_options: string[];
  default_gst: number;
  default_interest_rate: number;
  gold_rate_unit: 'per_gram' | 'per_10g';
  currency: string;
}

interface SettingsContextType {
  settings: Settings;
  reload: () => void;
}

const defaultSettings: Settings = {
  shop_name: 'माते श्री',
  purity_options: ['24K (999)', '22K (916)', '18K (750)', '14K (585)', 'Silver 925'],
  default_gst: 3,
  default_interest_rate: 2,
  gold_rate_unit: 'per_gram',
  currency: '₹',
};

const SettingsContext = createContext<SettingsContextType>({
  settings: defaultSettings,
  reload: () => {},
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  const reload = useCallback(async () => {
    if (!window.api) return;
    const all = await window.api.settings.getAll();
    setSettings({
      shop_name: all.shop_name || 'My Jewellery Shop',
      purity_options: JSON.parse(all.purity_options || '[]'),
      default_gst: parseFloat(all.default_gst || '3'),
      default_interest_rate: parseFloat(all.default_interest_rate || '2'),
      gold_rate_unit: (all.gold_rate_unit as 'per_gram' | 'per_10g') || 'per_gram',
      currency: all.currency || '₹',
    });
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return (
    <SettingsContext.Provider value={{ settings, reload }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
