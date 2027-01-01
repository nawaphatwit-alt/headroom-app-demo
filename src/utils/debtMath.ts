import {
  ActiveDebtEntry,
  AppLanguage,
  AssetCategory,
  AssetItem,
  CardNetwork,
  CardPaymentRecord,
  CreditCardItem,
  CreditCardType,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  FinanceState,
  HeadroomMode,
  IncomeItem,
  InstallmentLoanLine,
  InstallmentLoanType,
  InterestType,
  LoanCalculation,
  LoanPaymentRecord,
  MonthSummary,
  ReceivableItem,
  UpcomingBillAlert,
  VerdictLevel,
} from '../types/debt';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const EN_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const CATEGORY_LABELS: Record<DebtCategory, string> = {
  fixed: 'Fix รายเดือน',
  installment: 'หนี้ผ่อน',
  oneoff: 'หนี้รอบนี้',
};

export const CATEGORY_LABELS_I18N: Record<AppLanguage, Record<DebtCategory, string>> = {
  th: {
    fixed: 'Fix รายเดือน',
    installment: 'หนี้ผ่อน',
    oneoff: 'หนี้รอบนี้',
  },
  en: {
    fixed: 'Fixed Monthly',
    installment: 'Installment',
    oneoff: 'One-Off',
  },
};

export const INTEREST_LABELS_I18N: Record<AppLanguage, Record<InterestType, string>> = {
  th: {
    zero: '0% ไม่มีดอกเบี้ย',
    flat: 'ดอกเบี้ยคงที่ (Flat)',
    effective: 'ลดต้นลดดอก (Effective)',
  },
  en: {
    zero: '0% Interest-Free',
    flat: 'Flat Rate',
    effective: 'Reducing Balance',
  },
};

export const DSR_SAFE_LIMIT = 35;
export const DSR_CAUTION_LIMIT = 50;

export function getCategoryLabel(category: DebtCategory, lang: AppLanguage = 'th'): string {
  return CATEGORY_LABELS_I18N[lang][category];
}

export function getInterestLabel(type: InterestType, lang: AppLanguage = 'th'): string {
  return INTEREST_LABELS_I18N[lang][type];
}

export const CARD_TYPE_LABELS_I18N: Record<AppLanguage, Record<CreditCardType, string>> = {
  th: {
    credit: 'บัตรเครดิต',
    cash: 'บัตรกดเงินสด',
    paylater: 'วงเงินผ่อน (PayLater)',
    loan: 'สินเชื่อหมุนเวียน',
  },
  en: {
    credit: 'Credit Card',
    cash: 'Cash Card',
    paylater: 'PayLater Line',
    loan: 'Revolving Loan',
  },
};

export const CARD_NETWORK_LABELS: Record<CardNetwork, string> = {
  visa: 'VISA',
  mastercard: 'Mastercard',
  jcb: 'JCB',
  unionpay: 'UnionPay',
  other: 'Other',
};

export function getCardTypeLabel(
  type: CreditCardType = 'credit',
  lang: AppLanguage = 'th'
): string {
  return CARD_TYPE_LABELS_I18N[lang][type];
}

export function getCardNetworkLabel(network?: CardNetwork): string {
  if (!network || network === 'other') return '';
  return CARD_NETWORK_LABELS[network];
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, month: m };
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function addMonths(monthKey: string, delta: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return formatMonthKey(nextYear, nextMonth);
}

export function monthDiff(fromKey: string, toKey: string): number {
  const a = parseMonthKey(fromKey);
  const b = parseMonthKey(toKey);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function formatThaiMonthShort(monthKey: string, lang: AppLanguage = 'th'): string {
  const { year, month } = parseMonthKey(monthKey);
  if (lang === 'en') {
    return `${EN_MONTHS_SHORT[month - 1]} ${String(year).slice(-2)}`;
  }
  const beShort = String(year + 543).slice(-2);
  return `${THAI_MONTHS_SHORT[month - 1]} ${beShort}`;
}

export function formatThaiMonthFull(monthKey: string, lang: AppLanguage = 'th'): string {
  const { year, month } = parseMonthKey(monthKey);
  if (lang === 'en') {
    return `${EN_MONTHS_FULL[month - 1]} ${year}`;
  }
  return `${THAI_MONTHS_FULL[month - 1]} ${year + 543}`;
}

export function formatDateDisplay(dateKey: string, lang: AppLanguage = 'th'): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return dateKey;
  const [y, m, d] = parts;
  if (lang === 'en') {
    return `${d} ${EN_MONTHS_SHORT[m - 1]} ${y}`;
  }
  return `${d} ${THAI_MONTHS_SHORT[m - 1]} ${y + 543}`;
}

/**
 * Satang-safe currency rounding to 2 decimal places, preventing IEEE-754 drift.
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Sanitize user decimal input allowing digits, optional commas, and at most one decimal point with up to 2 decimal digits.
 */
export function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  const intPart = cleaned.slice(0, dotIdx);
  const decPart = cleaned
    .slice(dotIdx + 1)
    .replace(/\./g, '')
    .replace(/,/g, '')
    .slice(0, 2);
  return `${intPart}.${decPart}`;
}

/**
 * Parse currency string (allowing commas and 2 decimals) into a non-negative 2-decimal number.
 */
export function parseCurrencyInput(raw: string): number {
  const normalized = raw.replace(/,/g, '').trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return roundCurrency(Math.max(0, parsed));
}

/**
 * Format a numeric value for pre-filling decimal text inputs (preserves up to 2 decimals without trailing .00 unless needed).
 */
export function formatCurrencyInputValue(value: number): string {
  const rounded = roundCurrency(value);
  if (rounded === 0) return '0';
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function formatTHB(value: number, showSign = false): string {
  const rounded = roundCurrency(value);
  const abs = Math.abs(rounded).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (rounded < 0) return `-฿${abs}`;
  if (showSign && rounded > 0) return `+฿${abs}`;
  return `฿${abs}`;
}

export function formatNumber(value: number, decimals = 2): string {
  const safeVal = decimals === 2 ? roundCurrency(value) : value;
  return safeVal.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Calculate installment payment for 0%, Flat Rate, or Effective Rate (Reducing Balance) with 2-decimal precision.
 */
export function calculateLoan(
  principal: number,
  annualRate: number,
  months: number,
  interestType: InterestType
): LoanCalculation {
  const safePrincipal = roundCurrency(Math.max(0, principal));
  const safeMonths = Math.max(1, Math.round(months));
  const safeRate = interestType === 'zero' ? 0 : Math.max(0, annualRate);

  if (safePrincipal <= 0) {
    return {
      principal: 0,
      annualRate: safeRate,
      months: safeMonths,
      interestType,
      monthlyPayment: 0,
      totalPayment: 0,
      totalInterest: 0,
    };
  }

  if (interestType === 'zero' || safeRate === 0) {
    const monthlyPayment = roundCurrency(safePrincipal / safeMonths);
    return {
      principal: safePrincipal,
      annualRate: 0,
      months: safeMonths,
      interestType,
      monthlyPayment,
      totalPayment: safePrincipal,
      totalInterest: 0,
    };
  }

  if (interestType === 'flat') {
    const totalInterest = roundCurrency(safePrincipal * (safeRate / 100) * (safeMonths / 12));
    const totalPayment = roundCurrency(safePrincipal + totalInterest);
    const monthlyPayment = roundCurrency(totalPayment / safeMonths);
    return {
      principal: safePrincipal,
      annualRate: safeRate,
      months: safeMonths,
      interestType,
      monthlyPayment,
      totalPayment,
      totalInterest,
    };
  }

  // Effective rate (Reducing Balance / Standard Annuity Formula)
  const monthlyRate = safeRate / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, safeMonths);
  const exactMonthly = (safePrincipal * monthlyRate * factor) / (factor - 1);
  const monthlyPayment = roundCurrency(exactMonthly);
  const totalPayment = roundCurrency(exactMonthly * safeMonths);
  const totalInterest = roundCurrency(Math.max(0, totalPayment - safePrincipal));

  return {
    principal: safePrincipal,
    annualRate: safeRate,
    months: safeMonths,
    interestType,
    monthlyPayment,
    totalPayment,
    totalInterest,
  };
}

export function evaluateVerdict(
  income: number,
  totalDebt: number,
  headroom: number,
  safeLimit = DSR_SAFE_LIMIT,
  cautionLimit = DSR_CAUTION_LIMIT
): VerdictLevel {
  if (income <= 0) return 'unconfigured';
  const dsr = (totalDebt / income) * 100;
  if (headroom <= 0 || dsr >= cautionLimit) return 'tight';
  if (dsr >= safeLimit || headroom < income * 0.12) return 'caution';
  return 'safe';
}

export function getVerdictCopy(
  verdict: VerdictLevel,
  lang: AppLanguage = 'th',
  safeLimit = DSR_SAFE_LIMIT,
  cautionLimit = DSR_CAUTION_LIMIT
): { label: string; description: string } {
  if (lang === 'en') {
    switch (verdict) {
      case 'safe':
        return {
          label: 'Safe to add debt',
          description: `Debt ratio is within your ${safeLimit}% safe ceiling.`,
        };
      case 'caution':
        return {
          label: 'Getting tight',
          description: `Debt ratio is approaching your ${cautionLimit}% ceiling. Review reserves first.`,
        };
      case 'tight':
        return {
          label: 'Not recommended',
          description: `Debt exceeds your ${cautionLimit}% limit or headroom is depleted.`,
        };
      default:
        return {
          label: 'Set income to evaluate',
          description: 'Add your monthly income to see how much extra debt fits safely.',
        };
    }
  }

  switch (verdict) {
    case 'safe':
      return {
        label: 'เปิดหนี้เพิ่มได้',
        description: `ภาระหนี้อยู่ในเพดานปลอดภัย (ไม่เกิน ${safeLimit}% ของรายได้)`,
      };
    case 'caution':
      return {
        label: 'เริ่มตึงมือ ควรระวัง',
        description: `ภาระหนี้ใกล้เพดาน ${cautionLimit}% หรือเงินเหลือน้อย ก่อนผ่อนเพิ่มควรเช็กงบสำรอง`,
      };
    case 'tight':
      return {
        label: 'ไม่แนะนำให้เพิ่มหนี้',
        description: `ภาระหนี้เกินเพดาน ${cautionLimit}% ของรายได้ หรือเงินเหลือไม่พอใช้`,
      };
    default:
      return {
        label: 'ระบุรายได้เพื่อคำนวณ',
        description: 'กรอกรายได้ต่อเดือน เพื่อดูว่าพอจะเปิดหนี้เพิ่มได้ไหม',
      };
  }
}

export function isIncomeActiveInMonth(income: IncomeItem, monthKey: string): boolean {
  const diff = monthDiff(income.startMonth, monthKey);
  if (income.recurring) return diff >= 0;
  return diff === 0;
}

export function getMonthlyIncomeTotal(
  incomes: IncomeItem[],
  legacyMonthlyIncome: number,
  monthKey: string
): number {
  if (incomes.length === 0) return Math.max(0, legacyMonthlyIncome);
  return incomes.reduce(
    (sum, inc) => (isIncomeActiveInMonth(inc, monthKey) ? sum + inc.amount : sum),
    0
  );
}

export function getInstallmentMetrics(item: DebtItem) {
  const hasPrepayments = Boolean(item.extraPrepayments && item.extraPrepayments.length > 0);
  const hasEarlyPayoff = Boolean(item.earlyPayoff);

  if (hasPrepayments || hasEarlyPayoff) {
    const sched = buildInstallmentAmortization(item);
    const total = Math.max(1, sched.rows.length);
    const initialPaid = sched.initialPaidInstallments;
    const remainingScheduled = Math.max(1, total - initialPaid);
    const endMonth = sched.payoffMonthKey;
    const paidCount = sched.paidCount;
    const remainingCount = sched.remainingCount;
    const remainingBalance = item.earlyPayoff?.settledImmediately
      ? 0
      : roundCurrency(sched.remainingPrincipal + sched.remainingInterest);
    return {
      total,
      initialPaid,
      remainingScheduled,
      endMonth,
      paidCount,
      remainingCount,
      remainingBalance,
      remainingPrincipal: sched.remainingPrincipal,
      totalInterest: sched.totalInterest,
      monthsSaved: sched.monthsSaved,
      interestSaved: sched.interestSaved,
      isEarlyClosed: sched.isEarlyClosed,
    };
  }

  const total = Math.max(1, item.totalInstallments ?? 1);
  const initialPaid = Math.min(total - 1, Math.max(0, item.initialPaidInstallments ?? 0));
  const remainingScheduled = total - initialPaid;
  const endMonth = addMonths(item.startMonth, remainingScheduled - 1);

  const validPaidInWindow = item.paidMonths.filter((mk) => {
    const diff = monthDiff(item.startMonth, mk);
    return diff >= 0 && diff < remainingScheduled;
  }).length;

  const paidCount = Math.min(total, initialPaid + validPaidInWindow);
  const remainingCount = Math.max(0, total - paidCount);
  const remainingBalance = roundCurrency(remainingCount * item.amount);

  let totalInterest = 0;
  if (item.principal && item.principal > 0) {
    const calc = calculateLoan(
      item.principal,
      item.interestRate ?? 0,
      total,
      item.interestType ?? 'zero'
    );
    totalInterest = calc.totalInterest;
  }

  return {
    total,
    initialPaid,
    remainingScheduled,
    endMonth,
    paidCount,
    remainingCount,
    remainingBalance,
    remainingPrincipal:
      item.principal && item.principal > 0
        ? roundCurrency((item.principal * remainingCount) / total)
        : remainingBalance,
    totalInterest,
    monthsSaved: 0,
    interestSaved: 0,
    isEarlyClosed: false,
  };
}

/**
 * Effective monthly payment for a DebtItem in a given monthKey, respecting
 * early lump-sum payoff (remainingPrincipal + 1 month next interest) and
 * extra principal prepayments that shorten the final installment.
 */
export function getEffectiveItemAmountInMonth(item: DebtItem, monthKey: string): number {
  if (item.category !== 'installment') return roundCurrency(item.amount);
  if (item.earlyPayoff) {
    if (monthKey === item.earlyPayoff.monthKey) {
      return roundCurrency(item.earlyPayoff.totalAmount);
    }
    if (monthKey > item.earlyPayoff.monthKey) return 0;
  }
  if (item.extraPrepayments && item.extraPrepayments.length > 0) {
    const sched = buildInstallmentAmortization(item, monthKey);
    const row = sched.rows.find((r) => r.monthKey === monthKey);
    return row ? roundCurrency(row.payment) : 0;
  }
  return roundCurrency(item.amount);
}

export function isItemActiveInMonth(item: DebtItem, monthKey: string): boolean {
  const diff = monthDiff(item.startMonth, monthKey);
  if (item.category === 'oneoff') return diff === 0;
  if (item.category === 'fixed') return diff >= 0;
  if (item.earlyPayoff) {
    if (monthKey > item.earlyPayoff.monthKey) return false;
    if (monthKey === item.earlyPayoff.monthKey) return true;
  }
  const metrics = getInstallmentMetrics(item);
  return diff >= 0 && monthKey <= metrics.endMonth;
}

function clampDayInMonth(year: number, month: number, day: number): number {
  const maxDay = new Date(year, month, 0).getDate();
  return Math.min(maxDay, Math.max(1, Math.round(day)));
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatDateKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export interface CardStatementWindow {
  dueMonthKey: string;
  statementMonthKey: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  openStart: string;
  openEnd: string;
}

export interface CardTransactionBillingInfo {
  rolloverEnabled: boolean;
  /** True when rollover is enabled and tx day is strictly after card statementDay */
  rolledOver: boolean;
  /** Clamped statement cutoff day for the transaction's month */
  clampedStatementDay: number;
  /** YYYY-MM-DD statement closing date in the transaction's calendar month */
  statementCutoffDate: string;
  /** Statement closing month (YYYY-MM); shifts +1 month when rolledOver is true */
  statementMonth: string;
  /** Effective payment due month (YYYY-MM) matching getCardStatementWindow */
  dueMonth: string;
}

/**
 * Whether statement-date rollover is enabled on a card (defaults to true for all credit & cash cards).
 */
export function isCardRolloverEnabled(card: Pick<CreditCardItem, 'rolloverAfterStatement'>): boolean {
  return card.rolloverAfterStatement !== false;
}

/**
 * Resolve which statement month and payment due month a card transaction on `dateKey` (YYYY-MM-DD)
 * belongs to. Strictly after `statementDay` (`txDay > clampedStatementDay`) rolls over to next month.
 */
export function resolveCardTransactionBilling(
  card: Pick<CreditCardItem, 'statementDay' | 'dueDay' | 'rolloverAfterStatement'>,
  dateKey: string
): CardTransactionBillingInfo {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? dateKey
    : `${dateKey.slice(0, 7)}-01`;
  const [yStr, mStr, dStr] = safeDate.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  const txDay = Number(dStr) || 1;
  const txMonth = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const clampedStatementDay = clampDayInMonth(year, month, card.statementDay);
  const statementCutoffDate = formatDateKey(year, month, clampedStatementDay);
  const rolloverEnabled = isCardRolloverEnabled(card);

  if (!rolloverEnabled) {
    return {
      rolloverEnabled: false,
      rolledOver: false,
      clampedStatementDay,
      statementCutoffDate,
      statementMonth: txMonth,
      dueMonth: txMonth,
    };
  }

  const rolledOver = txDay > clampedStatementDay;
  const statementMonth = rolledOver ? addMonths(txMonth, 1) : txMonth;
  const dueMonth =
    card.dueDay > card.statementDay ? statementMonth : addMonths(statementMonth, 1);

  return {
    rolloverEnabled: true,
    rolledOver,
    clampedStatementDay,
    statementCutoffDate,
    statementMonth,
    dueMonth,
  };
}

export function getLoanTypeLabel(
  loanType: InstallmentLoanType | undefined,
  lang: AppLanguage = 'th'
): string {
  const isEn = lang === 'en';
  switch (loanType ?? 'personal') {
    case 'revolving':
      return isEn ? 'Revolving / Cash Line' : 'วงเงินหมุนเวียน';
    case 'asset':
      return isEn ? 'Auto / Home Loan' : 'สินเชื่อรถ / บ้าน';
    case 'goods':
      return isEn ? 'Installment Finance' : 'ผ่อนสินค้า';
    case 'personal':
    default:
      return isEn ? 'Personal Loan' : 'สินเชื่อส่วนบุคคล';
  }
}

export interface LoanDrawdownBillingInfo {
  rolloverEnabled: boolean;
  rolledOver: boolean;
  clampedStatementDay: number | null;
  statementCutoffDate: string | null;
  statementMonth: string;
  dueMonth: string;
  firstPaymentDate: string;
}

export function isLoanRolloverEnabled(
  line: Pick<InstallmentLoanLine, 'statementDay' | 'rolloverAfterStatement'>
): boolean {
  return Boolean(line.statementDay && line.statementDay >= 1) && line.rolloverAfterStatement === true;
}

/**
 * Resolve the first billing month and first payment date for a loan drawdown taken on `loanDateKey` (YYYY-MM-DD).
 * By default (rolloverAfterStatement = false), repayment starts immediately in the borrow month (`txMonth`).
 * When rolloverAfterStatement is explicitly enabled, drawdowns after statementDay roll to the next cycle.
 */
export function resolveLoanDrawdownBilling(
  line: Pick<InstallmentLoanLine, 'statementDay' | 'dueDay' | 'rolloverAfterStatement'>,
  loanDateKey: string
): LoanDrawdownBillingInfo {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(loanDateKey)
    ? loanDateKey
    : `${loanDateKey.slice(0, 7)}-01`;
  const [yStr, mStr, dStr] = safeDate.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  const txDay = Number(dStr) || 1;
  const txMonth = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const safeDueDay = Math.min(31, Math.max(1, Math.round(line.dueDay) || 25));

  if (!isLoanRolloverEnabled(line)) {
    const dueMonth = txMonth;
    const dueParts = parseMonthKey(dueMonth);
    const firstPaymentDate = formatDateKey(
      dueParts.year,
      dueParts.month,
      clampDayInMonth(dueParts.year, dueParts.month, safeDueDay)
    );
    return {
      rolloverEnabled: false,
      rolledOver: false,
      clampedStatementDay: line.statementDay
        ? clampDayInMonth(year, month, line.statementDay)
        : null,
      statementCutoffDate: line.statementDay
        ? formatDateKey(year, month, clampDayInMonth(year, month, line.statementDay))
        : null,
      statementMonth: txMonth,
      dueMonth,
      firstPaymentDate,
    };
  }

  const stmtDay = line.statementDay!;
  const clampedStatementDay = clampDayInMonth(year, month, stmtDay);
  const statementCutoffDate = formatDateKey(year, month, clampedStatementDay);
  const rolledOver = txDay > clampedStatementDay;
  const statementMonth = rolledOver ? addMonths(txMonth, 1) : txMonth;
  const dueMonth = safeDueDay > stmtDay ? statementMonth : addMonths(statementMonth, 1);
  const dueParts = parseMonthKey(dueMonth);
  const firstPaymentDate = formatDateKey(
    dueParts.year,
    dueParts.month,
    clampDayInMonth(dueParts.year, dueParts.month, safeDueDay)
  );

  return {
    rolloverEnabled: true,
    rolledOver,
    clampedStatementDay,
    statementCutoffDate,
    statementMonth,
    dueMonth,
    firstPaymentDate,
  };
}

/**
 * Compute the statement billing period whose balance falls due in `dueMonthKey`,
 * plus the currently open unbilled period immediately following `periodEnd`.
 */
export function getCardStatementWindow(
  card: CreditCardItem,
  dueMonthKey: string
): CardStatementWindow {
  const statementMonthKey =
    card.dueDay > card.statementDay ? dueMonthKey : addMonths(dueMonthKey, -1);
  const prevStatementMonthKey = addMonths(statementMonthKey, -1);
  const nextStatementMonthKey = addMonths(statementMonthKey, 1);

  const stmt = parseMonthKey(statementMonthKey);
  const prevStmt = parseMonthKey(prevStatementMonthKey);
  const nextStmt = parseMonthKey(nextStatementMonthKey);
  const due = parseMonthKey(dueMonthKey);

  const prevCutDate = formatDateKey(
    prevStmt.year,
    prevStmt.month,
    clampDayInMonth(prevStmt.year, prevStmt.month, card.statementDay)
  );
  const periodStart = addDaysToDateKey(prevCutDate, 1);
  const periodEnd = formatDateKey(
    stmt.year,
    stmt.month,
    clampDayInMonth(stmt.year, stmt.month, card.statementDay)
  );
  const dueDate = formatDateKey(
    due.year,
    due.month,
    clampDayInMonth(due.year, due.month, card.dueDay)
  );
  const openStart = addDaysToDateKey(periodEnd, 1);
  const openEnd = formatDateKey(
    nextStmt.year,
    nextStmt.month,
    clampDayInMonth(nextStmt.year, nextStmt.month, card.statementDay)
  );

  return {
    dueMonthKey,
    statementMonthKey,
    periodStart,
    periodEnd,
    dueDate,
    openStart,
    openEnd,
  };
}

export function getCreditCardUsage(
  card: CreditCardItem,
  items: DebtItem[],
  monthKey: string,
  expenses: DailyExpenseItem[] = [],
  cardPayments: CardPaymentRecord[] = [],
  receivables: ReceivableItem[] = []
) {
  const linkedItems = items.filter((i) => i.cardId === card.id);
  const initialUsed = roundCurrency(Math.max(0, card.initialUsedBalance ?? 0));
  const cycleWindow = getCardStatementWindow(card, monthKey);
  let linkedUsedCredit = 0;
  let linkedDebtDue = 0;
  let unpaidLinkedDebtDue = 0;
  let settledViaCardBillLinked = 0;
  let activeCount = 0;

  for (const item of linkedItems) {
    const active = isItemActiveInMonth(item, monthKey);
    const effectiveAmt = getEffectiveItemAmountInMonth(item, monthKey);

    if (item.category === 'installment' && item.earlyPayoff) {
      if (item.earlyPayoff.settledImmediately) {
        // Already paid off immediately (e.g. via cash account) -> limit released & no card bill due
        continue;
      }
      // Billed to card in earlyPayoff.monthKey only; once settled or past that month, 0 used
      if (monthKey === item.earlyPayoff.monthKey) {
        activeCount += 1;
        linkedDebtDue = roundCurrency(linkedDebtDue + item.earlyPayoff.totalAmount);
        const isPaid = item.paidMonths.includes(monthKey);
        if (!isPaid) {
          linkedUsedCredit = roundCurrency(linkedUsedCredit + item.earlyPayoff.totalAmount);
          unpaidLinkedDebtDue = roundCurrency(unpaidLinkedDebtDue + item.earlyPayoff.totalAmount);
        } else if (!item.paidCashRecords?.[monthKey]) {
          settledViaCardBillLinked = roundCurrency(
            settledViaCardBillLinked + item.earlyPayoff.totalAmount
          );
        }
      } else if (monthKey < item.earlyPayoff.monthKey && active) {
        activeCount += 1;
        linkedDebtDue = roundCurrency(linkedDebtDue + effectiveAmt);
        linkedUsedCredit = roundCurrency(linkedUsedCredit + item.earlyPayoff.totalAmount);
        const isPaid = item.paidMonths.includes(monthKey);
        if (!isPaid) {
          unpaidLinkedDebtDue = roundCurrency(unpaidLinkedDebtDue + effectiveAmt);
        } else if (!item.paidCashRecords?.[monthKey]) {
          settledViaCardBillLinked = roundCurrency(settledViaCardBillLinked + effectiveAmt);
        }
      }
      continue;
    }

    if (active) {
      activeCount += 1;
      linkedDebtDue = roundCurrency(linkedDebtDue + effectiveAmt);
      const isPaid = item.paidMonths.includes(monthKey);
      if (!isPaid) {
        unpaidLinkedDebtDue = roundCurrency(unpaidLinkedDebtDue + effectiveAmt);
      } else if (!item.paidCashRecords?.[monthKey]) {
        // Marked paid without an independent cash-account tick (e.g. auto-marked by Pay Card Bill)
        settledViaCardBillLinked = roundCurrency(settledViaCardBillLinked + effectiveAmt);
      }
    }
    if (item.category === 'installment') {
      linkedUsedCredit = roundCurrency(
        linkedUsedCredit + getInstallmentMetrics(item).remainingBalance
      );
    } else if (active && !item.paidMonths.includes(monthKey)) {
      linkedUsedCredit = roundCurrency(linkedUsedCredit + effectiveAmt);
    }
  }

  const rolloverEnabled = isCardRolloverEnabled(card);
  const cardExpenses = expenses.filter((e) => e.cardId === card.id);
  const cycleExpenses = rolloverEnabled
    ? cardExpenses.filter(
        (e) => e.date >= cycleWindow.periodStart && e.date <= cycleWindow.periodEnd
      )
    : cardExpenses.filter((e) => e.date.startsWith(monthKey));
  // Capture ALL post-cutoff unbilled swipes (including those rolled past openEnd)
  // so availableCredit always reflects real card limit usage immediately
  const openCycleExpenses = rolloverEnabled
    ? cardExpenses.filter((e) => e.date > cycleWindow.periodEnd)
    : cardExpenses.filter((e) => e.date.slice(0, 7) > monthKey);

  const cycleExpenseTotal = roundCurrency(
    cycleExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );
  const openCycleExpenseTotal = roundCurrency(
    openCycleExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );

  // Unpaid lent amounts swiped on this card occupy real card limit without inflating personal DSR
  let receivableUsedCredit = 0;
  let receivableCount = 0;
  for (const rec of receivables) {
    if (rec.sourceType !== 'card' || rec.sourceCardId !== card.id) continue;
    const repaid = rec.repayments.reduce((s, r) => s + Math.max(0, r.amount), 0);
    const remaining = roundCurrency(Math.max(0, rec.principal - repaid));
    if (remaining > 0) {
      receivableUsedCredit = roundCurrency(receivableUsedCredit + remaining);
      receivableCount += 1;
    }
  }

  const getCardPayMonth = (p: CardPaymentRecord): string =>
    p.monthKey && /^\d{4}-\d{2}$/.test(p.monthKey) ? p.monthKey : p.date.slice(0, 7);

  const paymentsForCard = cardPayments.filter((p) => p.cardId === card.id);
  const monthPaidAmount = roundCurrency(
    paymentsForCard
      .filter((p) => getCardPayMonth(p) === monthKey)
      .reduce((sum, p) => sum + Math.max(0, p.amount), 0)
  );
  const totalPaidAmount = roundCurrency(
    paymentsForCard.reduce((sum, p) => sum + Math.max(0, p.amount), 0)
  );

  // Reconcile current-month card payment waterfall (matches buildMonthSummary 1:1):
  // 1) offset cycle swipes -> 2) absorb linked bills settled via card pay -> 3) offset unpaid linked bills
  let remMonthPay = monthPaidAmount;
  const paidCycleSwipe = roundCurrency(Math.min(cycleExpenseTotal, remMonthPay));
  remMonthPay = roundCurrency(Math.max(0, remMonthPay - paidCycleSwipe));

  const absorbedSettledLinked = roundCurrency(Math.min(settledViaCardBillLinked, remMonthPay));
  remMonthPay = roundCurrency(Math.max(0, remMonthPay - absorbedSettledLinked));

  const paidUnpaidLinked = roundCurrency(Math.min(unpaidLinkedDebtDue, remMonthPay));
  remMonthPay = roundCurrency(Math.max(0, remMonthPay - paidUnpaidLinked));

  const unpaidCycleSwipe = roundCurrency(Math.max(0, cycleExpenseTotal - paidCycleSwipe));
  const remainingUnpaidLinked = roundCurrency(Math.max(0, unpaidLinkedDebtDue - paidUnpaidLinked));
  const thisMonthDue = roundCurrency(unpaidCycleSwipe + remainingUnpaidLinked);

  // Allocate all-time card payments month-by-month so prior balance (initialUsed) is reduced
  // ONLY by payment amounts above each month's swipes and card-settled linked bills (zero double-subtraction)
  const paymentsByMonth = new Map<string, number>();
  for (const p of paymentsForCard) {
    const pMonth = getCardPayMonth(p);
    if (!/^\d{4}-\d{2}$/.test(pMonth)) continue;
    paymentsByMonth.set(
      pMonth,
      roundCurrency((paymentsByMonth.get(pMonth) ?? 0) + Math.max(0, p.amount))
    );
  }

  let paidTowardInitialAllTime = 0;
  for (const [pMonth, mPay] of paymentsByMonth.entries()) {
    const win = getCardStatementWindow(card, pMonth);
    const mSwipe = roundCurrency(
      cardExpenses
        .filter((e) =>
          rolloverEnabled
            ? e.date >= win.periodStart && e.date <= win.periodEnd
            : e.date.startsWith(pMonth)
        )
        .reduce((sum, e) => sum + Math.max(0, e.amount), 0)
    );

    let mLinkedCardEligible = 0;
    for (const item of linkedItems) {
      if (!isItemActiveInMonth(item, pMonth)) continue;
      if (item.category === 'installment' && item.earlyPayoff?.settledImmediately) continue;
      if (item.paidMonths.includes(pMonth) && item.paidCashRecords?.[pMonth]) {
        // Paid independently via cash tick in รายการบิล, not via cardPayments
        continue;
      }
      mLinkedCardEligible = roundCurrency(
        mLinkedCardEligible + getEffectiveItemAmountInMonth(item, pMonth)
      );
    }

    const afterSwipe = roundCurrency(Math.max(0, mPay - mSwipe));
    const afterLinked = roundCurrency(Math.max(0, afterSwipe - mLinkedCardEligible));
    if (afterLinked > 0) {
      paidTowardInitialAllTime = roundCurrency(paidTowardInitialAllTime + afterLinked);
    }
  }

  const remainingInitialUsed = roundCurrency(Math.max(0, initialUsed - paidTowardInitialAllTime));
  const unpaidLinkedCredit = roundCurrency(Math.max(0, linkedUsedCredit - paidUnpaidLinked));
  const usedCredit = roundCurrency(
    remainingInitialUsed +
      unpaidLinkedCredit +
      unpaidCycleSwipe +
      openCycleExpenseTotal +
      receivableUsedCredit
  );
  const availableCredit = roundCurrency(Math.max(0, card.creditLimit - usedCredit));
  const utilizationPct =
    card.creditLimit > 0 ? Math.min(100, (usedCredit / card.creditLimit) * 100) : 0;

  return {
    cycleWindow,
    linkedItems,
    activeCount,
    initialUsed,
    remainingInitialUsed,
    linkedUsedCredit,
    linkedDebtDue,
    unpaidLinkedDebtDue,
    settledViaCardBillLinked,
    cycleExpenses,
    cycleExpenseTotal,
    unpaidCycleSwipe,
    openCycleExpenses,
    openCycleExpenseTotal,
    receivableUsedCredit,
    receivableCount,
    monthPaidAmount,
    totalPaidAmount,
    usedCredit,
    availableCredit,
    thisMonthDue,
    utilizationPct,
  };
}

export function buildMonthSummary(
  items: DebtItem[],
  monthKey: string,
  monthlyIncome: number,
  livingExpense: number,
  safeDsrLimit = DSR_SAFE_LIMIT,
  cautionDsrLimit = DSR_CAUTION_LIMIT,
  incomes: IncomeItem[] = [],
  creditCards: CreditCardItem[] = [],
  expenses: DailyExpenseItem[] = [],
  headroomMode: HeadroomMode = 'live',
  cardPayments: CardPaymentRecord[] = [],
  loanPayments: LoanPaymentRecord[] = []
): MonthSummary {
  const totalIncome = roundCurrency(getMonthlyIncomeTotal(incomes, monthlyIncome, monthKey));
  const entries: ActiveDebtEntry[] = [];
  const endingItems: DebtItem[] = [];

  let fixedTotal = 0;
  let installmentTotal = 0;
  let oneOffTotal = 0;
  let paidTotal = 0;
  let remainingInstallmentBalance = 0;

  const unpaidCardLinkedByCardId = new Map<string, number>();
  const paidCardLinkedWithoutCashRecByCardId = new Map<string, number>();
  const activeUnpaidByItemId = new Map<string, number>();

  for (const item of items) {
    if (item.category === 'installment') {
      const m = getInstallmentMetrics(item);
      remainingInstallmentBalance = roundCurrency(remainingInstallmentBalance + m.remainingBalance);
    }
  }

  for (const item of items) {
    if (!isItemActiveInMonth(item, monthKey)) continue;

    const effectiveAmt = getEffectiveItemAmountInMonth(item, monthKey);
    const isEarlyClosingMonth = Boolean(
      item.category === 'installment' &&
        item.earlyPayoff &&
        monthKey === item.earlyPayoff.monthKey
    );
    const isPaid =
      (isEarlyClosingMonth && Boolean(item.earlyPayoff?.settledImmediately)) ||
      item.paidMonths.includes(monthKey);

    if (isPaid) {
      paidTotal = roundCurrency(paidTotal + effectiveAmt);
      if (item.cardId && !item.paidCashRecords?.[monthKey] && !isEarlyClosingMonth) {
        paidCardLinkedWithoutCashRecByCardId.set(
          item.cardId,
          roundCurrency((paidCardLinkedWithoutCashRecByCardId.get(item.cardId) ?? 0) + effectiveAmt)
        );
      }
    } else {
      activeUnpaidByItemId.set(item.id, effectiveAmt);
      if (item.cardId) {
        unpaidCardLinkedByCardId.set(
          item.cardId,
          roundCurrency((unpaidCardLinkedByCardId.get(item.cardId) ?? 0) + effectiveAmt)
        );
      }
    }

    if (item.category === 'fixed') {
      fixedTotal = roundCurrency(fixedTotal + effectiveAmt);
      entries.push({ item, isPaid });
    } else if (item.category === 'oneoff') {
      oneOffTotal = roundCurrency(oneOffTotal + effectiveAmt);
      entries.push({ item, isPaid });
    } else {
      installmentTotal = roundCurrency(installmentTotal + effectiveAmt);
      const metrics = getInstallmentMetrics(item);
      const diff = monthDiff(item.startMonth, monthKey);
      const currentInstallment = Math.min(metrics.total, Math.max(1, metrics.initialPaid + diff + 1));
      const isFinalMonth = monthKey === metrics.endMonth || isEarlyClosingMonth;
      if (isFinalMonth) endingItems.push(item);

      entries.push({
        item: effectiveAmt !== item.amount ? { ...item, amount: effectiveAmt } : item,
        isPaid,
        currentInstallment,
        totalInstallments: metrics.total,
        paidInstallmentCount: metrics.paidCount,
        remainingBalance: metrics.remainingBalance,
        totalInterest: metrics.totalInterest,
        endMonth: metrics.endMonth,
        isFinalMonth,
      });
    }
  }

  const categoryOrder: Record<DebtCategory, number> = {
    installment: 0,
    fixed: 1,
    oneoff: 2,
  };
  entries.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    const dayA = a.item.dueDay ?? 99;
    const dayB = b.item.dueDay ?? 99;
    if (dayA !== dayB) return dayA - dayB;
    if (categoryOrder[a.item.category] !== categoryOrder[b.item.category]) {
      return categoryOrder[a.item.category] - categoryOrder[b.item.category];
    }
    return a.item.name.localeCompare(b.item.name, 'th');
  });

  // Roll up daily expenses & credit card billing cycles into real monthly cashflow
  const cardIdSet = new Set(creditCards.map((c) => c.id));
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthKey));
  let cashDailySpent = 0;
  let cardDailySpent = 0;
  for (const exp of monthExpenses) {
    const amt = roundCurrency(Math.max(0, exp.amount));
    if (exp.cardId && cardIdSet.has(exp.cardId)) {
      cardDailySpent = roundCurrency(cardDailySpent + amt);
    } else {
      cashDailySpent = roundCurrency(cashDailySpent + amt);
    }
  }
  const totalDailySpent = roundCurrency(cashDailySpent + cardDailySpent);

  let rawCardSwipeDue = 0;
  let paidCardTowardSwipe = 0;
  let paidCardTowardUnpaidLinked = 0;
  let extraDebtOutflow = 0;

  for (const card of creditCards) {
    const rolloverEnabled = isCardRolloverEnabled(card);
    const win = getCardStatementWindow(card, monthKey);
    let swipeForCard = 0;
    for (const exp of expenses) {
      if (exp.cardId !== card.id) continue;
      const inCurrentBill = rolloverEnabled
        ? exp.date >= win.periodStart && exp.date <= win.periodEnd
        : exp.date.startsWith(monthKey);
      if (inCurrentBill) {
        swipeForCard = roundCurrency(swipeForCard + Math.max(0, exp.amount));
      }
    }
    rawCardSwipeDue = roundCurrency(rawCardSwipeDue + swipeForCard);

    const paidForCardThisMonth = roundCurrency(
      cardPayments
        .filter((p) => {
          const pMonth =
            p.monthKey && /^\d{4}-\d{2}$/.test(p.monthKey) ? p.monthKey : p.date.slice(0, 7);
          return p.cardId === card.id && pMonth === monthKey;
        })
        .reduce((sum, p) => sum + Math.max(0, p.amount), 0)
    );
    if (paidForCardThisMonth <= 0) continue;

    // 4-step reconciliation waterfall per card:
    // 1) Offset current cycle swipes -> 2) Offset unpaid linked bills ->
    // 3) Absorb linked bills settled without separate cash tick -> 4) Remaining = prior balance paydown
    let remPay = paidForCardThisMonth;
    const toSwipe = roundCurrency(Math.min(swipeForCard, remPay));
    paidCardTowardSwipe = roundCurrency(paidCardTowardSwipe + toSwipe);
    remPay = roundCurrency(Math.max(0, remPay - toSwipe));

    const unpaidLinked = unpaidCardLinkedByCardId.get(card.id) ?? 0;
    const toUnpaidLinked = roundCurrency(Math.min(unpaidLinked, remPay));
    paidCardTowardUnpaidLinked = roundCurrency(paidCardTowardUnpaidLinked + toUnpaidLinked);
    remPay = roundCurrency(Math.max(0, remPay - toUnpaidLinked));

    const settledLinkedWithoutCashRec = paidCardLinkedWithoutCashRecByCardId.get(card.id) ?? 0;
    const absorbedLinked = roundCurrency(Math.min(settledLinkedWithoutCashRec, remPay));
    remPay = roundCurrency(Math.max(0, remPay - absorbedLinked));

    if (remPay > 0) {
      extraDebtOutflow = roundCurrency(extraDebtOutflow + remPay);
    }
  }

  // Reconcile Installment Loan payments (partial installments, prior balance paydowns & prepayments)
  const partialLoanCreditByItemId = new Map<string, number>();
  const seenPrepayIds = new Set<string>();
  const monthLoanPayments = loanPayments.filter((p) =>
    p.monthKey ? p.monthKey === monthKey : p.date.startsWith(monthKey)
  );

  for (const p of monthLoanPayments) {
    const amt = roundCurrency(Math.max(0, p.amount));
    if (amt <= 0) continue;
    if (p.kind === 'prepayment') {
      extraDebtOutflow = roundCurrency(extraDebtOutflow + amt);
      if (p.id.startsWith('lpay-pre-')) {
        seenPrepayIds.add(p.id.slice('lpay-pre-'.length));
      }
      continue;
    }

    // Installment payment
    const ids = p.debtItemIds ?? [];
    if (ids.length === 0) {
      // Payment toward unconverted prior loan balance (initialUsedBalance)
      extraDebtOutflow = roundCurrency(extraDebtOutflow + amt);
      continue;
    }

    const unpaidTargets = ids.filter((id) => (activeUnpaidByItemId.get(id) ?? 0) > 0);
    if (unpaidTargets.length === 0) {
      // All referenced drawdowns are already marked paid in paidMonths -> already in paidTotal
      continue;
    }

    const unpaidSum = unpaidTargets.reduce(
      (sum, id) => sum + (activeUnpaidByItemId.get(id) ?? 0),
      0
    );
    if (unpaidSum > 0) {
      let distributed = 0;
      for (let idx = 0; idx < unpaidTargets.length; idx++) {
        const id = unpaidTargets[idx];
        const due = activeUnpaidByItemId.get(id) ?? 0;
        const share =
          idx === unpaidTargets.length - 1
            ? roundCurrency(Math.max(0, amt - distributed))
            : roundCurrency(amt * (due / unpaidSum));
        const prevCred = partialLoanCreditByItemId.get(id) ?? 0;
        const nextCred = roundCurrency(Math.min(due, prevCred + share));
        partialLoanCreditByItemId.set(id, nextCred);
        distributed = roundCurrency(distributed + share);
      }
    }
  }

  let paidLoanPartialTowardUnpaid = 0;
  for (const cred of partialLoanCreditByItemId.values()) {
    paidLoanPartialTowardUnpaid = roundCurrency(paidLoanPartialTowardUnpaid + cred);
  }

  // Also include extraPrepayments recorded directly on non-loan-line installments in this month
  for (const item of items) {
    if (!item.extraPrepayments || item.extraPrepayments.length === 0) continue;
    for (const pre of item.extraPrepayments) {
      if (seenPrepayIds.has(pre.id)) continue;
      if (pre.monthKey === monthKey || (!pre.monthKey && pre.date.startsWith(monthKey))) {
        extraDebtOutflow = roundCurrency(extraDebtOutflow + Math.max(0, pre.amount));
      }
    }
  }

  const cardSwipeDue = rawCardSwipeDue;
  const scheduledDebt = roundCurrency(fixedTotal + installmentTotal + oneOffTotal);
  const effectiveTotalDebt = roundCurrency(scheduledDebt + cardSwipeDue);

  const baseLiving = roundCurrency(Math.max(0, livingExpense));
  const dailyOverspend = roundCurrency(
    baseLiving > 0 ? Math.max(0, cashDailySpent - baseLiving) : cashDailySpent
  );
  const effectiveLivingExpense = roundCurrency(baseLiving + dailyOverspend);

  const plannedHeadroom = roundCurrency(totalIncome - baseLiving - scheduledDebt);
  const liveHeadroom = roundCurrency(
    totalIncome - effectiveLivingExpense - effectiveTotalDebt - extraDebtOutflow
  );

  const totalDebt = headroomMode === 'live' ? effectiveTotalDebt : scheduledDebt;
  const effectivePaidTotal = roundCurrency(
    Math.min(
      totalDebt,
      headroomMode === 'live'
        ? paidTotal + paidCardTowardSwipe + paidCardTowardUnpaidLinked + paidLoanPartialTowardUnpaid
        : paidTotal + paidCardTowardUnpaidLinked + paidLoanPartialTowardUnpaid
    )
  );
  const unpaidTotal = roundCurrency(Math.max(0, totalDebt - effectivePaidTotal));
  const actualCashOutflow = roundCurrency(effectivePaidTotal + extraDebtOutflow + cashDailySpent);
  const headroom = headroomMode === 'live' ? liveHeadroom : plannedHeadroom;
  const dsrPercent = totalIncome > 0 ? (totalDebt / totalIncome) * 100 : 0;
  const maxByDsr = roundCurrency(Math.max(0, (totalIncome * safeDsrLimit) / 100 - totalDebt));
  const maxByCash = roundCurrency(Math.max(0, headroom));
  const safeExtraMonthly = totalIncome > 0 ? roundCurrency(Math.min(maxByDsr, maxByCash)) : 0;
  const verdict = evaluateVerdict(
    totalIncome,
    totalDebt,
    headroom,
    safeDsrLimit,
    cautionDsrLimit
  );

  return {
    monthKey,
    headroomMode,
    totalIncome,
    fixedTotal,
    installmentTotal,
    oneOffTotal,
    scheduledDebt,
    cardSwipeDue,
    totalDebt,
    paidTotal: effectivePaidTotal,
    unpaidTotal,
    extraDebtOutflow,
    actualCashOutflow,
    remainingInstallmentBalance,
    cashDailySpent,
    cardDailySpent,
    totalDailySpent,
    dailyOverspend,
    effectiveLivingExpense,
    plannedHeadroom,
    liveHeadroom,
    headroom,
    dsrPercent,
    safeDsrLimit,
    cautionDsrLimit,
    safeExtraMonthly,
    verdict,
    entries,
    endingItems,
  };
}

export const EXPENSE_CATEGORY_ORDER: ExpenseCategory[] = [
  'food',
  'transport',
  'shopping',
  'health',
  'entertainment',
  'other',
];

export const EXPENSE_CATEGORY_LABELS_I18N: Record<
  AppLanguage,
  Record<ExpenseCategory, string>
> = {
  th: {
    food: 'อาหารและเครื่องดื่ม',
    transport: 'เดินทาง / น้ำมัน',
    shopping: 'ช้อปปิ้ง / ของใช้',
    health: 'สุขภาพ / ค่าบริการ',
    entertainment: 'บันเทิง / ท่องเที่ยว',
    other: 'อื่นๆ',
  },
  en: {
    food: 'Food & Drink',
    transport: 'Transport',
    shopping: 'Shopping',
    health: 'Health & Utilities',
    entertainment: 'Entertainment',
    other: 'Other',
  },
};

export function getExpenseCategoryLabel(
  category: ExpenseCategory,
  lang: AppLanguage = 'th'
): string {
  return EXPENSE_CATEGORY_LABELS_I18N[lang][category] ?? EXPENSE_CATEGORY_LABELS_I18N[lang].other;
}

export interface MonthlyExpenseAnalytics {
  monthExpenses: DailyExpenseItem[];
  totalSpent: number;
  budget: number;
  remainingBudget: number;
  usedPercent: number;
  overBudgetAmount: number;
  daysInMonth: number;
  daysRemaining: number;
  safeDailySpend: number;
  byCategory: {
    category: ExpenseCategory;
    amount: number;
    count: number;
    sharePercent: number;
  }[];
}

export function buildMonthlyExpenseAnalytics(
  expenses: DailyExpenseItem[],
  monthKey: string,
  livingBudget: number
): MonthlyExpenseAnalytics {
  const monthExpenses = expenses
    .filter((e) => e.date.startsWith(monthKey))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalSpent = roundCurrency(
    monthExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );
  const budget = roundCurrency(Math.max(0, livingBudget));
  const remainingBudget = roundCurrency(budget - totalSpent);
  const overBudgetAmount = budget > 0 ? roundCurrency(Math.max(0, totalSpent - budget)) : 0;
  const usedPercent = budget > 0 ? (totalSpent / budget) * 100 : 0;

  const { year, month } = parseMonthKey(monthKey);
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayKey = getTodayDateKey();
  const todayMonth = todayKey.slice(0, 7);
  const todayDay = Number(todayKey.slice(8, 10)) || 1;

  let daysRemaining = daysInMonth;
  if (monthKey === todayMonth) {
    daysRemaining = Math.max(1, daysInMonth - todayDay + 1);
  } else if (monthKey < todayMonth) {
    daysRemaining = 0;
  }

  const safeDailySpend =
    daysRemaining > 0 && remainingBudget > 0 ? roundCurrency(remainingBudget / daysRemaining) : 0;

  const catTotals = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const cat of EXPENSE_CATEGORY_ORDER) {
    catTotals.set(cat, { amount: 0, count: 0 });
  }
  for (const e of monthExpenses) {
    const bucket = catTotals.get(e.category) ?? { amount: 0, count: 0 };
    bucket.amount = roundCurrency(bucket.amount + Math.max(0, e.amount));
    bucket.count += 1;
    catTotals.set(e.category, bucket);
  }

  const byCategory = EXPENSE_CATEGORY_ORDER.map((category) => {
    const entry = catTotals.get(category) ?? { amount: 0, count: 0 };
    return {
      category,
      amount: entry.amount,
      count: entry.count,
      sharePercent: totalSpent > 0 ? (entry.amount / totalSpent) * 100 : 0,
    };
  }).sort((a, b) => b.amount - a.amount);

  return {
    monthExpenses,
    totalSpent,
    budget,
    remainingBudget,
    usedPercent,
    overBudgetAmount,
    daysInMonth,
    daysRemaining,
    safeDailySpend,
    byCategory,
  };
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDate(year: number, month: number, day: number): string {
  return `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`;
}

export function buildMonthlyBillsIcs(
  monthKey: string,
  entries: ActiveDebtEntry[],
  creditCards: CreditCardItem[],
  lang: AppLanguage,
  loanLines: InstallmentLoanLine[] = []
): string {
  const { year, month } = parseMonthKey(monthKey);
  const daysInMonth = new Date(year, month, 0).getDate();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Headroom//Monthly Bill Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const pushAllDayEvent = (uid: string, day: number, summary: string, description: string) => {
    const safeDay = Math.min(daysInMonth, Math.max(1, Math.round(day)));
    const start = formatIcsDate(year, month, safeDay);
    const nextDate = new Date(year, month - 1, safeDay + 1);
    const end = formatIcsDate(
      nextDate.getFullYear(),
      nextDate.getMonth() + 1,
      nextDate.getDate()
    );

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}@headroom.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  };

  for (const entry of entries) {
    const day = entry.item.dueDay ?? 1;
    const summaryText =
      lang === 'en'
        ? `Bill Due: ${entry.item.name} (${formatTHB(entry.item.amount)})`
        : `ครบกำหนดจ่าย: ${entry.item.name} (${formatTHB(entry.item.amount)})`;
    const descText =
      lang === 'en'
        ? `Category: ${getCategoryLabel(entry.item.category, lang)}${
            entry.item.note ? ` · ${entry.item.note}` : ''
          }`
        : `หมวดหมู่: ${getCategoryLabel(entry.item.category, lang)}${
            entry.item.note ? ` · ${entry.item.note}` : ''
          }`;
    pushAllDayEvent(`debt-${entry.item.id}-${monthKey}`, day, summaryText, descText);
  }

  for (const card of creditCards) {
    const dueSummary =
      lang === 'en'
        ? `Card Due Date: ${card.name}`
        : `ครบกำหนดชำระบัตร: ${card.name}`;
    const dueDesc =
      lang === 'en'
        ? `${getCardTypeLabel(card.cardType, lang)} · Limit ${formatTHB(card.creditLimit)}`
        : `${getCardTypeLabel(card.cardType, lang)} · วงเงิน ${formatTHB(card.creditLimit)}`;
    pushAllDayEvent(`card-due-${card.id}-${monthKey}`, card.dueDay, dueSummary, dueDesc);
  }

  for (const line of loanLines) {
    const dueSummary =
      lang === 'en'
        ? `Loan Due Date: ${line.name}`
        : `ครบกำหนดชำระสินเชื่อ: ${line.name}`;
    const dueDesc =
      lang === 'en'
        ? `${getLoanTypeLabel(line.loanType, lang)} · Limit ${formatTHB(line.creditLimit)}`
        : `${getLoanTypeLabel(line.loanType, lang)} · วงเงิน ${formatTHB(line.creditLimit)}`;
    pushAllDayEvent(`loan-due-${line.id}-${monthKey}`, line.dueDay, dueSummary, dueDesc);
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export const ASSET_CATEGORY_ORDER: AssetCategory[] = [
  'cash',
  'deposit',
  'investment',
  'gold_crypto',
  'property',
];

export const ASSET_CATEGORY_COLORS: Record<AssetCategory, string> = {
  cash: 'var(--chart-accent)',
  deposit: '#10B981',
  investment: '#38BDF8',
  gold_crypto: '#F59E0B',
  property: '#A78BFA',
};

const ASSET_CATEGORY_LABELS_I18N: Record<AppLanguage, Record<AssetCategory, string>> = {
  th: {
    cash: 'เงินสด / ออมทรัพย์',
    deposit: 'เงินฝากประจำ / สลาก',
    investment: 'กองทุน / หุ้น',
    gold_crypto: 'ทองคำ / คริปโต',
    property: 'อสังหาฯ / สินทรัพย์อื่น',
  },
  en: {
    cash: 'Cash & Savings',
    deposit: 'Fixed Deposits',
    investment: 'Funds & Stocks',
    gold_crypto: 'Gold & Crypto',
    property: 'Property & Other',
  },
};

export function getAssetCategoryLabel(cat: AssetCategory, lang: AppLanguage = 'th'): string {
  return ASSET_CATEGORY_LABELS_I18N[lang][cat];
}

export function defaultIsEmergencyAsset(cat: AssetCategory): boolean {
  return cat === 'cash' || cat === 'deposit';
}

export interface WealthHealthCheck {
  id: 'dsr' | 'runway' | 'cards' | 'budget';
  label: string;
  valueText: string;
  status: 'healthy' | 'watch' | 'action' | 'neutral';
  statusLabel: string;
  hint: string;
}

export interface AssetAllocationRow {
  category: AssetCategory;
  amount: number;
  liquidAmount: number;
  count: number;
  sharePercent: number;
  color: string;
}

export interface WealthAnalytics {
  totalAssets: number;
  regularLiquidTotal: number;
  liquidEmergencyTotal: number;
  emergencyAccountCount: number;
  nonLiquidTotal: number;
  installmentLiabilities: number;
  cardManualLiabilities: number;
  loanManualLiabilities: number;
  totalLiabilities: number;
  /** Unpaid non-installment bills (fixed + oneoff) in the active month, net of card payments */
  unpaidNonInstallmentBills: number;
  /** Non-overlapping total obligations: unpaidNonInstallmentBills + totalLiabilities */
  totalAllObligations: number;
  /** Regular liquid cash minus totalAllObligations (excludes hidden Emergency Vault) */
  netCashAfterAllObligations: number;
  netWorth: number;
  monthlyEssentialBurn: number;
  targetMonths: number;
  targetFundAmount: number;
  runwayMonths: number;
  runwayProgressPct: number;
  shortfallAmount: number;
  suggestedMonthlySave: number;
  monthsToTarget: number | null;
  allocationByCategory: AssetAllocationRow[];
  healthChecks: WealthHealthCheck[];
}

export function buildWealthAnalytics(
  state: FinanceState,
  summary: MonthSummary,
  lang: AppLanguage = state.language
): WealthAnalytics {
  const isEn = lang === 'en';
  const assets = state.assets ?? [];
  const regularAssets = assets.filter((a) => !a.isEmergencyFund);
  const emergencyAssets = assets.filter((a) => a.isEmergencyFund);

  // Strictly exclude hidden Emergency Vault accounts from public Total Assets & Net Worth
  const totalAssets = roundCurrency(regularAssets.reduce((sum, a) => sum + a.amount, 0));
  // Preserve signed sum so negative/overdrawn cash accounts visibly reduce Liquid Cash on every payment
  const regularLiquidTotal = roundCurrency(
    regularAssets
      .filter((a) => a.category === 'cash' || a.category === 'deposit')
      .reduce((sum, a) => sum + a.amount, 0)
  );
  const nonLiquidTotal = roundCurrency(Math.max(0, totalAssets - regularLiquidTotal));

  // Hidden Secret Emergency Vault totals (used only inside the on-demand Secret Vault view)
  const liquidEmergencyTotal = roundCurrency(
    emergencyAssets.reduce((sum, a) => sum + Math.max(0, a.amount), 0)
  );
  const emergencyAccountCount = emergencyAssets.length;

  // Real-time liabilities aggregated from existing installments + remaining card balances
  const installmentLiabilities = roundCurrency(
    state.items
      .filter((i) => i.category === 'installment')
      .reduce((sum, item) => sum + getInstallmentMetrics(item).remainingBalance, 0)
  );

  const cardPayments = state.cardPayments ?? [];
  const cardManualLiabilities = roundCurrency(
    state.creditCards.reduce((sum, c) => {
      const usage = getCreditCardUsage(
        c,
        state.items,
        summary.monthKey,
        state.expenses ?? [],
        cardPayments,
        state.receivables ?? []
      );
      return sum + usage.remainingInitialUsed + usage.unpaidCycleSwipe + usage.openCycleExpenseTotal;
    }, 0)
  );

  const loanLines = state.loanLines ?? [];
  const loanPayments = state.loanPayments ?? [];
  const loanManualLiabilities = roundCurrency(
    loanLines.reduce((sum, line) => {
      const initBal = Math.max(0, line.initialUsedBalance ?? 0);
      if (initBal <= 0) return sum;
      const paidAgainstPrior = loanPayments
        .filter((p) => p.loanLineId === line.id && (!p.debtItemIds || p.debtItemIds.length === 0))
        .reduce((pSum, p) => pSum + Math.max(0, p.amount), 0);
      return sum + Math.max(0, initBal - paidAgainstPrior);
    }, 0)
  );

  const totalLiabilities = roundCurrency(
    installmentLiabilities + cardManualLiabilities + loanManualLiabilities
  );

  // Non-overlapping unpaid non-installment bills (fixed + oneoff) for the active month
  // Installments and card swipes are already fully captured in totalLiabilities above.
  let unpaidNonInstallmentDirect = 0;
  const unpaidNonInstallByCardId = new Map<string, number>();
  const unpaidInstallByCardId = new Map<string, number>();
  for (const entry of summary.entries) {
    if (entry.isPaid) continue;
    const amt = roundCurrency(
      Math.max(0, getEffectiveItemAmountInMonth(entry.item, summary.monthKey))
    );
    if (amt <= 0) continue;
    if (entry.item.category === 'installment') {
      if (entry.item.cardId) {
        unpaidInstallByCardId.set(
          entry.item.cardId,
          roundCurrency((unpaidInstallByCardId.get(entry.item.cardId) ?? 0) + amt)
        );
      }
      continue;
    }
    if (entry.item.cardId) {
      unpaidNonInstallByCardId.set(
        entry.item.cardId,
        roundCurrency((unpaidNonInstallByCardId.get(entry.item.cardId) ?? 0) + amt)
      );
    } else {
      unpaidNonInstallmentDirect = roundCurrency(unpaidNonInstallmentDirect + amt);
    }
  }

  let unpaidNonInstallmentCardNet = 0;
  for (const [cardId, nonInstallSum] of unpaidNonInstallByCardId.entries()) {
    const card = state.creditCards.find((c) => c.id === cardId);
    if (!card) {
      unpaidNonInstallmentCardNet = roundCurrency(unpaidNonInstallmentCardNet + nonInstallSum);
      continue;
    }
    const usage = getCreditCardUsage(
      card,
      state.items,
      summary.monthKey,
      state.expenses ?? [],
      cardPayments,
      state.receivables ?? []
    );
    // Remaining card bill pool after current-cycle swipes & already-settled linked items (matches getCreditCardUsage waterfall)
    const remPool = roundCurrency(
      Math.max(0, usage.monthPaidAmount - usage.cycleExpenseTotal - usage.settledViaCardBillLinked)
    );
    const installOnCard = unpaidInstallByCardId.get(cardId) ?? 0;
    const availableForNonInstall = roundCurrency(Math.max(0, remPool - installOnCard));
    unpaidNonInstallmentCardNet = roundCurrency(
      unpaidNonInstallmentCardNet + Math.max(0, nonInstallSum - availableForNonInstall)
    );
  }

  const unpaidNonInstallmentBills = roundCurrency(
    unpaidNonInstallmentDirect + unpaidNonInstallmentCardNet
  );
  const totalAllObligations = roundCurrency(unpaidNonInstallmentBills + totalLiabilities);
  const netCashAfterAllObligations = roundCurrency(regularLiquidTotal - totalAllObligations);
  const netWorth = roundCurrency(totalAssets - totalLiabilities);

  const monthlyEssentialBurn = roundCurrency(
    Math.max(0, state.livingExpense) + Math.max(0, summary.totalDebt)
  );
  const targetMonths = Math.max(1, state.emergencyTargetMonths || 6);
  const targetFundAmount = roundCurrency(monthlyEssentialBurn * targetMonths);
  const runwayMonths =
    monthlyEssentialBurn > 0 ? liquidEmergencyTotal / monthlyEssentialBurn : 0;
  const runwayProgressPct =
    targetFundAmount > 0 ? Math.min(100, (liquidEmergencyTotal / targetFundAmount) * 100) : 0;
  const shortfallAmount = roundCurrency(Math.max(0, targetFundAmount - liquidEmergencyTotal));
  const suggestedMonthlySave = summary.headroom > 0 ? roundCurrency(summary.headroom * 0.5) : 0;
  const monthsToTarget =
    shortfallAmount > 0 && suggestedMonthlySave > 0
      ? Math.ceil(shortfallAmount / suggestedMonthlySave)
      : null;

  const catMap = new Map<AssetCategory, { amount: number; liquidAmount: number; count: number }>();
  for (const cat of ASSET_CATEGORY_ORDER) {
    catMap.set(cat, { amount: 0, liquidAmount: 0, count: 0 });
  }
  for (const asset of regularAssets) {
    const amt = Math.max(0, asset.amount);
    const bucket = catMap.get(asset.category) ?? { amount: 0, liquidAmount: 0, count: 0 };
    bucket.amount += amt;
    if (asset.category === 'cash' || asset.category === 'deposit') bucket.liquidAmount += amt;
    bucket.count += 1;
    catMap.set(asset.category, bucket);
  }

  const allocationByCategory: AssetAllocationRow[] = ASSET_CATEGORY_ORDER.map((category) => {
    const entry = catMap.get(category) ?? { amount: 0, liquidAmount: 0, count: 0 };
    return {
      category,
      amount: entry.amount,
      liquidAmount: entry.liquidAmount,
      count: entry.count,
      sharePercent: totalAssets > 0 ? (entry.amount / totalAssets) * 100 : 0,
      color: ASSET_CATEGORY_COLORS[category],
    };
  }).sort((a, b) => b.amount - a.amount);

  // 4 Objective Financial Health Checks
  const healthChecks: WealthHealthCheck[] = [];

  // 1. DSR Check
  if (summary.totalIncome <= 0) {
    healthChecks.push({
      id: 'dsr',
      label: isEn ? 'Debt Ratio (DSR)' : 'สัดส่วนภาระหนี้ (DSR)',
      valueText: '—',
      status: 'neutral',
      statusLabel: isEn ? 'Not Set' : 'ยังไม่ระบุ',
      hint: isEn
        ? 'Add monthly income to measure your debt ratio.'
        : 'ระบุรายได้ต่อเดือนเพื่อคำนวณสัดส่วนหนี้',
    });
  } else if (summary.dsrPercent <= state.safeDsrLimit) {
    healthChecks.push({
      id: 'dsr',
      label: isEn ? 'Debt Ratio (DSR)' : 'สัดส่วนภาระหนี้ (DSR)',
      valueText: `${Math.round(summary.dsrPercent)}%`,
      status: 'healthy',
      statusLabel: isEn ? 'Healthy' : 'ปลอดภัย',
      hint: isEn
        ? `Well within your ≤ ${state.safeDsrLimit}% safe ceiling.`
        : `อยู่ในเกณฑ์ปลอดภัย ≤ ${state.safeDsrLimit}% ของรายได้`,
    });
  } else if (summary.dsrPercent <= state.cautionDsrLimit) {
    healthChecks.push({
      id: 'dsr',
      label: isEn ? 'Debt Ratio (DSR)' : 'สัดส่วนภาระหนี้ (DSR)',
      valueText: `${Math.round(summary.dsrPercent)}%`,
      status: 'watch',
      statusLabel: isEn ? 'Watch' : 'ควรระวัง',
      hint: isEn
        ? `Above ${state.safeDsrLimit}% safe zone. Pause new installments.`
        : `เกินเพดานปลอดภัย ${state.safeDsrLimit}% ควรชะลอการผ่อนเพิ่ม`,
    });
  } else {
    healthChecks.push({
      id: 'dsr',
      label: isEn ? 'Debt Ratio (DSR)' : 'สัดส่วนภาระหนี้ (DSR)',
      valueText: `${Math.round(summary.dsrPercent)}%`,
      status: 'action',
      statusLabel: isEn ? 'High' : 'ตึงมือ',
      hint: isEn
        ? 'Prioritize paying down high-interest debt in Timeline.'
        : 'แนะนำใช้แผนโปะหนี้ไวในแท็บไทม์ไลน์เพื่อลดภาระ',
    });
  }

  // 2. Emergency Runway Check (masked — never leaks hidden vault balances on main screen)
  if (monthlyEssentialBurn <= 0) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง',
      valueText: '—',
      status: 'neutral',
      statusLabel: isEn ? 'Set Burn' : 'รอตั้งงบ',
      hint: isEn
        ? 'Set living budget or debts to measure emergency runway.'
        : 'ระบุงบกินอยู่หรือหนี้เพื่อคำนวณระยะเวลารองรับ',
    });
  } else if (emergencyAccountCount === 0) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง',
      valueText: isEn ? 'Empty' : 'ว่างอยู่',
      status: 'action',
      statusLabel: isEn ? 'No Vault' : 'ยังไม่ตั้ง',
      hint: isEn
        ? 'Open the Secret Vault to stash emergency savings off-balance.'
        : 'เปิดตู้เซฟลับเพื่อแยกเก็บบัญชีเงินสำรองฉุกเฉินออกจากสินทรัพย์',
    });
  } else if (runwayMonths >= targetMonths) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง',
      valueText: isEn ? 'Hidden' : 'ซ่อนอยู่',
      status: 'healthy',
      statusLabel: isEn ? 'Funded' : 'ครบเป้า',
      hint: isEn
        ? `Target of ${targetMonths} months funded. Open Vault to inspect.`
        : `ครอบคลุมเป้า ${targetMonths} เดือนแล้ว กดเปิดตู้เซฟเพื่อดูยอด`,
    });
  } else if (runwayMonths >= Math.min(3, targetMonths * 0.5)) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง',
      valueText: isEn ? 'Hidden' : 'ซ่อนอยู่',
      status: 'watch',
      statusLabel: isEn ? 'Building' : 'กำลังสะสม',
      hint: isEn
        ? `Building toward ${targetMonths}-month target. Open Vault to update.`
        : `กำลังสะสมสู่เป้า ${targetMonths} เดือน กดเปิดตู้เซฟเพื่อดูและเติมยอด`,
    });
  } else {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง',
      valueText: isEn ? 'Hidden' : 'ซ่อนอยู่',
      status: 'action',
      statusLabel: isEn ? 'Low Cushion' : 'ควรเติมเพิ่ม',
      hint: isEn
        ? 'Open Secret Vault to review runway and top up your cushion.'
        : 'เปิดตู้เซฟลับเพื่อตรวจสอบและเติมเงินสำรองให้ครบเป้าหมาย',
    });
  }

  // 3. Credit Card Utilization Check
  if (state.creditCards.length === 0) {
    healthChecks.push({
      id: 'cards',
      label: isEn ? 'Card Utilization' : 'การใช้วงเงินบัตร',
      valueText: '—',
      status: 'neutral',
      statusLabel: isEn ? 'No Cards' : 'ยังไม่มีบัตร',
      hint: isEn
        ? 'No credit cards or credit lines tracked yet.'
        : 'ยังไม่ได้เพิ่มบัตรเครดิตหรือวงเงินสินเชื่อ',
    });
  } else {
    let totalLimit = 0;
    let totalUsed = 0;
    for (const card of state.creditCards) {
      const usage = getCreditCardUsage(
        card,
        state.items,
        summary.monthKey,
        state.expenses,
        state.cardPayments ?? [],
        state.receivables ?? []
      );
      totalLimit += card.creditLimit;
      totalUsed += usage.usedCredit;
    }
    const utilPct = totalLimit > 0 ? (totalUsed / totalLimit) * 100 : 0;
    if (utilPct <= 30) {
      healthChecks.push({
        id: 'cards',
        label: isEn ? 'Card Utilization' : 'การใช้วงเงินบัตร',
        valueText: `${Math.round(utilPct)}%`,
        status: 'healthy',
        statusLabel: isEn ? 'Optimal' : 'ดีมาก',
        hint: isEn
          ? 'Keeping utilization ≤ 30% supports strong credit health.'
          : 'ใช้วงเงินไม่เกิน 30% ช่วยรักษาเครดิตสกอร์ได้ดี',
      });
    } else if (utilPct <= 60) {
      healthChecks.push({
        id: 'cards',
        label: isEn ? 'Card Utilization' : 'การใช้วงเงินบัตร',
        valueText: `${Math.round(utilPct)}%`,
        status: 'watch',
        statusLabel: isEn ? 'Moderate' : 'ปานกลาง',
        hint: isEn
          ? 'Try to keep total credit usage below 30% of limits.'
          : 'พยายามลดยอดใช้วงเงินรวมให้ต่ำกว่า 30%',
      });
    } else {
      healthChecks.push({
        id: 'cards',
        label: isEn ? 'Card Utilization' : 'การใช้วงเงินบัตร',
        valueText: `${Math.round(utilPct)}%`,
        status: 'action',
        statusLabel: isEn ? 'Heavy' : 'ใช้วงเงินสูง',
        hint: isEn
          ? 'High credit usage leaves little emergency credit buffer.'
          : 'ใช้วงเงินค่อนข้างเต็ม ควรทยอยปิดยอดบัตรดอกเบี้ยสูง',
      });
    }
  }

  // 4. Living Budget Pace Check
  const expAnalytics = buildMonthlyExpenseAnalytics(
    state.expenses,
    summary.monthKey,
    state.livingExpense
  );
  if (state.livingExpense <= 0) {
    healthChecks.push({
      id: 'budget',
      label: isEn ? 'Living Budget Pace' : 'วินัยงบกินอยู่จริง',
      valueText: expAnalytics.totalSpent > 0 ? formatTHB(expAnalytics.totalSpent) : '—',
      status: 'neutral',
      statusLabel: isEn ? 'No Budget' : 'ยังไม่ตั้งงบ',
      hint: isEn
        ? 'Set a monthly living budget to track spending discipline.'
        : 'ตั้งงบกินอยู่รายเดือนเพื่อติดตามการใช้จ่ายจริง',
    });
  } else if (expAnalytics.overBudgetAmount > 0) {
    healthChecks.push({
      id: 'budget',
      label: isEn ? 'Living Budget Pace' : 'วินัยงบกินอยู่จริง',
      valueText: `${Math.round(expAnalytics.usedPercent)}%`,
      status: 'action',
      statusLabel: isEn ? 'Over Budget' : 'เกินงบแล้ว',
      hint: isEn
        ? `Over living budget by ${formatTHB(expAnalytics.overBudgetAmount)} this month.`
        : `เดือนนี้ใช้เกินงบกินอยู่ไปแล้ว ${formatTHB(expAnalytics.overBudgetAmount)}`,
    });
  } else if (expAnalytics.usedPercent >= 80) {
    healthChecks.push({
      id: 'budget',
      label: isEn ? 'Living Budget Pace' : 'วินัยงบกินอยู่จริง',
      valueText: `${Math.round(expAnalytics.usedPercent)}%`,
      status: 'watch',
      statusLabel: isEn ? 'Near Limit' : 'ใกล้เต็มงบ',
      hint: isEn
        ? `Keep daily spend ≤ ${formatTHB(expAnalytics.safeDailySpend)}/day to stay on track.`
        : `คุมรายจ่ายไม่เกินวันละ ${formatTHB(expAnalytics.safeDailySpend)} เพื่อไม่ให้เกินงบ`,
    });
  } else {
    healthChecks.push({
      id: 'budget',
      label: isEn ? 'Living Budget Pace' : 'วินัยงบกินอยู่จริง',
      valueText: `${Math.round(expAnalytics.usedPercent)}%`,
      status: 'healthy',
      statusLabel: isEn ? 'On Track' : 'คุมงบได้ดี',
      hint: isEn
        ? `${formatTHB(expAnalytics.remainingBudget)} left (${formatTHB(expAnalytics.safeDailySpend)}/day).`
        : `เหลือใช้อีก ${formatTHB(expAnalytics.remainingBudget)} (เฉลี่ย ${formatTHB(expAnalytics.safeDailySpend)}/วัน)`,
    });
  }

  return {
    totalAssets,
    regularLiquidTotal,
    liquidEmergencyTotal,
    emergencyAccountCount,
    nonLiquidTotal,
    installmentLiabilities,
    cardManualLiabilities,
    loanManualLiabilities,
    totalLiabilities,
    unpaidNonInstallmentBills,
    totalAllObligations,
    netCashAfterAllObligations,
    netWorth,
    monthlyEssentialBurn,
    targetMonths,
    targetFundAmount,
    runwayMonths,
    runwayProgressPct,
    shortfallAmount,
    suggestedMonthlySave,
    monthsToTarget,
    allocationByCategory,
    healthChecks,
  };
}

/**
 * Scan credit/cash cards, installment loan lines, AND standalone general bills (unlinked to any
 * card or loan line) with an unpaid balance due from the due date through `windowDays` (default 7)
 * days AFTER the due date (`0 <= daysSinceDue <= windowDays`).
 * Strictly deduplicated: card-linked and loan-linked items roll up into their Card / Loan alert only.
 */
export function buildUpcomingBillAlerts(
  summary: MonthSummary,
  creditCards: CreditCardItem[],
  items: DebtItem[],
  expenses: DailyExpenseItem[],
  cardPayments: CardPaymentRecord[] = [],
  lang: AppLanguage = 'th',
  windowDays = 7,
  receivables: ReceivableItem[] = [],
  referenceDateKey?: string,
  loanLines: InstallmentLoanLine[] = [],
  loanPayments: LoanPaymentRecord[] = []
): UpcomingBillAlert[] {
  const isEn = lang === 'en';
  const todayKey =
    referenceDateKey && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateKey)
      ? referenceDateKey
      : getTodayDateKey();
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const todayMs = new Date(ty, tm - 1, td).getTime();
  const todayMonth = todayKey.slice(0, 7);

  // Inspect active month; if viewing the current calendar month during its first
  // `windowDays` days, also inspect the previous month so end-of-month dues
  // within the last `windowDays` days are not dropped across the month boundary.
  const monthsToInspect: string[] = [summary.monthKey];
  if (summary.monthKey === todayMonth && td <= windowDays) {
    monthsToInspect.push(addMonths(summary.monthKey, -1));
  }

  const alerts: UpcomingBillAlert[] = [];
  const seenCardIds = new Set<string>();
  const seenLoanIds = new Set<string>();
  const seenDebtIds = new Set<string>();

  for (const monthKey of monthsToInspect) {
    const { year, month } = parseMonthKey(monthKey);

    for (const card of creditCards) {
      if (seenCardIds.has(card.id)) continue;

      const usage = getCreditCardUsage(
        card,
        items,
        monthKey,
        expenses,
        cardPayments,
        receivables
      );
      const dueAmount =
        usage.thisMonthDue > 0
          ? usage.thisMonthDue
          : usage.monthPaidAmount === 0
          ? usage.remainingInitialUsed
          : 0;
      if (dueAmount <= 0) continue;

      const safeDay = clampDayInMonth(year, month, card.dueDay);
      const dueDate = formatDateKey(year, month, safeDay);
      const dueMs = new Date(year, month - 1, safeDay).getTime();
      const daysSinceDue = Math.round((todayMs - dueMs) / 86400000);

      // Alert ONLY from due date (0) through `windowDays` days AFTER due date (0..7)
      if (daysSinceDue >= 0 && daysSinceDue <= windowDays) {
        seenCardIds.add(card.id);
        const daysUntilDue = daysSinceDue === 0 ? 0 : -daysSinceDue;
        const urgency: UpcomingBillAlert['urgency'] =
          daysSinceDue > 0 ? 'overdue' : 'today';
        const typeLabel = getCardTypeLabel(card.cardType ?? 'credit', lang);
        alerts.push({
          id: `card-${card.id}-${monthKey}`,
          kind: 'card',
          sourceId: card.id,
          monthKey,
          name: card.name,
          amount: roundCurrency(dueAmount),
          dueDate,
          daysUntilDue,
          urgency,
          subtitle: isEn ? `${typeLabel} Bill` : `บิล${typeLabel}`,
        });
      }
    }

    for (const line of loanLines) {
      if (seenLoanIds.has(line.id)) continue;

      const usage = getLoanLineUsage(line, items, monthKey, loanPayments);
      const dueAmount =
        usage.thisMonthDue > 0
          ? usage.thisMonthDue
          : usage.thisMonthScheduled === 0 && usage.thisMonthPaid === 0
          ? usage.initialUsed
          : 0;
      if (dueAmount <= 0) continue;

      const safeDay = clampDayInMonth(year, month, line.dueDay);
      const dueDate = formatDateKey(year, month, safeDay);
      const dueMs = new Date(year, month - 1, safeDay).getTime();
      const daysSinceDue = Math.round((todayMs - dueMs) / 86400000);

      if (daysSinceDue >= 0 && daysSinceDue <= windowDays) {
        seenLoanIds.add(line.id);
        const daysUntilDue = daysSinceDue === 0 ? 0 : -daysSinceDue;
        const urgency: UpcomingBillAlert['urgency'] =
          daysSinceDue > 0 ? 'overdue' : 'today';
        const typeLabel = getLoanTypeLabel(line.loanType, lang);
        alerts.push({
          id: `loan-${line.id}-${monthKey}`,
          kind: 'loan',
          sourceId: line.id,
          monthKey,
          name: line.name,
          amount: roundCurrency(dueAmount),
          dueDate,
          daysUntilDue,
          urgency,
          subtitle: isEn ? `${typeLabel} Bill` : `บิล${typeLabel}`,
        });
      }
    }

    // Standalone general bills with a dueDay (strictly excluding card-linked & loan-linked items to prevent duplicates)
    for (const item of items) {
      if (seenDebtIds.has(item.id)) continue;
      if (item.cardId || item.loanLineId) continue;
      if (typeof item.dueDay !== 'number' || item.dueDay < 1) continue;
      if (!isItemActiveInMonth(item, monthKey)) continue;

      const isEarlySettled = Boolean(
        item.category === 'installment' &&
          item.earlyPayoff?.settledImmediately &&
          monthKey === item.earlyPayoff.monthKey
      );
      if (isEarlySettled || item.paidMonths.includes(monthKey)) continue;

      const effectiveAmt = getEffectiveItemAmountInMonth(item, monthKey);
      if (effectiveAmt <= 0) continue;

      const safeDay = clampDayInMonth(year, month, item.dueDay);
      const dueDate = formatDateKey(year, month, safeDay);
      const dueMs = new Date(year, month - 1, safeDay).getTime();
      const daysSinceDue = Math.round((todayMs - dueMs) / 86400000);

      if (daysSinceDue >= 0 && daysSinceDue <= windowDays) {
        seenDebtIds.add(item.id);
        const daysUntilDue = daysSinceDue === 0 ? 0 : -daysSinceDue;
        const urgency: UpcomingBillAlert['urgency'] =
          daysSinceDue > 0 ? 'overdue' : 'today';
        alerts.push({
          id: `debt-${item.id}-${monthKey}`,
          kind: 'debt',
          sourceId: item.id,
          monthKey,
          name: item.name,
          amount: roundCurrency(effectiveAmt),
          dueDate,
          daysUntilDue,
          urgency,
          subtitle: getCategoryLabel(item.category, lang),
        });
      }
    }
  }

  return alerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue || b.amount - a.amount);
}

// ---------------------------------------------------------------------------
// Installment Amortization Schedule (Principal vs Interest & Payoff Countdown)
// ---------------------------------------------------------------------------

export interface InstallmentAmortizationRow {
  installmentNumber: number;
  monthKey: string;
  /** Exact scheduled payment date (YYYY-MM-DD) rolling continuously month-by-month from first payment date */
  paymentDate: string;
  status: 'paid' | 'current' | 'upcoming';
  payment: number;
  /** Extra principal prepayment applied in this month (real + simulated) */
  extraPrepayment: number;
  principalPart: number;
  interestPart: number;
  remainingPrincipal: number;
  cumulativePrincipalPaid: number;
  isEarlyPayoffRow?: boolean;
}

export interface InstallmentAmortizationSchedule {
  itemId: string;
  name: string;
  interestType: 'zero' | 'flat' | 'effective';
  annualRate: number;
  estimatedPrincipal: boolean;
  originalPrincipal: number;
  monthlyPayment: number;
  /** Effective total installments (may be shorter than baseline when prepaid or closed early) */
  totalInstallments: number;
  /** Original scheduled installment count before prepayments / early payoff */
  baselineTotalInstallments: number;
  initialPaidInstallments: number;
  paidCount: number;
  remainingCount: number;
  isCompleted: boolean;
  isEarlyClosed: boolean;
  principalPaidToDate: number;
  interestPaidToDate: number;
  remainingPrincipal: number;
  remainingInterest: number;
  totalInterest: number;
  baselineTotalInterest: number;
  totalExtraPrepaid: number;
  monthsSaved: number;
  interestSaved: number;
  totalPayable: number;
  currentMonthPrincipal: number;
  currentMonthInterest: number;
  currentMonthPayment: number;
  currentInstallmentNumber: number | null;
  loanDate?: string;
  firstPaymentDate: string;
  payoffMonthKey: string;
  payoffDate: string;
  freeMonthKey: string;
  rows: InstallmentAmortizationRow[];
}

export interface EarlyPayoffQuote {
  itemId: string;
  remainingPrincipal: number;
  /** Interest of ONLY the next single unpaid month (0 for 0% or completed items) */
  nextMonthInterest: number;
  /** Total lump-sum closing amount = remainingPrincipal + nextMonthInterest */
  totalPayoff: number;
  /** Future interest saved by paying off early (= remainingInterest - nextMonthInterest) */
  interestSaved: number;
  remainingInstallmentsCleared: number;
  nextUnpaidMonthKey: string | null;
  isAlreadyCompleted: boolean;
}

export interface CombinedLoanScheduleRow {
  monthKey: string;
  paymentDate: string;
  payment: number;
  extraPrepayment: number;
  principalPart: number;
  interestPart: number;
  remainingPrincipal: number;
  activeLoanCount: number;
  status: 'paid' | 'current' | 'upcoming';
}

export interface LoanLineUsageSummary {
  line: InstallmentLoanLine;
  drawdowns: DebtItem[];
  activeDrawdowns: DebtItem[];
  initialUsed: number;
  usedPrincipal: number;
  availableLimit: number;
  utilizationPct: number;
  thisMonthScheduled: number;
  thisMonthPaid: number;
  thisMonthDue: number;
  totalRemainingInterest: number;
  totalExtraPrepaid: number;
  totalInterestSaved: number;
  latestPayoffMonth: string | null;
  latestPayoffDate: string | null;
  unpaidDrawdownsThisMonth: DebtItem[];
}

function getAnchorDueDay(item: DebtItem): number {
  if (item.startDate && /^\d{4}-\d{2}-\d{2}$/.test(item.startDate)) {
    const d = Number(item.startDate.slice(8, 10));
    if (d >= 1 && d <= 31) return d;
  }
  if (item.dueDay && item.dueDay >= 1 && item.dueDay <= 31) return Math.round(item.dueDay);
  return 1;
}

function buildPaymentDateForMonth(monthKey: string, anchorDay: number): string {
  const { year, month } = parseMonthKey(monthKey);
  return formatDateKey(year, month, clampDayInMonth(year, month, anchorDay));
}

function runBaselineInterest(
  originalPrincipal: number,
  total: number,
  effectiveMode: 'zero' | 'flat' | 'effective',
  annualRate: number,
  monthlyPayment: number
): number {
  if (effectiveMode === 'zero' || originalPrincipal <= 0) return 0;
  if (effectiveMode === 'flat') {
    const flatTotalInterest = roundCurrency(originalPrincipal * (annualRate / 100) * (total / 12));
    const basePrincipal = roundCurrency(originalPrincipal / total);
    const flatBaseInterest = roundCurrency(flatTotalInterest / total);
    let rem = originalPrincipal;
    let sumInt = 0;
    for (let k = 1; k <= total; k++) {
      const p = k === total ? roundCurrency(rem) : roundCurrency(Math.min(rem, basePrincipal));
      const i =
        k === total
          ? monthlyPayment > p
            ? roundCurrency(monthlyPayment - p)
            : roundCurrency(Math.max(0, flatTotalInterest - flatBaseInterest * (total - 1)))
          : monthlyPayment >= p
          ? roundCurrency(monthlyPayment - p)
          : flatBaseInterest;
      sumInt = roundCurrency(sumInt + i);
      rem = roundCurrency(Math.max(0, rem - p));
    }
    return sumInt;
  }
  const monthlyRate = annualRate / 100 / 12;
  let rem = originalPrincipal;
  let sumInt = 0;
  for (let k = 1; k <= total && rem > 0.005; k++) {
    const i = roundCurrency(rem * monthlyRate);
    const p =
      k === total
        ? roundCurrency(rem)
        : roundCurrency(Math.min(rem, Math.max(0, monthlyPayment - i)));
    sumInt = roundCurrency(sumInt + i);
    rem = roundCurrency(Math.max(0, rem - p));
  }
  return sumInt;
}

/**
 * Build a month-by-month amortization schedule for an installment DebtItem.
 * Supports 0% (zero), Flat Rate (flat), and Reducing Balance (effective),
 * continuous payment date rolling from firstPaymentDate (`startDate`) to payoff month,
 * recorded real `extraPrepayments[]` (fixed monthly payment, shortened term),
 * optional live `simulatedExtraMonthly` preview, and `earlyPayoff` closing cutoff.
 */
export function buildInstallmentAmortization(
  item: DebtItem,
  activeMonth?: string,
  simulatedExtraMonthly = 0
): InstallmentAmortizationSchedule {
  const total = Math.max(1, Math.round(item.totalInstallments ?? 1));
  const initialPaid = Math.min(total - 1, Math.max(0, Math.round(item.initialPaidInstallments ?? 0)));
  const interestType: 'zero' | 'flat' | 'effective' =
    item.interestType === 'flat' || item.interestType === 'effective'
      ? item.interestType
      : 'zero';
  const annualRate = interestType === 'zero' ? 0 : Math.max(0, item.interestRate ?? 0);
  const monthlyPayment = roundCurrency(Math.max(0, item.amount));
  const hasExplicitPrincipal =
    typeof item.principal === 'number' && Number.isFinite(item.principal) && item.principal > 0;
  const originalPrincipal = hasExplicitPrincipal
    ? roundCurrency(item.principal!)
    : roundCurrency(monthlyPayment * total);
  const estimatedPrincipal = !hasExplicitPrincipal;
  const safeSimExtra = roundCurrency(Math.max(0, simulatedExtraMonthly));

  const paidMonthSet = new Set(item.paidMonths ?? []);
  const anchorDay = getAnchorDueDay(item);
  const firstScheduledMonth = addMonths(item.startMonth, -initialPaid);
  const firstPaymentDate = buildPaymentDateForMonth(item.startMonth, anchorDay);

  // Map real extra prepayments by monthKey (any prepayment earlier than startMonth folds into startMonth)
  const realPrepayMap = new Map<string, number>();
  for (const prep of item.extraPrepayments ?? []) {
    if (!prep || prep.amount <= 0) continue;
    const targetMonth = prep.monthKey < item.startMonth ? item.startMonth : prep.monthKey;
    realPrepayMap.set(
      targetMonth,
      roundCurrency((realPrepayMap.get(targetMonth) ?? 0) + prep.amount)
    );
  }

  const effectiveMode: 'zero' | 'flat' | 'effective' =
    !hasExplicitPrincipal || annualRate <= 0 ? 'zero' : interestType;

  const baselineTotalInterest = runBaselineInterest(
    originalPrincipal,
    total,
    effectiveMode,
    annualRate,
    monthlyPayment
  );

  const baseFlatPrincipal = roundCurrency(originalPrincipal / total);
  const flatTotalInterest =
    effectiveMode === 'flat'
      ? roundCurrency(originalPrincipal * (annualRate / 100) * (total / 12))
      : 0;
  const flatBaseInterest =
    effectiveMode === 'flat' ? roundCurrency(flatTotalInterest / total) : 0;
  const monthlyEffRate = effectiveMode === 'effective' ? annualRate / 100 / 12 : 0;

  const rows: InstallmentAmortizationRow[] = [];
  let remainingPrincipal = originalPrincipal;
  let cumulativePrincipal = 0;

  for (let k = 1; k <= total; k++) {
    if (remainingPrincipal <= 0.005) break;

    const monthKey = addMonths(firstScheduledMonth, k - 1);
    const paymentDate = buildPaymentDateForMonth(monthKey, anchorDay);

    // Handle Early Payoff closing row if this installment was closed early in this month
    if (item.earlyPayoff && monthKey === item.earlyPayoff.monthKey) {
      const closedPrincipal = roundCurrency(remainingPrincipal);
      const closedInterest = roundCurrency(item.earlyPayoff.nextMonthInterest);
      const closedPayment = roundCurrency(closedPrincipal + closedInterest);
      const isClosedPaid = item.earlyPayoff.settledImmediately || paidMonthSet.has(monthKey);
      const status: InstallmentAmortizationRow['status'] = isClosedPaid
        ? 'paid'
        : activeMonth && monthKey === activeMonth
        ? 'current'
        : 'upcoming';

      cumulativePrincipal = roundCurrency(cumulativePrincipal + closedPrincipal);
      remainingPrincipal = 0;

      rows.push({
        installmentNumber: k,
        monthKey,
        paymentDate: item.earlyPayoff.date || paymentDate,
        status,
        payment: closedPayment,
        extraPrepayment: 0,
        principalPart: closedPrincipal,
        interestPart: closedInterest,
        remainingPrincipal: 0,
        cumulativePrincipalPaid: cumulativePrincipal,
        isEarlyPayoffRow: true,
      });
      break;
    }

    const isPaid = k <= initialPaid || paidMonthSet.has(monthKey);
    const isCurrent = !isPaid && Boolean(activeMonth && monthKey === activeMonth);
    const status: InstallmentAmortizationRow['status'] = isPaid
      ? 'paid'
      : isCurrent
      ? 'current'
      : 'upcoming';

    let principalPart = 0;
    let interestPart = 0;
    let payment = monthlyPayment;

    if (effectiveMode === 'zero') {
      interestPart = 0;
      if (k === total) {
        principalPart = roundCurrency(remainingPrincipal);
      } else {
        const targetPrincipal =
          item.customMonthlyPayment && monthlyPayment > 0
            ? monthlyPayment
            : hasExplicitPrincipal
            ? roundCurrency(originalPrincipal / total)
            : monthlyPayment;
        principalPart = roundCurrency(Math.min(remainingPrincipal, targetPrincipal));
      }
      payment = principalPart;
    } else if (effectiveMode === 'flat') {
      if (k === total) {
        principalPart = roundCurrency(remainingPrincipal);
        const derivedInterest =
          monthlyPayment > principalPart
            ? roundCurrency(monthlyPayment - principalPart)
            : roundCurrency(Math.max(0, flatTotalInterest - flatBaseInterest * (total - 1)));
        interestPart = derivedInterest;
      } else {
        principalPart = roundCurrency(Math.min(remainingPrincipal, baseFlatPrincipal));
        const derivedInterest =
          monthlyPayment >= principalPart
            ? roundCurrency(monthlyPayment - principalPart)
            : flatBaseInterest;
        interestPart = derivedInterest;
      }
      payment = roundCurrency(principalPart + interestPart);
    } else {
      // Reducing balance (effective)
      interestPart = roundCurrency(remainingPrincipal * monthlyEffRate);
      if (k === total) {
        principalPart = roundCurrency(remainingPrincipal);
        payment = roundCurrency(principalPart + interestPart);
      } else {
        const rawPrincipal = Math.max(0, monthlyPayment - interestPart);
        principalPart = roundCurrency(Math.min(remainingPrincipal, rawPrincipal));
        payment = roundCurrency(principalPart + interestPart);
      }
    }

    remainingPrincipal = roundCurrency(Math.max(0, remainingPrincipal - principalPart));

    // Apply extra principal prepayment (real recorded prepayments + optional live monthly simulator on unpaid rows)
    const realExtra = realPrepayMap.get(monthKey) ?? 0;
    const simExtra = !isPaid && safeSimExtra > 0 ? safeSimExtra : 0;
    const appliedExtra = roundCurrency(Math.min(remainingPrincipal, Math.max(0, realExtra + simExtra)));
    remainingPrincipal = roundCurrency(Math.max(0, remainingPrincipal - appliedExtra));
    cumulativePrincipal = roundCurrency(cumulativePrincipal + principalPart + appliedExtra);

    rows.push({
      installmentNumber: k,
      monthKey,
      paymentDate,
      status,
      payment,
      extraPrepayment: appliedExtra,
      principalPart,
      interestPart,
      remainingPrincipal,
      cumulativePrincipalPaid: cumulativePrincipal,
    });

    if (remainingPrincipal <= 0.005) {
      break;
    }
  }

  let paidCount = 0;
  let principalPaidToDate = 0;
  let interestPaidToDate = 0;
  let unpaidPrincipal = 0;
  let remainingInterest = 0;
  let totalInterest = 0;
  let totalPayable = 0;
  let totalExtraPrepaid = 0;

  for (const row of rows) {
    totalInterest = roundCurrency(totalInterest + row.interestPart);
    totalExtraPrepaid = roundCurrency(totalExtraPrepaid + row.extraPrepayment);
    totalPayable = roundCurrency(totalPayable + row.payment + row.extraPrepayment);
    if (row.status === 'paid') {
      paidCount += 1;
      principalPaidToDate = roundCurrency(
        principalPaidToDate + row.principalPart + row.extraPrepayment
      );
      interestPaidToDate = roundCurrency(interestPaidToDate + row.interestPart);
    } else {
      // Real prepayments on an unpaid current month still already reduced principal
      const realExtraInMonth = Math.min(row.extraPrepayment, realPrepayMap.get(row.monthKey) ?? 0);
      principalPaidToDate = roundCurrency(principalPaidToDate + realExtraInMonth);
      unpaidPrincipal = roundCurrency(
        unpaidPrincipal + row.principalPart + Math.max(0, row.extraPrepayment - realExtraInMonth)
      );
      remainingInterest = roundCurrency(remainingInterest + row.interestPart);
    }
  }

  const effectiveTotal = Math.max(1, rows.length);
  const remainingCount = Math.max(0, rows.length - paidCount);
  const isCompleted = remainingCount === 0;
  const monthsSaved = Math.max(0, total - rows.length);
  const interestSaved = roundCurrency(Math.max(0, baselineTotalInterest - totalInterest));

  const activeRow =
    rows.find((r) => activeMonth && r.monthKey === activeMonth) ??
    rows.find((r) => r.status !== 'paid') ??
    rows[rows.length - 1];

  const lastRow = rows[rows.length - 1];
  const payoffMonthKey = lastRow?.monthKey ?? item.startMonth;
  const payoffDate = lastRow?.paymentDate ?? firstPaymentDate;
  const freeMonthKey = addMonths(payoffMonthKey, 1);

  return {
    itemId: item.id,
    name: item.name,
    interestType: effectiveMode,
    annualRate: effectiveMode === 'zero' ? 0 : annualRate,
    estimatedPrincipal,
    originalPrincipal,
    monthlyPayment,
    totalInstallments: effectiveTotal,
    baselineTotalInstallments: total,
    initialPaidInstallments: initialPaid,
    paidCount,
    remainingCount,
    isCompleted,
    isEarlyClosed: Boolean(item.earlyPayoff),
    principalPaidToDate,
    interestPaidToDate,
    remainingPrincipal: unpaidPrincipal,
    remainingInterest,
    totalInterest,
    baselineTotalInterest,
    totalExtraPrepaid,
    monthsSaved,
    interestSaved,
    totalPayable,
    currentMonthPrincipal: isCompleted ? 0 : activeRow?.principalPart ?? 0,
    currentMonthInterest: isCompleted ? 0 : activeRow?.interestPart ?? 0,
    currentMonthPayment: isCompleted ? 0 : activeRow?.payment ?? monthlyPayment,
    currentInstallmentNumber: isCompleted ? null : activeRow?.installmentNumber ?? null,
    loanDate: item.loanDate,
    firstPaymentDate,
    payoffMonthKey,
    payoffDate,
    freeMonthKey,
    rows,
  };
}

/**
 * Calculate the Early Payoff / Lump-Sum Closing quote for an installment (e.g. Credit Card installment):
 *   totalPayoff = remainingPrincipal + nextMonthInterest (ONLY 1 month of next-month interest)
 *   interestSaved = remainingInterest - nextMonthInterest
 */
export function calculateEarlyPayoffQuote(
  item: DebtItem,
  activeMonth?: string
): EarlyPayoffQuote {
  const baseItem: DebtItem = item.earlyPayoff ? { ...item, earlyPayoff: undefined } : item;
  const schedule = buildInstallmentAmortization(baseItem, activeMonth, 0);
  const nextUnpaidRow = schedule.rows.find((r) => r.status !== 'paid');
  const remainingPrincipal = roundCurrency(schedule.remainingPrincipal);
  const nextMonthInterest = roundCurrency(nextUnpaidRow?.interestPart ?? 0);
  const totalPayoff = roundCurrency(remainingPrincipal + nextMonthInterest);
  const interestSaved = roundCurrency(Math.max(0, schedule.remainingInterest - nextMonthInterest));

  return {
    itemId: item.id,
    remainingPrincipal,
    nextMonthInterest,
    totalPayoff,
    interestSaved,
    remainingInstallmentsCleared: schedule.remainingCount,
    nextUnpaidMonthKey: nextUnpaidRow?.monthKey ?? null,
    isAlreadyCompleted: schedule.isCompleted || remainingPrincipal <= 0,
  };
}

/**
 * Compute live usage, available limit, monthly payment due, and payoff summary
 * for an InstallmentLoanLine across all linked drawdowns.
 */
export function getLoanLineUsage(
  line: InstallmentLoanLine,
  items: DebtItem[],
  activeMonth: string,
  loanPayments: LoanPaymentRecord[] = []
): LoanLineUsageSummary {
  const drawdowns = items.filter(
    (i) => i.category === 'installment' && i.loanLineId === line.id
  );
  const linePayments = loanPayments.filter((p) => p.loanLineId === line.id);
  const allTimeInitialPayments = roundCurrency(
    linePayments
      .filter((p) => p.kind === 'installment' && (p.debtItemIds?.length ?? 0) === 0)
      .reduce((sum, p) => sum + Math.max(0, p.amount), 0)
  );
  const initialUsed = roundCurrency(
    Math.max(0, Math.max(0, line.initialUsedBalance ?? 0) - allTimeInitialPayments)
  );

  let usedFromDrawdowns = 0;
  let thisMonthScheduled = 0;
  let markedPaidThisMonth = 0;
  let totalRemainingInterest = 0;
  let totalExtraPrepaid = 0;
  let totalInterestSaved = 0;
  let latestPayoffMonth: string | null = null;
  let latestPayoffDate: string | null = null;
  const activeDrawdowns: DebtItem[] = [];
  const unpaidDrawdownsThisMonth: DebtItem[] = [];
  const paidItemIdsThisMonth = new Set<string>();

  for (const item of drawdowns) {
    const sched = buildInstallmentAmortization(item, activeMonth);
    totalExtraPrepaid = roundCurrency(totalExtraPrepaid + sched.totalExtraPrepaid);
    totalInterestSaved = roundCurrency(totalInterestSaved + sched.interestSaved);

    if (!sched.isCompleted) {
      activeDrawdowns.push(item);
      usedFromDrawdowns = roundCurrency(usedFromDrawdowns + sched.remainingPrincipal);
      totalRemainingInterest = roundCurrency(totalRemainingInterest + sched.remainingInterest);
      if (!latestPayoffMonth || sched.payoffMonthKey > latestPayoffMonth) {
        latestPayoffMonth = sched.payoffMonthKey;
        latestPayoffDate = sched.payoffDate;
      }
    }

    const rowForMonth = sched.rows.find((r) => r.monthKey === activeMonth);
    if (rowForMonth) {
      thisMonthScheduled = roundCurrency(thisMonthScheduled + rowForMonth.payment);
      if (rowForMonth.status === 'paid') {
        markedPaidThisMonth = roundCurrency(markedPaidThisMonth + rowForMonth.payment);
        paidItemIdsThisMonth.add(item.id);
      } else {
        unpaidDrawdownsThisMonth.push(item);
      }
    }
  }

  // Count partial / unlinked installment payments recorded for activeMonth without double-counting items already marked paid
  let partialPaymentsThisMonth = 0;
  for (const p of linePayments) {
    if (p.kind !== 'installment' || p.monthKey !== activeMonth) continue;
    const ids = p.debtItemIds ?? [];
    if (ids.length === 0) {
      partialPaymentsThisMonth = roundCurrency(partialPaymentsThisMonth + Math.max(0, p.amount));
    } else {
      const allMarkedPaid = ids.every((id) => paidItemIdsThisMonth.has(id));
      if (!allMarkedPaid) {
        partialPaymentsThisMonth = roundCurrency(partialPaymentsThisMonth + Math.max(0, p.amount));
      }
    }
  }

  const thisMonthPaid = roundCurrency(markedPaidThisMonth + partialPaymentsThisMonth);
  const usedPrincipal = roundCurrency(initialUsed + usedFromDrawdowns);
  const availableLimit = roundCurrency(Math.max(0, line.creditLimit - usedPrincipal));
  const utilizationPct =
    line.creditLimit > 0 ? Math.min(100, (usedPrincipal / line.creditLimit) * 100) : 0;
  const thisMonthDue = roundCurrency(Math.max(0, thisMonthScheduled - thisMonthPaid));

  return {
    line,
    drawdowns,
    activeDrawdowns,
    initialUsed,
    usedPrincipal,
    availableLimit,
    utilizationPct,
    thisMonthScheduled,
    thisMonthPaid,
    thisMonthDue,
    totalRemainingInterest,
    totalExtraPrepaid,
    totalInterestSaved,
    latestPayoffMonth,
    latestPayoffDate,
    unpaidDrawdownsThisMonth,
  };
}

/**
 * Merge multiple installment drawdowns under the same loan line into a combined
 * month-by-month repayment table (with optional simulated extra monthly prepayment
 * allocated to the highest-rate active drawdown first — Avalanche).
 */
export function buildCombinedLoanSchedule(
  drawdowns: DebtItem[],
  activeMonth: string,
  simulatedExtraMonthly = 0,
  dueDay = 25
): CombinedLoanScheduleRow[] {
  if (drawdowns.length === 0) return [];
  const safeExtra = roundCurrency(Math.max(0, simulatedExtraMonthly));
  // Distribute simulated extra monthly prepayment to the highest-interest active drawdown
  const prioritized = [...drawdowns].sort(
    (a, b) => (b.interestRate ?? 0) - (a.interestRate ?? 0) || b.amount - a.amount
  );
  const targetForExtraId = safeExtra > 0 ? prioritized[0]?.id : undefined;

  const monthMap = new Map<
    string,
    {
      payment: number;
      extraPrepayment: number;
      principalPart: number;
      interestPart: number;
      remainingPrincipal: number;
      activeLoanCount: number;
      allPaid: boolean;
      hasCurrent: boolean;
    }
  >();

  for (const item of drawdowns) {
    const extraForItem = item.id === targetForExtraId ? safeExtra : 0;
    const sched = buildInstallmentAmortization(item, activeMonth, extraForItem);
    for (const row of sched.rows) {
      const existing = monthMap.get(row.monthKey) ?? {
        payment: 0,
        extraPrepayment: 0,
        principalPart: 0,
        interestPart: 0,
        remainingPrincipal: 0,
        activeLoanCount: 0,
        allPaid: true,
        hasCurrent: false,
      };
      existing.payment = roundCurrency(existing.payment + row.payment);
      existing.extraPrepayment = roundCurrency(existing.extraPrepayment + row.extraPrepayment);
      existing.principalPart = roundCurrency(existing.principalPart + row.principalPart);
      existing.interestPart = roundCurrency(existing.interestPart + row.interestPart);
      existing.remainingPrincipal = roundCurrency(
        existing.remainingPrincipal + row.remainingPrincipal
      );
      existing.activeLoanCount += 1;
      if (row.status !== 'paid') existing.allPaid = false;
      if (row.status === 'current') existing.hasCurrent = true;
      monthMap.set(row.monthKey, existing);
    }
  }

  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, agg]) => ({
      monthKey,
      paymentDate: buildPaymentDateForMonth(monthKey, dueDay),
      payment: agg.payment,
      extraPrepayment: agg.extraPrepayment,
      principalPart: agg.principalPart,
      interestPart: agg.interestPart,
      remainingPrincipal: agg.remainingPrincipal,
      activeLoanCount: agg.activeLoanCount,
      status: agg.allPaid ? 'paid' : agg.hasCurrent ? 'current' : 'upcoming',
    }));
}

// ---------------------------------------------------------------------------
// Receivables (Money Lent to Others / Friend Card Favors)
// ---------------------------------------------------------------------------

export interface ReceivableMetrics {
  totalRepaid: number;
  remainingAmount: number;
  progressPct: number;
  isSettled: boolean;
  isOverdue: boolean;
  daysOverdue: number;
  status: 'settled' | 'overdue' | 'active';
  totalInstallments: number | null;
  paidInstallments: number;
  remainingInstallments: number;
  perInstallmentAmount: number | null;
  nextDueDate: string | null;
}

export interface BorrowerSummaryRow {
  borrowerName: string;
  totalRemaining: number;
  totalPrincipal: number;
  activeItemCount: number;
  hasOverdue: boolean;
}

export interface ReceivablesSummary {
  totalOutstanding: number;
  cashLentOutstanding: number;
  cardLentOutstanding: number;
  unlinkedOutstanding: number;
  repaidThisMonth: number;
  totalRepaidAllTime: number;
  activeCount: number;
  overdueCount: number;
  settledCount: number;
  borrowers: BorrowerSummaryRow[];
}

export function getReceivableMetrics(
  item: ReceivableItem,
  todayKey: string = getTodayDateKey()
): ReceivableMetrics {
  const principal = roundCurrency(Math.max(0, item.principal));
  const totalRepaid = roundCurrency(
    item.repayments.reduce((sum, r) => sum + Math.max(0, r.amount), 0)
  );
  const remainingAmount = roundCurrency(Math.max(0, principal - totalRepaid));
  const progressPct =
    principal > 0 ? Math.min(100, (totalRepaid / principal) * 100) : 100;
  const isSettled = remainingAmount <= 0;

  let totalInstallments: number | null = null;
  let paidInstallments = 0;
  let remainingInstallments = 0;
  let perInstallmentAmount: number | null = null;
  let nextDueDate: string | null = item.dueDate ?? null;

  if (item.repaymentMode === 'installment') {
    totalInstallments = Math.max(2, Math.round(item.totalInstallments ?? 3));
    perInstallmentAmount = roundCurrency(principal / totalInstallments);
    paidInstallments = isSettled
      ? totalInstallments
      : Math.min(totalInstallments - 1, item.repayments.length);
    remainingInstallments = isSettled
      ? 0
      : Math.max(1, totalInstallments - paidInstallments);

    if (!isSettled) {
      const startMonthKey = item.lendDate.slice(0, 7);
      const nextMonthKey = addMonths(startMonthKey, paidInstallments + 1);
      const { year, month } = parseMonthKey(nextMonthKey);
      const fallbackDay = Number(item.lendDate.slice(8, 10)) || 1;
      const targetDay = clampDayInMonth(year, month, item.dueDay ?? fallbackDay);
      nextDueDate = formatDateKey(year, month, targetDay);
    }
  }

  let isOverdue = false;
  let daysOverdue = 0;
  if (!isSettled && nextDueDate && nextDueDate < todayKey) {
    isOverdue = true;
    const [dy, dm, dd] = nextDueDate.split('-').map(Number);
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const diffMs =
      new Date(ty, tm - 1, td).getTime() - new Date(dy, dm - 1, dd).getTime();
    daysOverdue = Math.max(1, Math.round(diffMs / 86400000));
  }

  const status: ReceivableMetrics['status'] = isSettled
    ? 'settled'
    : isOverdue
    ? 'overdue'
    : 'active';

  return {
    totalRepaid,
    remainingAmount,
    progressPct,
    isSettled,
    isOverdue,
    daysOverdue,
    status,
    totalInstallments,
    paidInstallments,
    remainingInstallments,
    perInstallmentAmount,
    nextDueDate,
  };
}

export function buildReceivablesSummary(
  receivables: ReceivableItem[] = [],
  activeMonth: string,
  todayKey: string = getTodayDateKey()
): ReceivablesSummary {
  let totalOutstanding = 0;
  let cashLentOutstanding = 0;
  let cardLentOutstanding = 0;
  let unlinkedOutstanding = 0;
  let repaidThisMonth = 0;
  let totalRepaidAllTime = 0;
  let activeCount = 0;
  let overdueCount = 0;
  let settledCount = 0;

  const borrowerMap = new Map<
    string,
    {
      borrowerName: string;
      totalRemaining: number;
      totalPrincipal: number;
      activeItemCount: number;
      hasOverdue: boolean;
    }
  >();

  for (const item of receivables) {
    const m = getReceivableMetrics(item, todayKey);
    totalRepaidAllTime = roundCurrency(totalRepaidAllTime + m.totalRepaid);

    for (const rep of item.repayments) {
      if (rep.date.startsWith(activeMonth)) {
        repaidThisMonth = roundCurrency(repaidThisMonth + Math.max(0, rep.amount));
      }
    }

    if (m.isSettled) {
      settledCount += 1;
      continue;
    }

    activeCount += 1;
    if (m.isOverdue) overdueCount += 1;

    totalOutstanding = roundCurrency(totalOutstanding + m.remainingAmount);
    if (item.sourceType === 'cash') {
      cashLentOutstanding = roundCurrency(cashLentOutstanding + m.remainingAmount);
    } else if (item.sourceType === 'card') {
      cardLentOutstanding = roundCurrency(cardLentOutstanding + m.remainingAmount);
    } else {
      unlinkedOutstanding = roundCurrency(unlinkedOutstanding + m.remainingAmount);
    }

    const key = item.borrowerName.trim().toLowerCase();
    const existing = borrowerMap.get(key) ?? {
      borrowerName: item.borrowerName.trim(),
      totalRemaining: 0,
      totalPrincipal: 0,
      activeItemCount: 0,
      hasOverdue: false,
    };
    existing.totalRemaining = roundCurrency(existing.totalRemaining + m.remainingAmount);
    existing.totalPrincipal = roundCurrency(existing.totalPrincipal + item.principal);
    existing.activeItemCount += 1;
    if (m.isOverdue) existing.hasOverdue = true;
    borrowerMap.set(key, existing);
  }

  const borrowers = Array.from(borrowerMap.values()).sort(
    (a, b) => b.totalRemaining - a.totalRemaining || a.borrowerName.localeCompare(b.borrowerName)
  );

  return {
    totalOutstanding,
    cashLentOutstanding,
    cardLentOutstanding,
    unlinkedOutstanding,
    repaidThisMonth,
    totalRepaidAllTime,
    activeCount,
    overdueCount,
    settledCount,
    borrowers,
  };
}

export interface ToggleDebtPaidResult {
  nextItems: DebtItem[];
  nextAssets: AssetItem[];
  itemName?: string;
  markedPaid: boolean;
  /** True when toggle was blocked because item was settled immediately via Early Payoff */
  blockedByEarlyPayoff?: boolean;
  /** Negative when cash was deducted, positive when cash was refunded, 0 when no cash account moved */
  cashDelta: number;
  /** Explains why cashDelta is 0 when marking paid */
  cashSkipReason?:
    | 'no_cash_account'
    | 'covered_by_card'
    | 'covered_by_loan'
    | 'no_selected_account'
    | 'zero_amount';
  affectedAssetName?: string;
  affectedAssetBalance?: number;
  hasRegularCashAccount: boolean;
}

/**
 * Pure state transition for ticking/unticking a monthly bill (installment loan, Fix bill,
 * general installment, or one-off) as paid with exact reversible cash-account reconciliation.
 * Strictly excludes hidden Emergency Vault accounts, locks immediately-settled Early Payoff
 * rows against accidental re-charge, and prevents double-deduction when a card bill payment
 * or partial loan bill payment was already logged for the same month.
 */
export function applyToggleDebtPaid(
  items: DebtItem[],
  assets: AssetItem[],
  loanPayments: LoanPaymentRecord[],
  defaultCashAssetId: string | undefined,
  itemId: string,
  monthKey: string,
  todayKey: string = getTodayDateKey(),
  cardPayments: CardPaymentRecord[] = [],
  creditCards: CreditCardItem[] = [],
  expenses: DailyExpenseItem[] = []
): ToggleDebtPaidResult {
  const target = items.find((i) => i.id === itemId);
  const regularCashAssets = assets.filter(
    (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
  );
  const hasRegularCashAccount = regularCashAssets.length > 0;

  if (!target) {
    return {
      nextItems: items,
      nextAssets: assets,
      markedPaid: false,
      cashDelta: 0,
      hasRegularCashAccount,
    };
  }

  // Guard: Installment closed immediately via Early Payoff cannot be toggled via normal checkbox
  // (must use Undo Early Payoff to refund the exact lump sum and prevent double-deduction)
  if (
    target.category === 'installment' &&
    target.earlyPayoff?.settledImmediately &&
    monthKey === target.earlyPayoff.monthKey
  ) {
    return {
      nextItems: items,
      nextAssets: assets,
      itemName: target.name,
      markedPaid: true,
      blockedByEarlyPayoff: true,
      cashDelta: 0,
      hasRegularCashAccount,
    };
  }

  const alreadyPaid = target.paidMonths.includes(monthKey);

  // Branch 1: Untick (Mark Unpaid) -> exact refund using recorded paidCashRecords[monthKey]
  if (alreadyPaid) {
    const cashRec = target.paidCashRecords?.[monthKey];
    const refundAsset = cashRec
      ? assets.find((a) => a.id === cashRec.assetId && !a.isEmergencyFund)
      : undefined;
    const refundAmount =
      cashRec && refundAsset && cashRec.amount > 0 ? roundCurrency(cashRec.amount) : 0;
    const nextBalance =
      refundAsset && refundAmount > 0
        ? roundCurrency(refundAsset.amount + refundAmount)
        : undefined;

    const nextAssets =
      refundAsset && refundAmount > 0 && nextBalance !== undefined
        ? assets.map((a) =>
            a.id === refundAsset.id ? { ...a, amount: nextBalance, updatedAt: todayKey } : a
          )
        : assets;

    const nextItems = items.map((item) => {
      if (item.id !== itemId) return item;
      const nextPaidMonths = item.paidMonths.filter((m) => m !== monthKey);
      const restRecords = { ...(item.paidCashRecords ?? {}) };
      delete restRecords[monthKey];
      return {
        ...item,
        paidMonths: nextPaidMonths,
        paidCashRecords: Object.keys(restRecords).length > 0 ? restRecords : undefined,
      };
    });

    return {
      nextItems,
      nextAssets,
      itemName: target.name,
      markedPaid: false,
      cashDelta: refundAmount,
      affectedAssetName: refundAmount > 0 ? refundAsset?.name : undefined,
      affectedAssetBalance: nextBalance,
      hasRegularCashAccount,
    };
  }

  // Branch 2: Tick (Mark Paid) -> compute remaining unpaid amount & deduct from primary regular cash account
  const effectiveTargetAmount = getEffectiveItemAmountInMonth(target, monthKey);
  let partialAlreadyPaid = 0;
  let coveredByLoan = false;
  let coveredByCard = false;

  if (target.loanLineId) {
    const monthLoanInstallmentPays = loanPayments.filter(
      (p) =>
        p.loanLineId === target.loanLineId &&
        p.monthKey === monthKey &&
        p.kind === 'installment' &&
        p.debtItemIds.includes(target.id)
    );
    for (const p of monthLoanInstallmentPays) {
      if (p.debtItemIds.length <= 1) {
        partialAlreadyPaid = roundCurrency(partialAlreadyPaid + Math.max(0, p.amount));
      } else {
        const groupTotal = p.debtItemIds.reduce((sum, id) => {
          const found = items.find((x) => x.id === id);
          return sum + Math.max(0, found ? getEffectiveItemAmountInMonth(found, monthKey) : 0);
        }, 0);
        if (groupTotal > 0) {
          partialAlreadyPaid = roundCurrency(
            partialAlreadyPaid +
              Math.max(0, p.amount) * (Math.max(0, effectiveTargetAmount) / groupTotal)
          );
        }
      }
    }
    if (partialAlreadyPaid >= roundCurrency(effectiveTargetAmount - 0.01) && effectiveTargetAmount > 0) {
      coveredByLoan = true;
    }
  }

  // Prevent double-deduction when a card bill payment already covered this card-linked bill in monthKey
  if (target.cardId && cardPayments.length > 0) {
    const monthCardPaid = roundCurrency(
      cardPayments
        .filter((p) => {
          const pMonth =
            p.monthKey && /^\d{4}-\d{2}$/.test(p.monthKey) ? p.monthKey : p.date.slice(0, 7);
          return p.cardId === target.cardId && pMonth === monthKey;
        })
        .reduce((sum, p) => sum + Math.max(0, p.amount), 0)
    );
    if (monthCardPaid > 0) {
      const card = creditCards.find((c) => c.id === target.cardId);
      const rolloverEnabled = card ? isCardRolloverEnabled(card) : false;
      const win = card ? getCardStatementWindow(card, monthKey) : null;
      const cardCycleSwipe = roundCurrency(
        expenses
          .filter((e) => {
            if (e.cardId !== target.cardId) return false;
            return rolloverEnabled && win
              ? e.date >= win.periodStart && e.date <= win.periodEnd
              : e.date.startsWith(monthKey);
          })
          .reduce((sum, e) => sum + Math.max(0, e.amount), 0)
      );

      let otherCardSettledWithoutCashRec = 0;
      let unpaidCardLinkedSum = 0;
      for (const item of items) {
        if (item.cardId !== target.cardId || !isItemActiveInMonth(item, monthKey)) continue;
        if (item.category === 'installment' && item.earlyPayoff?.settledImmediately) continue;
        const amt = getEffectiveItemAmountInMonth(item, monthKey);
        if (item.paidMonths.includes(monthKey)) {
          if (!item.paidCashRecords?.[monthKey]) {
            otherCardSettledWithoutCashRec = roundCurrency(otherCardSettledWithoutCashRec + amt);
          }
        } else {
          unpaidCardLinkedSum = roundCurrency(unpaidCardLinkedSum + amt);
        }
      }

      const cardPoolForUnpaidLinked = roundCurrency(
        Math.max(0, monthCardPaid - cardCycleSwipe - otherCardSettledWithoutCashRec)
      );
      if (cardPoolForUnpaidLinked > 0 && unpaidCardLinkedSum > 0) {
        const coveredShare =
          cardPoolForUnpaidLinked >= unpaidCardLinkedSum
            ? effectiveTargetAmount
            : roundCurrency(
                cardPoolForUnpaidLinked * (effectiveTargetAmount / unpaidCardLinkedSum)
              );
        partialAlreadyPaid = roundCurrency(partialAlreadyPaid + coveredShare);
        if (partialAlreadyPaid >= roundCurrency(effectiveTargetAmount - 0.01) && effectiveTargetAmount > 0) {
          coveredByCard = true;
        }
      }
    }
  }

  const rawDeduct = roundCurrency(Math.max(0, effectiveTargetAmount - partialAlreadyPaid));
  const deductAmount = rawDeduct <= 0.01 ? 0 : rawDeduct;
  const preferredId = defaultCashAssetId || regularCashAssets[0]?.id;
  const targetAsset =
    regularCashAssets.find((a) => a.id === preferredId) ?? regularCashAssets[0];

  const shouldDeductCash = Boolean(targetAsset && deductAmount > 0);
  const cashSkipReason: ToggleDebtPaidResult['cashSkipReason'] = shouldDeductCash
    ? undefined
    : effectiveTargetAmount <= 0
    ? 'zero_amount'
    : coveredByCard
    ? 'covered_by_card'
    : coveredByLoan
    ? 'covered_by_loan'
    : !targetAsset
    ? 'no_cash_account'
    : 'zero_amount';

  const nextBalance =
    shouldDeductCash && targetAsset
      ? roundCurrency(targetAsset.amount - deductAmount)
      : undefined;

  const nextAssets =
    shouldDeductCash && targetAsset && nextBalance !== undefined
      ? assets.map((a) =>
          a.id === targetAsset.id ? { ...a, amount: nextBalance, updatedAt: todayKey } : a
        )
      : assets;

  const nextItems = items.map((item) => {
    if (item.id !== itemId) return item;
    const nextPaidMonths = [...item.paidMonths, monthKey].sort();
    const nextRecords =
      shouldDeductCash && targetAsset
        ? {
            ...(item.paidCashRecords ?? {}),
            [monthKey]: {
              assetId: targetAsset.id,
              amount: deductAmount,
              paidAt: todayKey,
            },
          }
        : item.paidCashRecords;
    return {
      ...item,
      paidMonths: nextPaidMonths,
      paidCashRecords: nextRecords,
    };
  });

  return {
    nextItems,
    nextAssets,
    itemName: target.name,
    markedPaid: true,
    cashDelta: shouldDeductCash ? -deductAmount : 0,
    cashSkipReason,
    affectedAssetName: shouldDeductCash ? targetAsset?.name : undefined,
    affectedAssetBalance: nextBalance,
    hasRegularCashAccount,
  };
}

/**
 * Pure atomic settlement for paying a standalone general bill directly from a Bill Alert
 * with a user-confirmed payment amount and chosen regular cash account (never touches Emergency Vault).
 * Writes exact paidCashRecords[monthKey] so unticking later refunds the exact amount to the exact account.
 */
export function applyPayStandaloneDebtAlert(
  items: DebtItem[],
  assets: AssetItem[],
  itemId: string,
  monthKey: string,
  paidAmount: number,
  selectedAssetId: string | undefined,
  todayKey: string = getTodayDateKey()
): ToggleDebtPaidResult {
  const target = items.find((i) => i.id === itemId);
  const regularCashAssets = assets.filter(
    (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
  );
  const hasRegularCashAccount = regularCashAssets.length > 0;
  const cleanAmount = roundCurrency(Math.max(0, paidAmount));

  if (!target || target.paidMonths.includes(monthKey)) {
    return {
      nextItems: items,
      nextAssets: assets,
      itemName: target?.name,
      markedPaid: Boolean(target?.paidMonths.includes(monthKey)),
      cashDelta: 0,
      hasRegularCashAccount,
    };
  }

  const targetAsset = selectedAssetId
    ? regularCashAssets.find((a) => a.id === selectedAssetId)
    : undefined;
  const shouldDeductCash = Boolean(targetAsset && cleanAmount > 0);
  const cashSkipReason: ToggleDebtPaidResult['cashSkipReason'] = shouldDeductCash
    ? undefined
    : !hasRegularCashAccount
    ? 'no_cash_account'
    : !selectedAssetId || !targetAsset
    ? 'no_selected_account'
    : 'zero_amount';
  const nextBalance =
    shouldDeductCash && targetAsset
      ? roundCurrency(targetAsset.amount - cleanAmount)
      : undefined;

  const nextAssets =
    shouldDeductCash && targetAsset && nextBalance !== undefined
      ? assets.map((a) =>
          a.id === targetAsset.id ? { ...a, amount: nextBalance, updatedAt: todayKey } : a
        )
      : assets;

  const nextItems = items.map((item) => {
    if (item.id !== itemId) return item;
    const nextPaidMonths = Array.from(new Set([...item.paidMonths, monthKey])).sort();
    const nextRecords =
      shouldDeductCash && targetAsset
        ? {
            ...(item.paidCashRecords ?? {}),
            [monthKey]: {
              assetId: targetAsset.id,
              amount: cleanAmount,
              paidAt: todayKey,
            },
          }
        : item.paidCashRecords;
    return {
      ...item,
      paidMonths: nextPaidMonths,
      paidCashRecords: nextRecords,
    };
  });

  return {
    nextItems,
    nextAssets,
    itemName: target.name,
    markedPaid: true,
    cashDelta: shouldDeductCash ? -cleanAmount : 0,
    cashSkipReason,
    affectedAssetName: shouldDeductCash ? targetAsset?.name : undefined,
    affectedAssetBalance: nextBalance,
    hasRegularCashAccount,
  };
}

export interface DeleteLoanPaymentResult {
  nextLoanPayments: LoanPaymentRecord[];
  nextItems: DebtItem[];
  nextAssets: AssetItem[];
  removedPayment?: LoanPaymentRecord;
  refundedAssetName?: string;
  refundedAssetBalance?: number;
}

/**
 * Pure reversible deletion for a LoanPaymentRecord:
 * refunds exact amount to original non-emergency cash asset, removes matching extraPrepayment
 * when kind === 'prepayment', and unmarks paidMonths for covered installment drawdowns when no
 * other installment payment covers that month.
 */
export function applyDeleteLoanPayment(
  loanPayments: LoanPaymentRecord[],
  items: DebtItem[],
  assets: AssetItem[],
  paymentId: string,
  todayKey: string = getTodayDateKey()
): DeleteLoanPaymentResult {
  const target = loanPayments.find((p) => p.id === paymentId);
  if (!target) {
    return {
      nextLoanPayments: loanPayments,
      nextItems: items,
      nextAssets: assets,
    };
  }

  const nextLoanPayments = loanPayments.filter((p) => p.id !== paymentId);
  const refundAsset = target.assetId
    ? assets.find((a) => a.id === target.assetId && !a.isEmergencyFund)
    : undefined;
  const refundAmt = roundCurrency(Math.max(0, target.amount));
  const nextBal =
    refundAsset && refundAmt > 0 ? roundCurrency(refundAsset.amount + refundAmt) : undefined;

  const nextAssets =
    refundAsset && refundAmt > 0 && nextBal !== undefined
      ? assets.map((a) =>
          a.id === refundAsset.id ? { ...a, amount: nextBal, updatedAt: todayKey } : a
        )
      : assets;

  const prepayId =
    target.kind === 'prepayment' && target.id.startsWith('lpay-pre-')
      ? target.id.slice('lpay-pre-'.length)
      : undefined;

  const targetItemIds = new Set(target.debtItemIds ?? []);

  const nextItems = items.map((item) => {
    let updated = item;

    if (prepayId && item.extraPrepayments?.some((pre) => pre.id === prepayId)) {
      const remainingPre = item.extraPrepayments.filter((pre) => pre.id !== prepayId);
      updated = {
        ...updated,
        extraPrepayments: remainingPre.length > 0 ? remainingPre : undefined,
      };
    }

    if (
      target.kind === 'installment' &&
      targetItemIds.has(item.id) &&
      item.paidMonths.includes(target.monthKey) &&
      !item.paidCashRecords?.[target.monthKey]
    ) {
      // Only unmark paid if no other installment payment still covers this item in the same month
      const otherCovering = nextLoanPayments.some(
        (p) =>
          p.kind === 'installment' &&
          p.monthKey === target.monthKey &&
          p.debtItemIds.includes(item.id)
      );
      if (!otherCovering) {
        updated = {
          ...updated,
          paidMonths: updated.paidMonths.filter((m) => m !== target.monthKey),
        };
      }
    }

    return updated;
  });

  return {
    nextLoanPayments,
    nextItems,
    nextAssets,
    removedPayment: target,
    refundedAssetName: refundAsset && refundAmt > 0 ? refundAsset.name : undefined,
    refundedAssetBalance: nextBal,
  };
}






