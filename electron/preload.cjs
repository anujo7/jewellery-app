const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Settings
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  },
  // Auth
  auth: {
    isFirstRun: () => ipcRenderer.invoke('auth:isFirstRun'),
    setup: (shopName, passwordHash, resetKey) => ipcRenderer.invoke('auth:setup', shopName, passwordHash, resetKey),
    getPasswordHash: () => ipcRenderer.invoke('auth:getPasswordHash'),
    getResetKey: () => ipcRenderer.invoke('auth:getResetKey'),
    updatePassword: (newHash) => ipcRenderer.invoke('auth:updatePassword', newHash),
  },
  // Customers
  customers: {
    getAll: () => ipcRenderer.invoke('customers:getAll'),
    getById: (id) => ipcRenderer.invoke('customers:getById', id),
    add: (firstName, lastName, phone) => ipcRenderer.invoke('customers:add', firstName, lastName, phone),
    search: (query) => ipcRenderer.invoke('customers:search', query),
  },
  // File upload
  file: {
    selectAndRead: () => ipcRenderer.invoke('file:selectAndRead'),
  },
  // Debt
  debt: {
    getAll: () => ipcRenderer.invoke('debt:getAll'),
    getById: (id) => ipcRenderer.invoke('debt:getById', id),
    add: (record) => ipcRenderer.invoke('debt:add', record),
    update: (id, record) => ipcRenderer.invoke('debt:update', id, record),
    delete: (id) => ipcRenderer.invoke('debt:delete', id),
    updateStatus: (id, status) => ipcRenderer.invoke('debt:updateStatus', id, status),
  },
  // Repayments
  repayments: {
    getByDebtId: (debtId) => ipcRenderer.invoke('repayments:getByDebtId', debtId),
    add: (debtId, amount, date, notes) => ipcRenderer.invoke('repayments:add', debtId, amount, date, notes),
    delete: (id) => ipcRenderer.invoke('repayments:delete', id),
  },
  // Sales
  sales: {
    getAll: () => ipcRenderer.invoke('sales:getAll'),
    add: (record) => ipcRenderer.invoke('sales:add', record),
    update: (id, record) => ipcRenderer.invoke('sales:update', id, record),
    delete: (id) => ipcRenderer.invoke('sales:delete', id),
    getSummary: () => ipcRenderer.invoke('sales:getSummary'),
  },
  // Dashboard
  dashboard: {
    stats: () => ipcRenderer.invoke('dashboard:stats'),
  },
  // Export
  export: {
    debtCsv: () => ipcRenderer.invoke('export:debtCsv'),
    salesCsv: () => ipcRenderer.invoke('export:salesCsv'),
  },
});
