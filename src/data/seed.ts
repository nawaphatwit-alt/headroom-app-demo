import {
  AppLanguage,
  AssetCategory,
  AssetItem,
  CardNetwork,
  CardPaymentRecord,
  CardTone,
  CreditCardItem,
  CreditCardType,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  ExpensePreset,
  FinanceState,
  GoalItem,
  IncomeItem,
  InterestType,
} from '../types/debt';
import {
  DSR_CAUTION_LIMIT,
  DSR_SAFE_LIMIT,
  getCurrentMonthKey,
  getTodayDateKey,
  roundCurrency,
} from '../utils/debtMath';

const LOCAL_STATE_KEY = 'headroom_local_finance_v1';
const PRIVACY_MODE_KEY = 'headroom_privacy_mode_v1';

const VALID_DEBT_CATEGORIES: DebtCategory[] = ['fixed', 'installment', 'oneoff'];
const VALID_INTEREST_TYPES: InterestType[] = ['zero', 'flat', 'effective'];
const VALID_CARD_TYPES: CreditCardType[] = ['credit', 'cash', 'paylater', 'loan'];
const VALID_CARD_NETWORKS: CardNetwork[] = ['visa', 'mastercard', 'jcb', 'unionpay', 'other'];
const VALID_CARD_TONES: CardTone[] = ['charcoal', 'ivory', 'forest', 'slate'];
const VALID_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'food',
  'transport',
  'shopping',
  'health',
  'entertainment',
  'other',
];
const VALID_ASSET_CATEGORIES: AssetCategory[] = [
  'cash',
  'deposit',
  'investment',
  'gold_crypto',
  'property',
];

function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[,\s฿]/g, '').trim();
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toNonNegativeCurrency(value: unknown, fallback = 0): number {
  return roundCurrency(Math.max(0, toFiniteNumber(value, fallback)));
}

function toSignedCurrency(value: unknown, fallback = 0): number {
  return roundCurrency(toFiniteNumber(value, fallback));
}

function toSafeDay(value: unknown, fallback: number): number {
  const n = Math.round(toFiniteNumber(value, fallback));
  if (n < 1) return 1;
  if (n > 31) return 31;
  return n;
}

function normalizeMonthKey(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 7);
    }
  }
  return fallback;
}

function normalizeDateKey(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
  }
  return fallback;
}

function makeFallbackId(prefix: string, index: number): string {
  return `${prefix}-legacy-${index + 1}`;
}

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
    categoryBudgets: {},
    defaultCashAssetId: undefined,
    cardPayments: [],
    headroomMode: 'live',
    isSampleData: false,
  };
}

export function normalizeFinanceState(
  raw: Partial<FinanceState> | Record<string, unknown> | null | undefined
): FinanceState {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') return base;

  const src = raw as Record<string, unknown>;
  const currentMonth = getCurrentMonthKey();
  const today = getTodayDateKey();

  const language: AppLanguage = src.language === 'en' ? 'en' : 'th';
  let monthlyIncome = toNonNegativeCurrency(src.monthlyIncome ?? src.income, 0);
  const livingExpense = toNonNegativeCurrency(
    src.livingExpense ?? src.livingBudget,
    0
  );

  const safeRaw = toFiniteNumber(src.safeDsrLimit, DSR_SAFE_LIMIT);
  const safeDsrLimit =
    safeRaw >= 10 && safeRaw <= 80 ? Math.round(safeRaw) : DSR_SAFE_LIMIT;

  const cautionRaw = toFiniteNumber(src.cautionDsrLimit, DSR_CAUTION_LIMIT);
  const cautionDsrLimit =
    cautionRaw > safeDsrLimit && cautionRaw <= 95
      ? Math.round(cautionRaw)
      : Math.max(safeDsrLimit + 10, DSR_CAUTION_LIMIT);

  const emergencyRaw = toFiniteNumber(src.emergencyTargetMonths, 6);
  const emergencyTargetMonths =
    emergencyRaw >= 1 && emergencyRaw <= 24 ? Math.round(emergencyRaw) : 6;

  // 1. Incomes
  const rawIncomes = Array.isArray(src.incomes) ? src.incomes : [];
  let incomes: IncomeItem[] = rawIncomes
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => ({
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id : makeFallbackId('inc', idx),
      name:
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name.trim()
          : language === 'en'
          ? 'Income'
          : 'รายได้',
      amount: toNonNegativeCurrency(entry.amount, 0),
      recurring: entry.recurring !== false,
      startMonth: normalizeMonthKey(entry.startMonth, currentMonth),
      receiveDate:
        typeof entry.receiveDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.receiveDate)
          ? entry.receiveDate.slice(0, 10)
          : undefined,
      note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
    }));

  if (incomes.length === 0 && monthlyIncome > 0) {
    incomes = [
      {
        id: 'base-salary',
        name: language === 'en' ? 'Monthly Salary' : 'เงินเดือนประจำ',
        amount: monthlyIncome,
        recurring: true,
        startMonth: currentMonth,
      },
    ];
  } else if (monthlyIncome === 0 && incomes.length > 0) {
    const firstRecurring = incomes.find((i) => i.recurring && i.amount > 0);
    if (firstRecurring) {
      monthlyIncome = firstRecurring.amount;
    }
  }

  // 2. Credit cards (supports legacy v1 cards missing cardType/tone/initialUsedBalance/statementDay)
  const rawCards = Array.isArray(src.creditCards)
    ? src.creditCards
    : Array.isArray(src.cards)
    ? src.cards
    : [];
  const creditCards: CreditCardItem[] = rawCards
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const cardType = VALID_CARD_TYPES.includes(entry.cardType as CreditCardType)
        ? (entry.cardType as CreditCardType)
        : 'credit';
      const network = VALID_CARD_NETWORKS.includes(entry.network as CardNetwork)
        ? (entry.network as CardNetwork)
        : undefined;
      const tone: CardTone = VALID_CARD_TONES.includes(entry.tone as CardTone)
        ? (entry.tone as CardTone)
        : 'charcoal';
      const initialUsed = toNonNegativeCurrency(
        entry.initialUsedBalance ?? entry.initialBalance ?? entry.usedBalance,
        0
      );
      const aprVal =
        entry.apr !== undefined && entry.apr !== null && entry.apr !== ''
          ? Math.max(0, toFiniteNumber(entry.apr, 0))
          : undefined;
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('card', idx),
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : language === 'en'
            ? 'Credit Card'
            : 'บัตรเครดิต',
        bank: typeof entry.bank === 'string' && entry.bank.trim() ? entry.bank.trim() : undefined,
        cardType,
        network,
        last4:
          typeof entry.last4 === 'string' && entry.last4.trim()
            ? entry.last4.trim().slice(0, 4)
            : undefined,
        creditLimit: toNonNegativeCurrency(entry.creditLimit ?? entry.limit, 0),
        initialUsedBalance: initialUsed > 0 ? initialUsed : undefined,
        apr: aprVal && aprVal > 0 ? aprVal : undefined,
        statementDay: toSafeDay(entry.statementDay, 1),
        dueDay: toSafeDay(entry.dueDay, 15),
        tone,
      };
    });
  const cardIdSet = new Set(creditCards.map((c) => c.id));

  // 3. Assets (supports legacy backups without monthlyYield / linkedIncomeId / updatedAt)
  const rawAssets = Array.isArray(src.assets) ? src.assets : [];
  const assets: AssetItem[] = rawAssets
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const rawCat = typeof entry.category === 'string' ? entry.category : '';
      const category: AssetCategory = VALID_ASSET_CATEGORIES.includes(rawCat as AssetCategory)
        ? (rawCat as AssetCategory)
        : rawCat === 'gold' || rawCat === 'crypto'
        ? 'gold_crypto'
        : 'cash';
      const yieldVal = toNonNegativeCurrency(entry.monthlyYield, 0);
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('asset', idx),
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : language === 'en'
            ? 'Account'
            : 'บัญชีสินทรัพย์',
        category,
        amount: toSignedCurrency(entry.amount, 0),
        monthlyYield: yieldVal > 0 ? yieldVal : undefined,
        linkedIncomeId:
          typeof entry.linkedIncomeId === 'string' && entry.linkedIncomeId.trim()
            ? entry.linkedIncomeId
            : undefined,
        isEmergencyFund: Boolean(entry.isEmergencyFund),
        institution:
          typeof entry.institution === 'string' && entry.institution.trim()
            ? entry.institution.trim()
            : undefined,
        updatedAt: normalizeDateKey(entry.updatedAt, today),
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    });
  const assetIdSet = new Set(assets.map((a) => a.id));

  // 4. Debt items (supports legacy backups missing paidMonths/interestType/startMonth)
  const rawItems = Array.isArray(src.items)
    ? src.items
    : Array.isArray(src.debts)
    ? src.debts
    : [];
  const items: DebtItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const category: DebtCategory = VALID_DEBT_CATEGORIES.includes(entry.category as DebtCategory)
        ? (entry.category as DebtCategory)
        : 'fixed';
      const startDate =
        typeof entry.startDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.startDate)
          ? entry.startDate.slice(0, 10)
          : undefined;
      const startMonth = normalizeMonthKey(
        entry.startMonth,
        startDate ? startDate.slice(0, 7) : currentMonth
      );
      const dueDayVal =
        entry.dueDay !== undefined && entry.dueDay !== null && entry.dueDay !== ''
          ? toSafeDay(entry.dueDay, 1)
          : startDate
          ? toSafeDay(Number(startDate.slice(8, 10)), 1)
          : undefined;

      const totalInstRaw =
        entry.totalInstallments !== undefined && entry.totalInstallments !== null
          ? Math.max(1, Math.round(toFiniteNumber(entry.totalInstallments, 1)))
          : undefined;

      const initPaidRaw =
        entry.initialPaidInstallments !== undefined && entry.initialPaidInstallments !== null
          ? Math.max(0, Math.round(toFiniteNumber(entry.initialPaidInstallments, 0)))
          : entry.paidInstallments !== undefined && entry.paidInstallments !== null
          ? Math.max(0, Math.round(toFiniteNumber(entry.paidInstallments, 0)))
          : undefined;

      const interestType = VALID_INTEREST_TYPES.includes(entry.interestType as InterestType)
        ? (entry.interestType as InterestType)
        : undefined;
      const interestRate =
        entry.interestRate !== undefined && entry.interestRate !== null
          ? Math.max(0, toFiniteNumber(entry.interestRate, 0))
          : undefined;
      const principalVal =
        entry.principal !== undefined && entry.principal !== null
          ? toNonNegativeCurrency(entry.principal, 0)
          : undefined;

      const paidMonths = Array.isArray(entry.paidMonths)
        ? entry.paidMonths
            .filter((m): m is string => typeof m === 'string' && /^\d{4}-\d{2}/.test(m))
            .map((m) => m.slice(0, 7))
        : [];

      const rawCardId = typeof entry.cardId === 'string' ? entry.cardId : undefined;
      const cardId = rawCardId && cardIdSet.has(rawCardId) ? rawCardId : undefined;

      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('debt', idx),
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : typeof entry.title === 'string' && entry.title.trim()
            ? entry.title.trim()
            : language === 'en'
            ? 'Debt Item'
            : 'รายการหนี้',
        category,
        amount: toNonNegativeCurrency(entry.amount, 0),
        startMonth,
        startDate,
        dueDay: dueDayVal,
        totalInstallments: category === 'installment' ? totalInstRaw ?? 1 : totalInstRaw,
        initialPaidInstallments:
          category === 'installment' ? initPaidRaw ?? 0 : initPaidRaw,
        interestType,
        interestRate,
        principal: principalVal && principalVal > 0 ? principalVal : undefined,
        cardId,
        imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : undefined,
        paidMonths,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    });

  // 5. Daily expenses (supports legacy backups without assetId / with title or name)
  const rawExpenses = Array.isArray(src.expenses)
    ? src.expenses
    : Array.isArray(src.dailyExpenses)
    ? src.dailyExpenses
    : [];
  const expenses: DailyExpenseItem[] = rawExpenses
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const category = VALID_EXPENSE_CATEGORIES.includes(entry.category as ExpenseCategory)
        ? (entry.category as ExpenseCategory)
        : 'other';
      const rawCardId = typeof entry.cardId === 'string' ? entry.cardId : undefined;
      const rawAssetId = typeof entry.assetId === 'string' ? entry.assetId : undefined;
      const cardId = rawCardId && cardIdSet.has(rawCardId) ? rawCardId : undefined;
      const assetId = !cardId && rawAssetId && assetIdSet.has(rawAssetId) ? rawAssetId : undefined;
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('exp', idx),
        title:
          typeof entry.title === 'string' && entry.title.trim()
            ? entry.title.trim()
            : typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : language === 'en'
            ? 'Expense'
            : 'รายจ่าย',
        amount: toNonNegativeCurrency(entry.amount, 0),
        category,
        date: normalizeDateKey(entry.date, today),
        cardId,
        assetId,
        imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : undefined,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    });

  // 6. Goals
  const rawGoals = Array.isArray(src.goals)
    ? src.goals
    : Array.isArray(src.savingsGoals)
    ? src.savingsGoals
    : [];
  const goals: GoalItem[] = rawGoals
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => ({
      id:
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id
          : makeFallbackId('goal', idx),
      name:
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name.trim()
          : typeof entry.title === 'string' && entry.title.trim()
          ? entry.title.trim()
          : language === 'en'
          ? 'Goal'
          : 'เป้าหมาย',
      targetAmount: toNonNegativeCurrency(entry.targetAmount ?? entry.target, 0),
      savedAmount: toNonNegativeCurrency(entry.savedAmount ?? entry.saved, 0),
      targetDate:
        typeof entry.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.targetDate)
          ? entry.targetDate.slice(0, 10)
          : undefined,
      imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : undefined,
      note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
    }));

  // 7. Expense Presets
  const rawPresets = Array.isArray(src.expensePresets) ? src.expensePresets : null;
  const expensePresets: ExpensePreset[] = rawPresets
    ? rawPresets
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((entry, idx) => ({
          id:
            typeof entry.id === 'string' && entry.id.trim()
              ? entry.id
              : makeFallbackId('preset', idx),
          title:
            typeof entry.title === 'string' && entry.title.trim()
              ? entry.title.trim()
              : language === 'en'
              ? 'Quick Expense'
              : 'รายจ่ายด่วน',
          amount: toNonNegativeCurrency(entry.amount, 0),
          category: VALID_EXPENSE_CATEGORIES.includes(entry.category as ExpenseCategory)
            ? (entry.category as ExpenseCategory)
            : 'other',
        }))
        .filter((p) => p.amount > 0)
    : createDefaultExpensePresets(language);

  // 8. Category Budgets (optional in v2, absent in legacy v1 JSON)
  const categoryBudgets: Partial<Record<ExpenseCategory, number>> = {};
  if (src.categoryBudgets && typeof src.categoryBudgets === 'object') {
    const rawBudgets = src.categoryBudgets as Record<string, unknown>;
    for (const cat of VALID_EXPENSE_CATEGORIES) {
      const val = toNonNegativeCurrency(rawBudgets[cat], 0);
      if (val > 0) {
        categoryBudgets[cat] = val;
      }
    }
  }

  // 9. Card Payments (optional in v2, absent in legacy v1 JSON)
  const rawCardPayments = Array.isArray(src.cardPayments) ? src.cardPayments : [];
  const cardPayments: CardPaymentRecord[] = rawCardPayments
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const rawCardId = typeof entry.cardId === 'string' ? entry.cardId : '';
      const rawAssetId = typeof entry.assetId === 'string' ? entry.assetId : undefined;
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('cpay', idx),
        cardId: rawCardId,
        amount: toNonNegativeCurrency(entry.amount, 0),
        date: normalizeDateKey(entry.date, today),
        assetId: rawAssetId && assetIdSet.has(rawAssetId) ? rawAssetId : undefined,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    })
    .filter((p) => p.cardId.length > 0 && p.amount > 0);

  const defaultCashAssetId =
    typeof src.defaultCashAssetId === 'string' && assetIdSet.has(src.defaultCashAssetId)
      ? src.defaultCashAssetId
      : undefined;

  return {
    monthlyIncome,
    livingExpense,
    safeDsrLimit,
    cautionDsrLimit,
    language,
    incomes,
    creditCards,
    goals,
    items,
    expenses,
    assets,
    emergencyTargetMonths,
    expensePresets,
    categoryBudgets,
    defaultCashAssetId,
    cardPayments,
    headroomMode: src.headroomMode === 'planned' ? 'planned' : 'live',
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
