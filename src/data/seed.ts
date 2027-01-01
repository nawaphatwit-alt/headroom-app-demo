import {
  AccountTransferRecord,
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
  DebtPaidCashRecord,
  ExpenseCategory,
  ExpensePreset,
  FinanceState,
  GoalItem,
  IncomeDepositRecord,
  IncomeItem,
  InstallmentEarlyPayoff,
  InstallmentLoanLine,
  InstallmentLoanType,
  InterestType,
  LoanExtraPrepayment,
  LoanPaymentRecord,
  ReceivableItem,
  ReceivableRepayment,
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
const VALID_LOAN_TYPES: InstallmentLoanType[] = ['personal', 'revolving', 'asset', 'goods'];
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
    const cleaned = value.replace(/[,\s฿]|THB|บาท/gi, '').trim();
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

function normalizeGregorianYear(year: number): number {
  // Automatically convert Thai Buddhist Era years (e.g. 2568 -> 2025) if present in older backups
  return year >= 2400 ? year - 543 : year;
}

function normalizeMonthKey(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})/);
    if (match) {
      const year = normalizeGregorianYear(Number(match[1]));
      const month = Number(match[2]);
      if (year >= 1970 && year <= 2200 && month >= 1 && month <= 12) {
        return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
      }
    }
  }
  return fallback;
}

function normalizeDateKey(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = normalizeGregorianYear(Number(match[1]));
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (year >= 1970 && year <= 2200 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }
  return fallback;
}

function normalizeOptionalDateKey(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const sentinel = '__INVALID__';
  const normalized = normalizeDateKey(value, sentinel);
  return normalized === sentinel ? undefined : normalized;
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
    loanLines: [],
    goals: [],
    items: [],
    expenses: [],
    assets: [],
    emergencyTargetMonths: 6,
    expensePresets: createDefaultExpensePresets('th'),
    categoryBudgets: {},
    defaultCashAssetId: undefined,
    cardPayments: [],
    loanPayments: [],
    accountTransfers: [],
    receivables: [],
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
  let monthlyIncome = toNonNegativeCurrency(
    src.monthlyIncome ?? src.income ?? src.salary,
    0
  );
  const livingExpense = toNonNegativeCurrency(
    src.livingExpense ?? src.livingBudget ?? src.essentialExpense,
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
      receiveDate: normalizeOptionalDateKey(entry.receiveDate),
      depositAssetId:
        typeof entry.depositAssetId === 'string' && entry.depositAssetId.trim()
          ? entry.depositAssetId.trim()
          : undefined,
      receivedMonths: (() => {
        if (!entry.receivedMonths || typeof entry.receivedMonths !== 'object' || Array.isArray(entry.receivedMonths)) {
          return undefined;
        }
        const cleaned: Record<string, IncomeDepositRecord> = {};
        for (const [mKey, rawRec] of Object.entries(entry.receivedMonths as Record<string, unknown>)) {
          const normKey = normalizeMonthKey(mKey, '__INVALID__');
          if (normKey === '__INVALID__' || !rawRec || typeof rawRec !== 'object') continue;
          const recObj = rawRec as Record<string, unknown>;
          const recAssetId = typeof recObj.assetId === 'string' ? recObj.assetId.trim() : '';
          const recAmount = toNonNegativeCurrency(recObj.amount, 0);
          if (!recAssetId || recAmount <= 0) continue;
          cleaned[normKey] = {
            assetId: recAssetId,
            amount: recAmount,
            receivedAt: normalizeDateKey(recObj.receivedAt, today),
          };
        }
        return Object.keys(cleaned).length > 0 ? cleaned : undefined;
      })(),
      note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
    }));

  if (incomes.length === 0 && monthlyIncome > 0) {
    incomes = [
      {
        id: 'base-salary',
        name: language === 'en' ? 'Monthly Salary' : 'เงินเดือนประจำ',
        amount: monthlyIncome,
        recurring: true,
        startMonth: '2000-01',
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
        creditLimit: toNonNegativeCurrency(
          entry.creditLimit ?? entry.limit ?? entry.credit_limit,
          0
        ),
        initialUsedBalance: initialUsed > 0 ? initialUsed : undefined,
        apr: aprVal && aprVal > 0 ? aprVal : undefined,
        statementDay: toSafeDay(entry.statementDay ?? entry.statement_day, 1),
        dueDay: toSafeDay(entry.dueDay ?? entry.due_day, 15),
        rolloverAfterStatement: entry.rolloverAfterStatement !== false,
        tone,
      };
    });
  const cardIdSet = new Set(creditCards.map((c) => c.id));

  // 3. Assets (supports legacy backups without monthlyYield / linkedIncomeId / updatedAt)
  const rawAssets = Array.isArray(src.assets)
    ? src.assets
    : Array.isArray(src.accounts)
    ? src.accounts
    : [];
  const assets: AssetItem[] = rawAssets
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const rawCat = typeof entry.category === 'string' ? entry.category.toLowerCase() : '';
      const category: AssetCategory = VALID_ASSET_CATEGORIES.includes(rawCat as AssetCategory)
        ? (rawCat as AssetCategory)
        : rawCat === 'gold' || rawCat === 'crypto'
        ? 'gold_crypto'
        : rawCat === 'bank' || rawCat === 'savings'
        ? 'deposit'
        : rawCat === 'stock' || rawCat === 'fund' || rawCat === 'stocks'
        ? 'investment'
        : rawCat === 'real_estate' || rawCat === 'house' || rawCat === 'car'
        ? 'property'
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
        amount: toSignedCurrency(entry.amount ?? entry.balance, 0),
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
  const regularCashAssetIdSet = new Set(
    assets
      .filter((a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit'))
      .map((a) => a.id)
  );
  // Sanitize income deposit account references so hidden Emergency Vault accounts can never be linked
  incomes = incomes.map((inc) => {
    const safeDepositAssetId =
      inc.depositAssetId && regularCashAssetIdSet.has(inc.depositAssetId)
        ? inc.depositAssetId
        : undefined;
    let safeReceivedMonths = inc.receivedMonths;
    if (safeReceivedMonths) {
      const nextRecs: Record<string, IncomeDepositRecord> = {};
      for (const [mKey, rec] of Object.entries(safeReceivedMonths)) {
        if (regularCashAssetIdSet.has(rec.assetId)) {
          nextRecs[mKey] = rec;
        }
      }
      safeReceivedMonths = Object.keys(nextRecs).length > 0 ? nextRecs : undefined;
    }
    return {
      ...inc,
      depositAssetId: safeDepositAssetId,
      receivedMonths: safeReceivedMonths,
    };
  });

  // 4. Debt items (supports legacy backups missing paidMonths/interestType/startMonth)
  const rawItems = Array.isArray(src.items)
    ? src.items
    : Array.isArray(src.debts)
    ? src.debts
    : Array.isArray(src.bills)
    ? src.bills
    : [];
  const items: DebtItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const category: DebtCategory = VALID_DEBT_CATEGORIES.includes(entry.category as DebtCategory)
        ? (entry.category as DebtCategory)
        : 'fixed';
      const startDate = normalizeOptionalDateKey(entry.startDate);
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
        ? Array.from(
            new Set(
              entry.paidMonths
                .map((m) => normalizeMonthKey(m, '__INVALID__'))
                .filter((m) => m !== '__INVALID__')
            )
          )
        : [];

      const rawCardId = typeof entry.cardId === 'string' ? entry.cardId : undefined;
      const cardId = rawCardId && cardIdSet.has(rawCardId) ? rawCardId : undefined;
      const rawLoanLineId =
        typeof entry.loanLineId === 'string' && entry.loanLineId.trim()
          ? entry.loanLineId.trim()
          : undefined;
      const loanDate = normalizeOptionalDateKey(entry.loanDate);

      const extraPrepayments: LoanExtraPrepayment[] | undefined = Array.isArray(
        entry.extraPrepayments
      )
        ? (() => {
            const list = entry.extraPrepayments
              .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
              .map((p, pIdx) => {
                const pDate = normalizeDateKey(p.date, today);
                const pAssetId =
                  typeof p.assetId === 'string' && assetIdSet.has(p.assetId)
                    ? p.assetId
                    : undefined;
                return {
                  id:
                    typeof p.id === 'string' && p.id.trim()
                      ? p.id
                      : makeFallbackId(`prepay-${idx}`, pIdx),
                  date: pDate,
                  monthKey: normalizeMonthKey(p.monthKey, pDate.slice(0, 7)),
                  amount: toNonNegativeCurrency(p.amount, 0),
                  assetId: pAssetId,
                  note:
                    typeof p.note === 'string' && p.note.trim() ? p.note.trim() : undefined,
                };
              })
              .filter((p) => p.amount > 0);
            return list.length > 0 ? list : undefined;
          })()
        : undefined;

      const earlyPayoff: InstallmentEarlyPayoff | undefined =
        entry.earlyPayoff && typeof entry.earlyPayoff === 'object'
          ? (() => {
              const ep = entry.earlyPayoff as Record<string, unknown>;
              const epDate = normalizeDateKey(ep.date, today);
              const principalClosed = toNonNegativeCurrency(ep.principalClosed, 0);
              const nextMonthInterest = toNonNegativeCurrency(ep.nextMonthInterest, 0);
              const totalAmount = toNonNegativeCurrency(
                ep.totalAmount,
                roundCurrency(principalClosed + nextMonthInterest)
              );
              if (totalAmount <= 0 && principalClosed <= 0) return undefined;
              const epAssetId =
                typeof ep.assetId === 'string' && assetIdSet.has(ep.assetId)
                  ? ep.assetId
                  : undefined;
              return {
                date: epDate,
                monthKey: normalizeMonthKey(ep.monthKey, epDate.slice(0, 7)),
                principalClosed,
                nextMonthInterest,
                totalAmount,
                interestSaved: toNonNegativeCurrency(ep.interestSaved, 0),
                settledImmediately: ep.settledImmediately !== false,
                assetId: epAssetId,
                note:
                  typeof ep.note === 'string' && ep.note.trim() ? ep.note.trim() : undefined,
              };
            })()
          : undefined;

      const paidCashRecords: Record<string, DebtPaidCashRecord> | undefined =
        entry.paidCashRecords &&
        typeof entry.paidCashRecords === 'object' &&
        !Array.isArray(entry.paidCashRecords)
          ? (() => {
              const out: Record<string, DebtPaidCashRecord> = {};
              for (const [mKey, rawRec] of Object.entries(
                entry.paidCashRecords as Record<string, unknown>
              )) {
                const normMo = normalizeMonthKey(mKey, '__INVALID__');
                if (normMo === '__INVALID__' || !rawRec || typeof rawRec !== 'object') continue;
                const rec = rawRec as Record<string, unknown>;
                const recAssetId =
                  typeof rec.assetId === 'string' && assetIdSet.has(rec.assetId)
                    ? rec.assetId
                    : undefined;
                const recAmount = toNonNegativeCurrency(rec.amount, 0);
                if (!recAssetId || recAmount <= 0) continue;
                out[normMo] = {
                  assetId: recAssetId,
                  amount: recAmount,
                  paidAt: normalizeDateKey(rec.paidAt, today),
                };
              }
              return Object.keys(out).length > 0 ? out : undefined;
            })()
          : undefined;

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
        loanDate,
        dueDay: dueDayVal,
        totalInstallments: category === 'installment' ? totalInstRaw ?? 1 : totalInstRaw,
        initialPaidInstallments:
          category === 'installment' ? initPaidRaw ?? 0 : initPaidRaw,
        interestType,
        interestRate,
        principal: principalVal && principalVal > 0 ? principalVal : undefined,
        cardId,
        loanLineId: !cardId ? rawLoanLineId : undefined,
        customMonthlyPayment: entry.customMonthlyPayment === true ? true : undefined,
        extraPrepayments,
        earlyPayoff,
        imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : undefined,
        paidMonths,
        paidCashRecords,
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
            : typeof entry.description === 'string' && entry.description.trim()
            ? entry.description.trim()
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
      targetDate: normalizeOptionalDateKey(entry.targetDate),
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
  const rawCardPayments = Array.isArray(src.cardPayments)
    ? src.cardPayments
    : Array.isArray(src.payments)
    ? src.payments
    : [];
  const cardPayments: CardPaymentRecord[] = rawCardPayments
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const rawCardId = typeof entry.cardId === 'string' ? entry.cardId : '';
      const rawAssetId = typeof entry.assetId === 'string' ? entry.assetId : undefined;
      const pDate = normalizeDateKey(entry.date, today);
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('cpay', idx),
        cardId: rawCardId,
        amount: toNonNegativeCurrency(entry.amount, 0),
        date: pDate,
        monthKey: normalizeMonthKey(entry.monthKey, pDate.slice(0, 7)),
        assetId: rawAssetId && assetIdSet.has(rawAssetId) ? rawAssetId : undefined,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    })
    .filter((p) => p.cardId.length > 0 && p.amount > 0);

  // 10. Account Transfers (optional, absent in older JSON backups)
  const assetNameMap = new Map<string, string>(assets.map((a) => [a.id, a.name]));
  const rawTransfers = Array.isArray(src.accountTransfers)
    ? src.accountTransfers
    : Array.isArray(src.transfers)
    ? src.transfers
    : [];
  const accountTransfers: AccountTransferRecord[] = rawTransfers
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const fromAssetId = typeof entry.fromAssetId === 'string' ? entry.fromAssetId : '';
      const toAssetId = typeof entry.toAssetId === 'string' ? entry.toAssetId : '';
      const feeVal = toNonNegativeCurrency(entry.fee, 0);
      const fallbackFrom =
        assetNameMap.get(fromAssetId) ?? (language === 'en' ? 'Source Account' : 'บัญชีต้นทาง');
      const fallbackTo =
        assetNameMap.get(toAssetId) ?? (language === 'en' ? 'Destination Account' : 'บัญชีปลายทาง');
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('xfer', idx),
        fromAssetId,
        toAssetId,
        fromAssetName:
          typeof entry.fromAssetName === 'string' && entry.fromAssetName.trim()
            ? entry.fromAssetName.trim()
            : fallbackFrom,
        toAssetName:
          typeof entry.toAssetName === 'string' && entry.toAssetName.trim()
            ? entry.toAssetName.trim()
            : fallbackTo,
        amount: toNonNegativeCurrency(entry.amount, 0),
        fee: feeVal > 0 ? feeVal : undefined,
        date: normalizeDateKey(entry.date, today),
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    })
    .filter((t) => t.fromAssetId.length > 0 && t.toAssetId.length > 0 && t.fromAssetId !== t.toAssetId && t.amount > 0);

  const regularAssetIdSet = new Set(
    assets.filter((a) => !a.isEmergencyFund).map((a) => a.id)
  );

  const rawReceivables = Array.isArray(src.receivables)
    ? src.receivables
    : Array.isArray(src.lentMoney)
    ? src.lentMoney
    : Array.isArray(src.loans)
    ? src.loans
    : [];
  const receivables: ReceivableItem[] = rawReceivables
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const principal = toNonNegativeCurrency(
        entry.principal ?? entry.principalAmount ?? entry.amount,
        0
      );
      const sourceType =
        entry.sourceType === 'cash' || entry.sourceType === 'card'
          ? entry.sourceType
          : 'unlinked';
      const sourceAssetId =
        sourceType === 'cash' &&
        typeof entry.sourceAssetId === 'string' &&
        regularAssetIdSet.has(entry.sourceAssetId)
          ? entry.sourceAssetId
          : undefined;
      const sourceCardId =
        sourceType === 'card' &&
        typeof entry.sourceCardId === 'string' &&
        cardIdSet.has(entry.sourceCardId)
          ? entry.sourceCardId
          : undefined;
      const effectiveSourceType: 'cash' | 'card' | 'unlinked' =
        sourceType === 'cash' && !sourceAssetId
          ? 'unlinked'
          : sourceType === 'card' && !sourceCardId
          ? 'unlinked'
          : sourceType;

      const repaymentMode: 'installment' | 'flexible' =
        entry.repaymentMode === 'installment' ? 'installment' : 'flexible';
      const totalInstallmentsRaw = Math.round(toFiniteNumber(entry.totalInstallments, 0));
      const totalInstallments =
        repaymentMode === 'installment'
          ? Math.max(2, Math.min(120, totalInstallmentsRaw || 3))
          : undefined;
      const dueDayRaw = Math.round(toFiniteNumber(entry.dueDay, 0));
      const dueDay = dueDayRaw >= 1 && dueDayRaw <= 31 ? dueDayRaw : undefined;

      const rawRepayments = Array.isArray(entry.repayments) ? entry.repayments : [];
      const repayments: ReceivableRepayment[] = rawRepayments
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r, rIdx) => {
          const receivedToAssetId =
            typeof r.receivedToAssetId === 'string' && regularAssetIdSet.has(r.receivedToAssetId)
              ? r.receivedToAssetId
              : undefined;
          const instNum = Math.round(toFiniteNumber(r.installmentNumber, 0));
          return {
            id:
              typeof r.id === 'string' && r.id.trim()
                ? r.id
                : makeFallbackId(`repay-${idx}`, rIdx),
            amount: toNonNegativeCurrency(r.amount, 0),
            date: normalizeDateKey(r.date, today),
            receivedToAssetId,
            installmentNumber: instNum >= 1 ? instNum : undefined,
            note: typeof r.note === 'string' && r.note.trim() ? r.note.trim() : undefined,
          };
        })
        .filter((r) => r.amount > 0);

      const borrowerName =
        typeof entry.borrowerName === 'string' && entry.borrowerName.trim()
          ? entry.borrowerName.trim()
          : language === 'en'
          ? 'Borrower'
          : 'ผู้ยืม';
      const title =
        typeof entry.title === 'string' && entry.title.trim()
          ? entry.title.trim()
          : borrowerName;

      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('recv', idx),
        borrowerName,
        title,
        principal,
        lendDate: normalizeDateKey(entry.lendDate ?? entry.lentDate ?? entry.date, today),
        dueDate:
          typeof entry.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.dueDate)
            ? entry.dueDate
            : undefined,
        repaymentMode,
        totalInstallments,
        dueDay,
        sourceType: effectiveSourceType,
        sourceAssetId,
        sourceCardId,
        repayments,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
        imageUrl:
          typeof entry.imageUrl === 'string' && entry.imageUrl.startsWith('data:image/')
            ? entry.imageUrl
            : undefined,
      };
    })
    .filter((r) => r.principal > 0);

  // 11. Installment Loan Credit Lines & Loan Payments (optional, absent in older backups)
  const rawLoanLines = Array.isArray(src.loanLines) ? src.loanLines : [];
  const loanLines: InstallmentLoanLine[] = rawLoanLines
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const tone = VALID_CARD_TONES.includes(entry.tone as CardTone)
        ? (entry.tone as CardTone)
        : 'slate';
      const defaultInterestType = VALID_INTEREST_TYPES.includes(
        entry.defaultInterestType as InterestType
      )
        ? (entry.defaultInterestType as InterestType)
        : 'effective';
      const initUsed = toNonNegativeCurrency(entry.initialUsedBalance, 0);
      const loanType = VALID_LOAN_TYPES.includes(entry.loanType as InstallmentLoanType)
        ? (entry.loanType as InstallmentLoanType)
        : 'personal';
      const last4Raw =
        typeof entry.last4 === 'string'
          ? entry.last4.replace(/\D/g, '').slice(-4)
          : undefined;
      const statementDay =
        entry.statementDay !== undefined && entry.statementDay !== null && entry.statementDay !== ''
          ? toSafeDay(entry.statementDay, 15)
          : undefined;
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('loanline', idx),
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : language === 'en'
            ? 'Installment Loan Line'
            : 'วงเงินสินเชื่อผ่อน',
        lender:
          typeof entry.lender === 'string' && entry.lender.trim()
            ? entry.lender.trim()
            : undefined,
        loanType,
        last4: last4Raw && last4Raw.length > 0 ? last4Raw : undefined,
        creditLimit: toNonNegativeCurrency(entry.creditLimit, 0),
        initialUsedBalance: initUsed > 0 ? initUsed : undefined,
        defaultInterestType,
        defaultInterestRate:
          defaultInterestType === 'zero'
            ? 0
            : Math.max(0, toFiniteNumber(entry.defaultInterestRate, 0)),
        statementDay,
        dueDay: toSafeDay(entry.dueDay, 25),
        rolloverAfterStatement: entry.rolloverAfterStatement === true,
        tone,
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    });

  const loanLineIdSet = new Set(loanLines.map((l) => l.id));
  const cleanedItems: DebtItem[] = items.map((item) =>
    item.loanLineId && !loanLineIdSet.has(item.loanLineId)
      ? { ...item, loanLineId: undefined }
      : item
  );

  const rawLoanPayments = Array.isArray(src.loanPayments) ? src.loanPayments : [];
  const loanPayments: LoanPaymentRecord[] = rawLoanPayments
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const pDate = normalizeDateKey(entry.date, today);
      const rawAssetId = typeof entry.assetId === 'string' ? entry.assetId : undefined;
      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : makeFallbackId('lpay', idx),
        loanLineId: typeof entry.loanLineId === 'string' ? entry.loanLineId : '',
        debtItemIds: Array.isArray(entry.debtItemIds)
          ? entry.debtItemIds.filter((x): x is string => typeof x === 'string')
          : [],
        monthKey: normalizeMonthKey(entry.monthKey, pDate.slice(0, 7)),
        amount: toNonNegativeCurrency(entry.amount, 0),
        date: pDate,
        assetId: rawAssetId && regularAssetIdSet.has(rawAssetId) ? rawAssetId : undefined,
        kind: (entry.kind === 'prepayment' ? 'prepayment' : 'installment') as LoanPaymentRecord['kind'],
        note: typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim() : undefined,
      };
    })
    .filter((p) => p.loanLineId.length > 0 && p.amount > 0);

  const defaultCashAssetId =
    typeof src.defaultCashAssetId === 'string' && regularAssetIdSet.has(src.defaultCashAssetId)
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
    loanLines,
    goals,
    items: cleanedItems,
    expenses,
    assets,
    emergencyTargetMonths,
    expensePresets,
    categoryBudgets,
    defaultCashAssetId,
    cardPayments,
    loanPayments,
    accountTransfers,
    receivables,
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
