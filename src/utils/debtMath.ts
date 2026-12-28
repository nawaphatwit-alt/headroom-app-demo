import {
  ActiveDebtEntry,
  AppLanguage,
  AssetCategory,
  CardNetwork,
  CreditCardItem,
  CreditCardType,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  FinanceState,
  HeadroomMode,
  IncomeItem,
  InterestType,
  LoanCalculation,
  MonthSummary,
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

export function formatTHB(value: number, showSign = false): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded).toLocaleString('th-TH');
  if (rounded < 0) return `-฿${abs}`;
  if (showSign && rounded > 0) return `+฿${abs}`;
  return `฿${abs}`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('th-TH');
}

/**
 * Calculate installment payment for 0%, Flat Rate, or Effective Rate (Reducing Balance).
 */
export function calculateLoan(
  principal: number,
  annualRate: number,
  months: number,
  interestType: InterestType
): LoanCalculation {
  const safePrincipal = Math.max(0, principal);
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
    const monthlyPayment = Math.ceil(safePrincipal / safeMonths);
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
    const totalInterest = Math.round(safePrincipal * (safeRate / 100) * (safeMonths / 12));
    const totalPayment = safePrincipal + totalInterest;
    const monthlyPayment = Math.ceil(totalPayment / safeMonths);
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
  const monthlyPayment = Math.ceil(exactMonthly);
  const totalPayment = Math.round(exactMonthly * safeMonths);
  const totalInterest = Math.max(0, totalPayment - safePrincipal);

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
  const remainingBalance = remainingCount * item.amount;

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
    totalInterest,
  };
}

export function isItemActiveInMonth(item: DebtItem, monthKey: string): boolean {
  const diff = monthDiff(item.startMonth, monthKey);
  if (item.category === 'oneoff') return diff === 0;
  if (item.category === 'fixed') return diff >= 0;
  const { remainingScheduled } = getInstallmentMetrics(item);
  return diff >= 0 && diff < remainingScheduled;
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
  expenses: DailyExpenseItem[] = []
) {
  const linkedItems = items.filter((i) => i.cardId === card.id);
  const initialUsed = Math.max(0, card.initialUsedBalance ?? 0);
  const cycleWindow = getCardStatementWindow(card, monthKey);
  let linkedUsedCredit = 0;
  let linkedDebtDue = 0;
  let activeCount = 0;

  for (const item of linkedItems) {
    const active = isItemActiveInMonth(item, monthKey);
    if (active) {
      activeCount += 1;
      linkedDebtDue += item.amount;
    }
    if (item.category === 'installment') {
      linkedUsedCredit += getInstallmentMetrics(item).remainingBalance;
    } else if (active && !item.paidMonths.includes(monthKey)) {
      linkedUsedCredit += item.amount;
    }
  }

  const cardExpenses = expenses.filter((e) => e.cardId === card.id);
  const cycleExpenses = cardExpenses.filter(
    (e) => e.date >= cycleWindow.periodStart && e.date <= cycleWindow.periodEnd
  );
  const openCycleExpenses = cardExpenses.filter(
    (e) => e.date >= cycleWindow.openStart && e.date <= cycleWindow.openEnd
  );

  const cycleExpenseTotal = cycleExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0);
  const openCycleExpenseTotal = openCycleExpenses.reduce(
    (sum, e) => sum + Math.max(0, e.amount),
    0
  );

  const thisMonthDue = linkedDebtDue + cycleExpenseTotal;
  const usedCredit =
    initialUsed + linkedUsedCredit + cycleExpenseTotal + openCycleExpenseTotal;
  const availableCredit = Math.max(0, card.creditLimit - usedCredit);
  const utilizationPct =
    card.creditLimit > 0 ? Math.min(100, (usedCredit / card.creditLimit) * 100) : 0;

  return {
    cycleWindow,
    linkedItems,
    activeCount,
    initialUsed,
    linkedUsedCredit,
    linkedDebtDue,
    cycleExpenses,
    cycleExpenseTotal,
    openCycleExpenses,
    openCycleExpenseTotal,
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
  headroomMode: HeadroomMode = 'live'
): MonthSummary {
  const totalIncome = getMonthlyIncomeTotal(incomes, monthlyIncome, monthKey);
  const entries: ActiveDebtEntry[] = [];
  const endingItems: DebtItem[] = [];

  let fixedTotal = 0;
  let installmentTotal = 0;
  let oneOffTotal = 0;
  let paidTotal = 0;
  let remainingInstallmentBalance = 0;

  for (const item of items) {
    if (item.category === 'installment') {
      const m = getInstallmentMetrics(item);
      remainingInstallmentBalance += m.remainingBalance;
    }
  }

  for (const item of items) {
    if (!isItemActiveInMonth(item, monthKey)) continue;

    const isPaid = item.paidMonths.includes(monthKey);
    if (isPaid) paidTotal += item.amount;

    if (item.category === 'fixed') {
      fixedTotal += item.amount;
      entries.push({ item, isPaid });
    } else if (item.category === 'oneoff') {
      oneOffTotal += item.amount;
      entries.push({ item, isPaid });
    } else {
      installmentTotal += item.amount;
      const metrics = getInstallmentMetrics(item);
      const diff = monthDiff(item.startMonth, monthKey);
      const currentInstallment = metrics.initialPaid + diff + 1;
      const isFinalMonth = currentInstallment === metrics.total;
      if (isFinalMonth) endingItems.push(item);

      entries.push({
        item,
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
    const amt = Math.max(0, exp.amount);
    if (exp.cardId && cardIdSet.has(exp.cardId)) {
      cardDailySpent += amt;
    } else {
      cashDailySpent += amt;
    }
  }
  const totalDailySpent = cashDailySpent + cardDailySpent;

  let cardSwipeDue = 0;
  for (const card of creditCards) {
    const win = getCardStatementWindow(card, monthKey);
    for (const exp of expenses) {
      if (exp.cardId === card.id && exp.date >= win.periodStart && exp.date <= win.periodEnd) {
        cardSwipeDue += Math.max(0, exp.amount);
      }
    }
  }

  const scheduledDebt = fixedTotal + installmentTotal + oneOffTotal;
  const effectiveTotalDebt = scheduledDebt + cardSwipeDue;

  const baseLiving = Math.max(0, livingExpense);
  const dailyOverspend =
    baseLiving > 0 ? Math.max(0, cashDailySpent - baseLiving) : cashDailySpent;
  const effectiveLivingExpense = baseLiving + dailyOverspend;

  const plannedHeadroom = totalIncome - baseLiving - scheduledDebt;
  const liveHeadroom = totalIncome - effectiveLivingExpense - effectiveTotalDebt;

  const totalDebt = headroomMode === 'live' ? effectiveTotalDebt : scheduledDebt;
  const unpaidTotal = Math.max(0, totalDebt - paidTotal);
  const headroom = headroomMode === 'live' ? liveHeadroom : plannedHeadroom;
  const dsrPercent = totalIncome > 0 ? (totalDebt / totalIncome) * 100 : 0;
  const maxByDsr = Math.max(0, Math.floor((totalIncome * safeDsrLimit) / 100 - totalDebt));
  const maxByCash = Math.max(0, Math.floor(headroom));
  const safeExtraMonthly = totalIncome > 0 ? Math.min(maxByDsr, maxByCash) : 0;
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
    paidTotal,
    unpaidTotal,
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

  const totalSpent = monthExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0);
  const budget = Math.max(0, livingBudget);
  const remainingBudget = budget - totalSpent;
  const overBudgetAmount = budget > 0 ? Math.max(0, totalSpent - budget) : 0;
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
    daysRemaining > 0 && remainingBudget > 0 ? Math.floor(remainingBudget / daysRemaining) : 0;

  const catTotals = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const cat of EXPENSE_CATEGORY_ORDER) {
    catTotals.set(cat, { amount: 0, count: 0 });
  }
  for (const e of monthExpenses) {
    const bucket = catTotals.get(e.category) ?? { amount: 0, count: 0 };
    bucket.amount += Math.max(0, e.amount);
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
  lang: AppLanguage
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
  cash: '#FAF8EC',
  deposit: '#6EE7B7',
  investment: '#7DD3FC',
  gold_crypto: '#FCD34D',
  property: '#C4B5FD',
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
  liquidEmergencyTotal: number;
  nonLiquidTotal: number;
  installmentLiabilities: number;
  cardManualLiabilities: number;
  totalLiabilities: number;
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
  const totalAssets = assets.reduce((sum, a) => sum + Math.max(0, a.amount), 0);
  const liquidEmergencyTotal = assets
    .filter((a) => a.isEmergencyFund)
    .reduce((sum, a) => sum + Math.max(0, a.amount), 0);
  const nonLiquidTotal = Math.max(0, totalAssets - liquidEmergencyTotal);

  // Real-time liabilities aggregated from existing installments + manual card balances
  const installmentLiabilities = state.items
    .filter((i) => i.category === 'installment')
    .reduce((sum, item) => sum + getInstallmentMetrics(item).remainingBalance, 0);

  const cardManualLiabilities = state.creditCards.reduce(
    (sum, c) => sum + Math.max(0, c.initialUsedBalance ?? 0),
    0
  );

  const totalLiabilities = installmentLiabilities + cardManualLiabilities;
  const netWorth = totalAssets - totalLiabilities;

  const monthlyEssentialBurn = Math.max(0, state.livingExpense) + Math.max(0, summary.totalDebt);
  const targetMonths = Math.max(1, state.emergencyTargetMonths || 6);
  const targetFundAmount = monthlyEssentialBurn * targetMonths;
  const runwayMonths =
    monthlyEssentialBurn > 0 ? liquidEmergencyTotal / monthlyEssentialBurn : 0;
  const runwayProgressPct =
    targetFundAmount > 0 ? Math.min(100, (liquidEmergencyTotal / targetFundAmount) * 100) : 0;
  const shortfallAmount = Math.max(0, targetFundAmount - liquidEmergencyTotal);
  const suggestedMonthlySave = summary.headroom > 0 ? Math.round(summary.headroom * 0.5) : 0;
  const monthsToTarget =
    shortfallAmount > 0 && suggestedMonthlySave > 0
      ? Math.ceil(shortfallAmount / suggestedMonthlySave)
      : null;

  const catMap = new Map<AssetCategory, { amount: number; liquidAmount: number; count: number }>();
  for (const cat of ASSET_CATEGORY_ORDER) {
    catMap.set(cat, { amount: 0, liquidAmount: 0, count: 0 });
  }
  for (const asset of assets) {
    const amt = Math.max(0, asset.amount);
    const bucket = catMap.get(asset.category) ?? { amount: 0, liquidAmount: 0, count: 0 };
    bucket.amount += amt;
    if (asset.isEmergencyFund) bucket.liquidAmount += amt;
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

  // 2. Emergency Runway Check
  if (monthlyEssentialBurn <= 0) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Runway' : 'เงินสำรองฉุกเฉิน',
      valueText: '—',
      status: 'neutral',
      statusLabel: isEn ? 'Set Burn' : 'รอตั้งงบ',
      hint: isEn
        ? 'Set living budget or debts to calculate runway months.'
        : 'ระบุงบกินอยู่หรือหนี้เพื่อคำนวณระยะเวลารองรับ',
    });
  } else if (runwayMonths >= targetMonths) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Runway' : 'เงินสำรองฉุกเฉิน',
      valueText: `${runwayMonths.toFixed(1)} ${isEn ? 'mos' : 'เดือน'}`,
      status: 'healthy',
      statusLabel: isEn ? 'Funded' : 'ครบเป้า',
      hint: isEn
        ? `Exceeds your ${targetMonths}-month emergency cushion target.`
        : `ครอบคลุมเป้าหมาย ${targetMonths} เดือนเรียบร้อยแล้ว`,
    });
  } else if (runwayMonths >= Math.min(3, targetMonths * 0.5)) {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Runway' : 'เงินสำรองฉุกเฉิน',
      valueText: `${runwayMonths.toFixed(1)} ${isEn ? 'mos' : 'เดือน'}`,
      status: 'watch',
      statusLabel: isEn ? 'Building' : 'กำลังสะสม',
      hint: isEn
        ? `${formatTHB(shortfallAmount)} more to reach ${targetMonths} months.`
        : `เติมอีก ${formatTHB(shortfallAmount)} จะครบเป้า ${targetMonths} เดือน`,
    });
  } else {
    healthChecks.push({
      id: 'runway',
      label: isEn ? 'Emergency Runway' : 'เงินสำรองฉุกเฉิน',
      valueText: `${runwayMonths.toFixed(1)} ${isEn ? 'mos' : 'เดือน'}`,
      status: 'action',
      statusLabel: isEn ? 'Low Cushion' : 'ควรเติมเพิ่ม',
      hint: isEn
        ? 'Aim for at least 3 months of liquid cash before taking new risk.'
        : 'ควรสะสมเงินสดสภาพคล่องให้ได้อย่างน้อย 3 เดือนก่อนลงทุนเพิ่ม',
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
      const usage = getCreditCardUsage(card, state.items, summary.monthKey, state.expenses);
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
    liquidEmergencyTotal,
    nonLiquidTotal,
    installmentLiabilities,
    cardManualLiabilities,
    totalLiabilities,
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

