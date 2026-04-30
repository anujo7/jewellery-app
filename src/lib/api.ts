export function isElectron(): boolean {
  return typeof window !== 'undefined' && typeof window.api !== 'undefined';
}

export const api = typeof window !== 'undefined' && window.api ? window.api : null;
