export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatWeight(grams: number): string {
  return `${grams.toFixed(3)}g`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function today(): string {
  return new Date().toISOString().split('T')[0];
}

export function downloadCsv(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function calcSaleTotal(
  weightGrams: number,
  goldRate: number,
  rateUnit: 'per_gram' | 'per_10g',
  makingCharges: number,
  makingChargesType: 'fixed' | 'percent',
  gstPercent: number
): number {
  const ratePerGram = rateUnit === 'per_10g' ? goldRate / 10 : goldRate;
  const goldValue = weightGrams * ratePerGram;
  const making = makingChargesType === 'percent' ? (goldValue * makingCharges) / 100 : makingCharges;
  const subtotal = goldValue + making;
  const gst = (subtotal * gstPercent) / 100;
  return subtotal + gst;
}

/**
 * Calculate interest breakdown for a gold loan as of a given date.
 *
 * Rules:
 *  - Simple interest: principal × rate% per full calendar month elapsed.
 *  - Partial month (the current incomplete month):
 *      ≤ 7 days into the month  → no extra charge (grace period)
 *      8–∞ days into the month  → charge half a month's interest (rate/2)
 *  - No compound interest — interest is always on the original principal.
 *
 * Returns: { months, extraHalfMonth, principalInterest, lateInterest, totalInterest, totalDue }
 */
export function calcLoanInterest(
  principal: number,
  ratePerMonth: number,        // e.g. 2 means 2%
  dateGiven: string,           // 'YYYY-MM-DD'
  asOfDate: string = today()   // defaults to today
): {
  months: number;
  daysIntoCurrentMonth: number;
  extraHalfMonth: boolean;
  principalInterest: number;
  lateInterest: number;
  totalInterest: number;
  totalDue: number;
} {
  const start = new Date(dateGiven);
  const end = new Date(asOfDate);

  // Count full completed months using anniversary logic:
  // Month N is complete when we reach (start + N months) <= end.
  // e.g. loan on Apr 1 → month 1 completes May 1, month 2 completes Jun 1, etc.
  let months = 0;
  const next = new Date(start);
  while (true) {
    next.setMonth(next.getMonth() + 1);
    if (next <= end) {
      months++;
    } else {
      break;
    }
  }

  // `next` is now the start of the next (incomplete) month period.
  // Days elapsed since the last anniversary = days into the current partial month.
  // Roll next back 1 month to get the last anniversary date.
  const lastAnniversary = new Date(start);
  lastAnniversary.setMonth(lastAnniversary.getMonth() + months);
  const msPerDay = 1000 * 60 * 60 * 24;
  const daysIntoCurrentMonth = Math.floor((end.getTime() - lastAnniversary.getTime()) / msPerDay);

  const rate = ratePerMonth / 100;
  const principalInterest = +(principal * rate * months).toFixed(2);

  // Late surcharge: if more than 7 days past the last anniversary, charge half a month
  const extraHalfMonth = daysIntoCurrentMonth > 7;
  const lateInterest = extraHalfMonth ? +(principal * (rate / 2)).toFixed(2) : 0;

  const totalInterest = +(principalInterest + lateInterest).toFixed(2);
  const totalDue = +(principal + totalInterest).toFixed(2);

  return { months, daysIntoCurrentMonth, extraHalfMonth, principalInterest, lateInterest, totalInterest, totalDue };
}

/**
 * Build a chronological ledger for a loan with interest-first repayment allocation
 * and reducing balance interest. Each repayment is split: pay accrued interest first,
 * then reduce principal. Subsequent interest accrues on the (lower) remaining principal.
 */
export interface LedgerEvent {
  date: string;
  type: 'opening' | 'payment' | 'accrual';
  description: string;
  debit: number;          // amount added (loan disbursement)
  credit: number;         // total payment received
  interestAdded: number;  // interest accrued in this period
  interestPaid: number;   // portion of payment applied to interest
  principalPaid: number;  // portion of payment applied to principal
  principalBalance: number;
  interestBalance: number;
  repaymentId?: number;
  notes?: string;
}

export interface LedgerSummary {
  events: LedgerEvent[];
  currentPrincipal: number;
  currentInterest: number;
  currentTotalDue: number;
  totalPrincipalPaid: number;
  totalInterestPaid: number;
  totalInterestAccrued: number;
  totalRepaid: number;
}

export function computeLedger(
  record: { amount_given: number; interest_rate: number; date_given: string },
  repayments: Array<{ id: number; amount: number; date: string; notes?: string }>,
  asOfDate: string = today()
): LedgerSummary {
  const sorted = [...repayments].sort((a, b) =>
    new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const events: LedgerEvent[] = [];
  let principal = record.amount_given;
  let unpaidInterest = 0;
  let lastDate = record.date_given;

  events.push({
    date: record.date_given,
    type: 'opening',
    description: 'Loan disbursed (Principal)',
    debit: record.amount_given,
    credit: 0,
    interestAdded: 0,
    interestPaid: 0,
    principalPaid: 0,
    principalBalance: principal,
    interestBalance: 0,
  });

  let totalInterestPaid = 0;
  let totalInterestAccrued = 0;

  for (const rp of sorted) {
    // Accrue interest from lastDate to rp.date on current principal
    const accrued = principal > 0 && record.interest_rate > 0
      ? calcLoanInterest(principal, record.interest_rate, lastDate, rp.date).totalInterest
      : 0;
    unpaidInterest = +(unpaidInterest + accrued).toFixed(2);
    totalInterestAccrued = +(totalInterestAccrued + accrued).toFixed(2);

    // Interest-first allocation
    const interestPaid = +Math.min(rp.amount, unpaidInterest).toFixed(2);
    const principalPaid = +(rp.amount - interestPaid).toFixed(2);
    unpaidInterest = +(unpaidInterest - interestPaid).toFixed(2);
    principal = +Math.max(0, principal - principalPaid).toFixed(2);
    totalInterestPaid = +(totalInterestPaid + interestPaid).toFixed(2);
    lastDate = rp.date;

    events.push({
      date: rp.date,
      type: 'payment',
      description: rp.notes || 'Repayment',
      debit: 0,
      credit: rp.amount,
      interestAdded: accrued,
      interestPaid,
      principalPaid,
      principalBalance: principal,
      interestBalance: unpaidInterest,
      repaymentId: rp.id,
      notes: rp.notes,
    });
  }

  // Final accrual to asOfDate
  const finalAccrued = principal > 0 && record.interest_rate > 0
    ? calcLoanInterest(principal, record.interest_rate, lastDate, asOfDate).totalInterest
    : 0;
  unpaidInterest = +(unpaidInterest + finalAccrued).toFixed(2);
  totalInterestAccrued = +(totalInterestAccrued + finalAccrued).toFixed(2);

  const totalRepaid = sorted.reduce((s, r) => s + r.amount, 0);
  const totalPrincipalPaid = +(record.amount_given - principal).toFixed(2);

  return {
    events,
    currentPrincipal: principal,
    currentInterest: unpaidInterest,
    currentTotalDue: +(principal + unpaidInterest).toFixed(2),
    totalPrincipalPaid,
    totalInterestPaid,
    totalInterestAccrued,
    totalRepaid,
  };
}

export function generateResetKey(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let key = '';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) key += '-';
    key += chars[Math.floor(Math.random() * chars.length)];
  }
  return key;
}
