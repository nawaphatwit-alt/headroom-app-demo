import { AppLanguage, ExpensePreset, FinanceState } from '../types/debt';
import { DSR_CAUTION_LIMIT, DSR_SAFE_LIMIT, getCurrentMonthKey } from '../utils/debtMath';

const LOCAL_STATE_KEY = 'headroom_local_finance_v1';
const PRIVACY_MODE_KEY = 'headroom_privacy_mode_v1';

export function createDefaultExpensePresets(lang: AppLanguage = 'th'): ExpensePreset[] {
  if (lang === 'en') {
    return [
      { id: 'preset-coffee', title: 'Coffee', amount: 65, category: 'food' },
      { id: 'preset-lunch', title: 'Lunch', amount: 85, category: 'food' },
      { id: 'preset-commute', title: 'Commute', amount: 45, category: 'transport' },
      { id: 'preset-grocery', title: 'Groceries', amount: 250, category: 'shopping' },
    ];
  }
  return [
    { id: 'preset-coffee', title: 'กาแฟ', amount: 65, category: 'food' },
    { id: 'preset-lunch', title: 'ข้าวกลางวัน', amount: 80, category: 'food' },
    { id: 'preset-commute', title: 'เดินทาง / BTS', amount: 45, category: 'transport' },
    { id: 'preset-grocery', title: 'ของใช้ / ซูเปอร์', amount: 250, category: 'shopping' },
  ];
}

export function createEmptyState(): FinanceState {
  return {
    monthlyIncome: 0,
    livingExpense: 0,
    safeDsrLimit: DSR_SAFE_LIMIT,
    cautionDsrLimit: DSR_CAUTION_LIMIT,
    language: 'th',
    incomes: [],
    creditCards: [],
    goals: [],
    items: [],
    expenses: [],
    assets: [],
    emergencyTargetMonths: 6,
    expensePresets: createDefaultExpensePresets('th'),
    headroomMode: 'live',
    isSampleData: false,
  };
}

export function normalizeFinanceState(raw: Partial<FinanceState> | null | undefined): FinanceState {
  const base = createEmptyState();
  if (!raw) return base;

  const monthlyIncome = typeof raw.monthlyIncome === 'number' ? raw.monthlyIncome : 0;
  const livingExpense = typeof raw.livingExpense === 'number' ? raw.livingExpense : 0;
  const safeDsrLimit =
    typeof raw.safeDsrLimit === 'number' && raw.safeDsrLimit >= 10 && raw.safeDsrLimit <= 80
      ? raw.safeDsrLimit
      : DSR_SAFE_LIMIT;
  const cautionDsrLimit =
    typeof raw.cautionDsrLimit === 'number' &&
    raw.cautionDsrLimit > safeDsrLimit &&
    raw.cautionDsrLimit <= 95
      ? raw.cautionDsrLimit
      : Math.max(safeDsrLimit + 10, DSR_CAUTION_LIMIT);
  const language = raw.language === 'en' ? 'en' : 'th';
  const emergencyTargetMonths =
    typeof raw.emergencyTargetMonths === 'number' &&
    raw.emergencyTargetMonths >= 1 &&
    raw.emergencyTargetMonths <= 24
      ? Math.round(raw.emergencyTargetMonths)
      : 6;

  let incomes = Array.isArray(raw.incomes) ? raw.incomes : [];
  if (incomes.length === 0 && monthlyIncome > 0) {
    incomes = [
      {
        id: 'base-salary',
        name: language === 'en' ? 'Monthly Salary' : 'เงินเดือนประจำ',
        amount: monthlyIncome,
        recurring: true,
        startMonth: getCurrentMonthKey(),
      },
    ];
  }

  return {
    monthlyIncome,
    livingExpense,
    safeDsrLimit,
    cautionDsrLimit,
    language,
    incomes,
    creditCards: Array.isArray(raw.creditCards) ? raw.creditCards : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    items: Array.isArray(raw.items) ? raw.items : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    assets: Array.isArray(raw.assets) ? raw.assets : [],
    emergencyTargetMonths,
    expensePresets: Array.isArray(raw.expensePresets)
      ? raw.expensePresets
      : createDefaultExpensePresets(language),
    headroomMode: raw.headroomMode === 'planned' ? 'planned' : 'live',
    isSampleData: false,
  };
}

export function loadLocalFinanceState(): FinanceState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    return normalizeFinanceState(parsed);
  } catch {
    return createEmptyState();
  }
}

export function saveLocalFinanceState(state: FinanceState): void {
  try {
    window.localStorage.setItem(
      LOCAL_STATE_KEY,
      JSON.stringify({
        ...state,
        isSampleData: false,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPrivacyMode(): boolean {
  try {
    return window.localStorage.getItem(PRIVACY_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function savePrivacyMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(PRIVACY_MODE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}
