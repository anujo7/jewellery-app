export interface DebtRecord {
  id: number;
  customer_id: number;
  customer_name: string;
  customer_first_name: string;
  customer_last_name: string;
  customer_phone: string;
  customer_address: string;
  customer_aadhaar_image: string | null;
  item_description: string;
  weight_grams: number;
  purity: string;
  amount_given: number;
  interest_rate: number;
  date_given: string;
  due_date: string | null;
  status: 'Active' | 'Partially Repaid' | 'Closed';
  notes: string;
  total_repaid: number;
  created_at: string;
}

export interface Repayment {
  id: number;
  debt_id: number;
  amount: number;
  date: string;
  notes: string;
  created_at: string;
}

export interface SaleRecord {
  id: number;
  date: string;
  customer_name: string;
  item_description: string;
  weight_grams: number;
  purity: string;
  gold_rate: number;
  rate_unit: 'per_gram' | 'per_10g';
  making_charges: number;
  making_charges_type: 'fixed' | 'percent';
  gst_percent: number;
  total_amount: number;
  payment_mode: 'Cash' | 'UPI' | 'Credit' | 'Cheque';
  notes: string;
  created_at: string;
}

export interface Customer {
  id: number;
  first_name: string;
  last_name: string;
  name: string;
  phone: string;
  address: string;
  aadhaar_image: string | null;
  created_at: string;
}

export interface AppSettings {
  shop_name: string;
  password_hash: string;
  reset_key: string;
  first_run: string;
  purity_options: string;
  default_gst: string;
  default_interest_rate: string;
  gold_rate_unit: string;
  currency: string;
}

declare global {
  interface Window {
    api: {
      settings: {
        get: (key: string) => Promise<string | null>;
        getAll: () => Promise<AppSettings>;
        set: (key: string, value: string) => Promise<boolean>;
      };
      auth: {
        isFirstRun: () => Promise<boolean>;
        setup: (shopName: string, passwordHash: string, resetKey: string) => Promise<boolean>;
        getPasswordHash: () => Promise<string>;
        getResetKey: () => Promise<string>;
        updatePassword: (newHash: string) => Promise<boolean>;
      };
      customers: {
        getAll: () => Promise<Customer[]>;
        getById: (id: number) => Promise<Customer>;
        add: (firstName: string, lastName: string, phone: string) => Promise<number>;
        search: (query: string) => Promise<Customer[]>;
      };
      file: {
        selectAndRead: () => Promise<{ data: string; name: string } | null>;
      };
      debt: {
        getAll: () => Promise<DebtRecord[]>;
        getById: (id: number) => Promise<DebtRecord>;
        add: (record: Omit<DebtRecord, 'id' | 'customer_id' | 'total_repaid' | 'created_at' | 'customer_name' | 'customer_address' | 'customer_aadhaar_image'> & { customer_address?: string; aadhaar_image?: string | null }) => Promise<number>;
        update: (id: number, record: Partial<DebtRecord>) => Promise<boolean>;
        delete: (id: number) => Promise<boolean>;
        updateStatus: (id: number, status: string) => Promise<boolean>;
      };
      repayments: {
        getByDebtId: (debtId: number) => Promise<Repayment[]>;
        add: (debtId: number, amount: number, date: string, notes: string) => Promise<number>;
        delete: (id: number) => Promise<boolean>;
      };
      sales: {
        getAll: () => Promise<SaleRecord[]>;
        add: (record: Omit<SaleRecord, 'id' | 'created_at'>) => Promise<number>;
        update: (id: number, record: Partial<SaleRecord>) => Promise<boolean>;
        delete: (id: number) => Promise<boolean>;
        getSummary: () => Promise<Array<{ month: string; count: number; total_weight: number; total_revenue: number }>>;
      };
      dashboard: {
        stats: () => Promise<{
          activeDebts: { count: number; weight: number; amount: number };
          todaySales: { count: number; total: number };
          monthSales: { total: number };
        }>;
      };
      export: {
        debtCsv: () => Promise<string>;
        salesCsv: () => Promise<string>;
      };
    };
  }
}
