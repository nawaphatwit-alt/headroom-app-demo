import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Banknote,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  HandCoins,
  HardDrive,
  Landmark,
  Layers,
  OctagonAlert,
  Pencil,
  Plus,
  Receipt,
  ReceiptText,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import {
  ActiveDebtEntry,
  AppLanguage,
  AssetItem,
  CardPaymentRecord,
  CreditCardItem,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  GoalItem,
  HeadroomMode,
  IncomeItem,
  InstallmentLoanLine,
  LoanPaymentRecord,
  MonthSummary,
  ReceivableItem,
  UpcomingBillAlert,
  VerdictLevel,
} from '../types/debt';
import { FintechAnalyticsChart } from './FintechAnalyticsChart';
import { AnimatedNumber, MiniSparkline, SpotlightPanel } from './FintechPrimitives';
import { ModalPortal } from './ModalPortal';
import { ProgressDashboardSection } from './ProgressDashboardSection';
import {
  addMonths,
  buildMonthSummary,
  buildMonthlyExpenseAnalytics,
  buildUpcomingBillAlerts,
  formatCurrencyInputValue,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getCategoryLabel,
  getExpenseCategoryLabel,
  getVerdictCopy,
  isIncomeActiveInMonth,
  parseCurrencyInput,
  parseMonthKey,
  ReceivablesSummary,
  roundCurrency,
  sanitizeDecimalInput,
  WealthAnalytics,
} from '../utils/debtMath';
import { t } from '../utils/i18n';

export type AppTab =
  | 'overview'
  | 'debts'
  | 'receivables'
  | 'wealth'
  | 'simulator'
  | 'goals'
  | 'timeline'
  | 'settings'
  | 'backup';

interface OverviewTabProps {
  lang: AppLanguage;
  summary: MonthSummary;
  items: DebtItem[];
  incomes: IncomeItem[];
  creditCards: CreditCardItem[];
  cardPayments?: CardPaymentRecord[];
  loanLines?: InstallmentLoanLine[];
  loanPayments?: LoanPaymentRecord[];
  receivables?: ReceivableItem[];
  assets: AssetItem[];
  defaultCashAssetId?: string;
  wealth: WealthAnalytics;
  receivablesSummary: ReceivablesSummary;
  categoryBudgets?: Partial<Record<ExpenseCategory, number>>;
  goals: GoalItem[];
  expenses: DailyExpenseItem[];
  monthlyIncome: number;
  livingExpense: number;
  safeDsrLimit: number;
  cautionDsrLimit: number;
  headroomMode: HeadroomMode;
  onChangeIncome: (value: number) => void;
  onChangeLivingExpense: (value: number) => void;
  onChangeSafeLimit: (value: number) => void;
  onChangeCautionLimit: (value: number) => void;
  onOpenIncomeManager: () => void;
  onOpenCardManager: () => void;
  onOpenLoanManager?: () => void;
  onOpenExpenseManager: () => void;
  onOpenQuickExpense: () => void;
  onOpenBillCalendar: () => void;
  onTogglePaid: (itemId: string) => void;
  onToggleIncomeDeposit: (incomeId: string, monthKey: string, overrideAssetId?: string) => void;
  onEditItem: (item: DebtItem) => void;
  onOpenAdd: (defaultCategory?: DebtCategory) => void;
  onQuickAddSavings: (goalId: string, amount: number) => void;
  onSelectMonth: (monthKey: string) => void;
  onNavigateTab: (tab: AppTab, categoryFilter?: 'all' | DebtCategory) => void;
  onQuickPayAlert?: (alert: UpcomingBillAlert) => void;
}

const VERDICT_META: Record<
  VerdictLevel,
  { colorClass: string; strokeColor: string; Icon: typeof CheckCircle2 }
> = {
  safe: {
    colorClass: 'text-emerald-600 dark:text-emerald-400',
    strokeColor: 'var(--chart-accent)',
    Icon: CheckCircle2,
  },
  caution: {
    colorClass: 'text-amber-700 dark:text-amber-300',
    strokeColor: '#FBBF24',
    Icon: AlertTriangle,
  },
  tight: {
    colorClass: 'text-rose-600 dark:text-rose-400',
    strokeColor: '#FB7185',
    Icon: OctagonAlert,
  },
  unconfigured: {
    colorClass: 'text-slate-500 dark:text-white/55',
    strokeColor: 'var(--chart-accent)',
    Icon: CircleHelp,
  },
};

const EXPENSE_DONUT_COLORS: Record<ExpenseCategory, string> = {
  food: 'var(--chart-accent)',
  transport: '#34D399',
  shopping: '#FBBF24',
  health: '#60A5FA',
  entertainment: '#C084FC',
  other: '#71717A',
};

function getCategoryIcon(category: DebtCategory) {
  if (category === 'installment') return CreditCard;
  if (category === 'fixed') return Layers;
  return Receipt;
}

export function OverviewTab({
  lang,
  summary,
  items,
  incomes,
  creditCards,
  cardPayments = [],
  loanLines = [],
  loanPayments = [],
  receivables = [],
  assets,
  defaultCashAssetId,
  wealth,
  receivablesSummary,
  categoryBudgets = {},
  goals,
  expenses,
  monthlyIncome,
  livingExpense,
  safeDsrLimit,
  cautionDsrLimit,
  headroomMode,
  onChangeIncome,
  onChangeLivingExpense,
  onChangeSafeLimit,
  onChangeCautionLimit,
  onOpenIncomeManager,
  onOpenCardManager,
  onOpenLoanManager,
  onOpenExpenseManager,
  onOpenQuickExpense,
  onOpenBillCalendar,
  onTogglePaid,
  onToggleIncomeDeposit,
  onEditItem,
  onOpenAdd,
  onQuickAddSavings,
  onSelectMonth,
  onNavigateTab,
  onQuickPayAlert,
}: OverviewTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | DebtCategory>('all');
  const [selectedDueDay, setSelectedDueDay] = useState<number | null>(null);
  const [showBudgetEditor, setShowBudgetEditor] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [incomeInput, setIncomeInput] = useState(() => formatCurrencyInputValue(monthlyIncome));
  const [livingInput, setLivingInput] = useState(() => formatCurrencyInputValue(livingExpense));

  useEffect(() => {
    if (parseCurrencyInput(incomeInput) !== monthlyIncome) {
      setIncomeInput(formatCurrencyInputValue(monthlyIncome));
    }
  }, [monthlyIncome]);

  useEffect(() => {
    if (parseCurrencyInput(livingInput) !== livingExpense) {
      setLivingInput(formatCurrencyInputValue(livingExpense));
    }
  }, [livingExpense]);

  useEffect(() => {
    setSelectedDueDay(null);
  }, [summary.monthKey]);

  const isEn = lang === 'en';
  const activeIncome = summary.totalIncome;
  const verdictMeta = VERDICT_META[summary.verdict];
  const verdictCopy = getVerdictCopy(summary.verdict, lang, safeDsrLimit, cautionDsrLimit);
  const VerdictIcon = verdictMeta.Icon;

  const expenseAnalytics = useMemo(
    () => buildMonthlyExpenseAnalytics(expenses, summary.monthKey, livingExpense),
    [expenses, summary.monthKey, livingExpense]
  );

  // Real Balance Sheet metrics (strictly excludes hidden Emergency Vault accounts)
  const regularCashAssets = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );
  const cashAssetNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of regularCashAssets) map.set(a.id, a.name);
    return map;
  }, [regularCashAssets]);
  const hasCashAccounts = regularCashAssets.length > 0;
  const liquidCash = wealth.regularLiquidTotal;
  const netCashAfterAll = wealth.netCashAfterAllObligations;
  const unpaidMonthBills = summary.unpaidTotal;
  const unpaidNonInstallBills = wealth.unpaidNonInstallmentBills;
  const totalAllCardLoanDebt = wealth.totalLiabilities;

  const activeMonthIncomes = useMemo(
    () => incomes.filter((inc) => inc.amount > 0 && isIncomeActiveInMonth(inc, summary.monthKey)),
    [incomes, summary.monthKey]
  );
  const pendingDepositIncomes = useMemo(
    () => activeMonthIncomes.filter((inc) => !inc.receivedMonths?.[summary.monthKey]),
    [activeMonthIncomes, summary.monthKey]
  );
  const depositedIncomeCount = activeMonthIncomes.length - pendingDepositIncomes.length;
  const pendingDepositTotal = useMemo(
    () => roundCurrency(pendingDepositIncomes.reduce((s, inc) => s + inc.amount, 0)),
    [pendingDepositIncomes]
  );
  const defaultCashTargetName =
    (defaultCashAssetId ? cashAssetNameMap.get(defaultCashAssetId) : undefined) ??
    regularCashAssets[0]?.name;

  const filterOptions: { value: 'all' | DebtCategory; label: string }[] = [
    { value: 'all', label: t(lang, 'all') },
    { value: 'installment', label: getCategoryLabel('installment', lang) },
    { value: 'fixed', label: getCategoryLabel('fixed', lang) },
    { value: 'oneoff', label: getCategoryLabel('oneoff', lang) },
  ];

  const cardNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of creditCards) {
      map.set(c.id, c.name);
    }
    return map;
  }, [creditCards]);

  const loanLineNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of loanLines) {
      map.set(l.id, l.name);
    }
    return map;
  }, [loanLines]);

  const filteredEntries = useMemo(() => {
    if (categoryFilter === 'all') return summary.entries;
    if (categoryFilter === 'fixed') {
      return summary.entries.filter(
        (e) => e.item.category === 'fixed' || Boolean(e.item.loanLineId)
      );
    }
    return summary.entries.filter((e) => e.item.category === categoryFilter);
  }, [summary.entries, categoryFilter]);

  const upcomingAlerts = useMemo(
    () =>
      buildUpcomingBillAlerts(
        summary,
        creditCards,
        items,
        expenses,
        cardPayments,
        lang,
        7,
        receivables,
        undefined,
        loanLines,
        loanPayments
      ),
    [summary, creditCards, items, expenses, cardPayments, lang, receivables, loanLines, loanPayments]
  );

  const sixMonthSummaries = useMemo(() => {
    return Array.from({ length: 6 }, (_, offset) => {
      if (offset === 0) return summary;
      const mk = addMonths(summary.monthKey, offset);
      return buildMonthSummary(
        items,
        mk,
        monthlyIncome,
        livingExpense,
        safeDsrLimit,
        cautionDsrLimit,
        incomes,
        creditCards,
        expenses,
        headroomMode,
        cardPayments,
        loanPayments
      );
    });
  }, [
    summary,
    items,
    monthlyIncome,
    livingExpense,
    safeDsrLimit,
    cautionDsrLimit,
    incomes,
    creditCards,
    expenses,
    headroomMode,
    cardPayments,
    loanPayments,
  ]);

  const prevMonthSummary = useMemo(
    () =>
      buildMonthSummary(
        items,
        addMonths(summary.monthKey, -1),
        monthlyIncome,
        livingExpense,
        safeDsrLimit,
        cautionDsrLimit,
        incomes,
        creditCards,
        expenses,
        headroomMode,
        cardPayments,
        loanPayments
      ),
    [
      items,
      summary.monthKey,
      monthlyIncome,
      livingExpense,
      safeDsrLimit,
      cautionDsrLimit,
      incomes,
      creditCards,
      expenses,
      headroomMode,
      cardPayments,
      loanPayments,
    ]
  );

  const debtMoMDelta = summary.totalDebt - prevMonthSummary.totalDebt;
  const headroomMoMDelta = summary.headroom - prevMonthSummary.headroom;

  const headroomSpark = useMemo(
    () => sixMonthSummaries.map((m) => m.headroom),
    [sixMonthSummaries]
  );
  const debtSpark = useMemo(
    () => sixMonthSummaries.map((m) => m.totalDebt),
    [sixMonthSummaries]
  );

  // Days in active month & due day lookup
  const { daysInMonth, dueDayMap } = useMemo(() => {
    const { year, month } = parseMonthKey(summary.monthKey);
    const totalDays = new Date(year, month, 0).getDate();
    const map = new Map<number, ActiveDebtEntry[]>();
    for (const entry of summary.entries) {
      if (entry.item.dueDay) {
        const clamped = Math.min(totalDays, Math.max(1, entry.item.dueDay));
        const arr = map.get(clamped) ?? [];
        arr.push(entry);
        map.set(clamped, arr);
      }
    }
    return { daysInMonth: totalDays, dueDayMap: map };
  }, [summary.monthKey, summary.entries]);

  const selectedDayEntries = selectedDueDay ? dueDayMap.get(selectedDueDay) ?? [] : [];

  // Spending Donut segments
  const activeExpenseCats = useMemo(
    () => expenseAnalytics.byCategory.filter((c) => c.amount > 0),
    [expenseAnalytics.byCategory]
  );

  const donutGeometry = useMemo(() => {
    const r = 42;
    const c = 2 * Math.PI * r;
    let offset = 0;
    const slices = activeExpenseCats.map((item) => {
      const length = (item.sharePercent / 100) * c;
      const slice = {
        ...item,
        dashArray: `${Math.max(2, length - 1.5)} ${c}`,
        dashOffset: -offset,
        color: EXPENSE_DONUT_COLORS[item.category],
      };
      offset += length;
      return slice;
    });
    return { r, c, slices };
  }, [activeExpenseCats]);

  // Compact DSR Ring geometry (Card 4)
  const dsrRadius = 21;
  const dsrCircumference = 2 * Math.PI * dsrRadius;
  const dsrClamped = Math.min(100, Math.max(0, summary.dsrPercent));
  const dsrDashOffset = dsrCircumference - (dsrClamped / 100) * dsrCircumference;

  // Local deterministic financial insights (100% offline, zero AI calls)
  const overBudgetCat = useMemo(() => {
    for (const row of activeExpenseCats) {
      const cap = categoryBudgets[row.category];
      if (cap && cap > 0 && row.amount > cap) {
        return { category: row.category, over: row.amount - cap };
      }
    }
    return null;
  }, [activeExpenseCats, categoryBudgets]);

  const handleIncomeInput = (raw: string) => {
    const cleaned = sanitizeDecimalInput(raw);
    setIncomeInput(cleaned);
    onChangeIncome(parseCurrencyInput(cleaned));
  };

  const handleLivingInput = (raw: string) => {
    const cleaned = sanitizeDecimalInput(raw);
    setLivingInput(cleaned);
    onChangeLivingExpense(parseCurrencyInput(cleaned));
  };

  const handleSafeSlider = (next: number) => {
    const clamped = Math.min(70, Math.max(15, next));
    onChangeSafeLimit(clamped);
    if (cautionDsrLimit < clamped + 5) {
      onChangeCautionLimit(Math.min(90, clamped + 5));
    }
  };

  const handleCautionSlider = (next: number) => {
    const clamped = Math.min(90, Math.max(25, next));
    onChangeCautionLimit(clamped);
    if (safeDsrLimit > clamped - 5) {
      onChangeSafeLimit(Math.max(15, clamped - 5));
    }
  };

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Row 0: Real Financial Position Strip (Stock — Real Bank Balances, Public Net Worth, Lent Money) */}
      <section
        aria-label={isEn ? 'Real financial position today' : 'สถานะยอดเงินจริงวันนี้'}
        className="glass-panel rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {/* Pillar 1: Liquid Cash in Regular Accounts (Immediately Drops When Bills Are Paid) */}
          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            title={
              isEn
                ? 'Real balance across regular cash/deposit accounts — drops immediately on every cash-backed bill payment (incl. overdraft)'
                : 'ยอดจริงในบัญชีเงินสด/เงินฝากปกติ ลดทันทีทุกครั้งที่จ่ายบิลจริง (แสดงยอดติดลบหากเกินยอดบัญชี)'
            }
            className="p-5 text-left group cursor-pointer hover:bg-white/70 dark:hover:bg-white/[0.02] transition-colors flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-white/55 inline-flex items-center gap-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors whitespace-nowrap">
                <Wallet className="w-3.5 h-3.5 text-sky-700/80 dark:text-[#FAF8EC]/75 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Liquid Cash' : 'เงินสดพร้อมใช้'}</span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-white/45 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <span>
                  {hasCashAccounts
                    ? isEn
                      ? `${regularCashAssets.length} acct`
                      : `${regularCashAssets.length} บัญชี`
                    : isEn
                    ? 'Add'
                    : 'เพิ่มบัญชี'}
                </span>
                <ArrowRight className="w-3 h-3 opacity-60 group-hover:opacity-100" aria-hidden="true" />
              </span>
            </div>

            {hasCashAccounts ? (
              <>
                <div
                  className={`font-mono tabular-nums text-[1.5rem] font-semibold tracking-tight leading-none sensitive-value ${
                    liquidCash < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-sky-700 dark:text-[#FAF8EC]'
                  }`}
                >
                  {liquidCash < 0 ? '-' : ''}
                  <AnimatedNumber value={Math.abs(liquidCash)} />
                  <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
                </div>

                <div className="text-[11px] tabular-nums truncate sensitive-value">
                  {unpaidMonthBills > 0 ? (
                    <span className="text-slate-600 dark:text-white/60">
                      {isEn
                        ? `Unpaid bills this month ${formatTHB(unpaidMonthBills)}`
                        : `บิลค้างเดือนนี้ ${formatTHB(unpaidMonthBills)}`}
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {isEn ? 'No unpaid bills this month' : 'ไม่มีบิลค้างจ่ายเดือนนี้'}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-base font-medium text-sky-700 dark:text-[#FAF8EC] leading-snug">
                  {isEn ? 'No cash account linked' : 'ยังไม่ผูกบัญชีเงินสด'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-white/50 truncate">
                  {isEn
                    ? 'Add cash accounts in Wealth'
                    : 'เพิ่มยอดเงินในแท็บสินทรัพย์เพื่อหักจริง'}
                </div>
              </>
            )}
          </button>

          {/* Pillar 2: True Net Cash After ALL Obligations (Unpaid Bills + All Remaining Card & Loan Balances) */}
          <button
            type="button"
            onClick={() => onNavigateTab('debts')}
            title={
              isEn
                ? 'Liquid Cash minus unpaid bills & all remaining card/loan debt — stays balanced when paying already-counted bills because cash and debt drop together'
                : 'เงินสดหักบิลค้างและหนี้บัตร/สินเชื่อทั้งหมด เมื่อจ่ายบิลที่นับรวมไว้แล้วเงินสดและหนี้จะลดลงเท่ากันจึงคงที่'
            }
            className="p-5 text-left group cursor-pointer hover:bg-white/70 dark:hover:bg-white/[0.02] transition-colors flex flex-col justify-between gap-2.5 border-t sm:border-t-0 sm:border-l border-slate-900/[0.08] dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-white/55 inline-flex items-center gap-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors min-w-0">
                <ReceiptText className="w-3.5 h-3.5 text-slate-600 dark:text-white/65 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isEn ? 'Net After All Debts' : 'เหลือสุทธิหลังหักทุกอย่าง'}
                </span>
              </span>
              <span
                className={`text-[11px] whitespace-nowrap shrink-0 font-medium ${
                  netCashAfterAll < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {netCashAfterAll < 0
                  ? isEn
                    ? 'Shortfall'
                    : 'ยังขาดอีก'
                  : isEn
                  ? 'Covered'
                  : 'ครอบคลุม'}
              </span>
            </div>

            <div
              className={`font-mono tabular-nums text-[1.5rem] font-semibold tracking-tight leading-none sensitive-value ${
                netCashAfterAll < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {netCashAfterAll < 0 ? '-' : ''}
              <AnimatedNumber value={Math.abs(netCashAfterAll)} />
              <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
              {hasCashAccounts
                ? isEn
                  ? `Bills ${formatTHB(unpaidNonInstallBills)} · Cards/Loans ${formatTHB(totalAllCardLoanDebt)}`
                  : `บิลค้าง ${formatTHB(unpaidNonInstallBills)} · บัตร/สินเชื่อ ${formatTHB(totalAllCardLoanDebt)}`
                : isEn
                ? `Total owed ${formatTHB(wealth.totalAllObligations)} · Add cash acct`
                : `ภาระรวม ${formatTHB(wealth.totalAllObligations)} · เพิ่มบัญชีเงินสด`}
            </div>
          </button>

          {/* Pillar 3: Public Net Worth (Excludes Hidden Emergency Vault) */}
          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="p-5 text-left group cursor-pointer hover:bg-white/70 dark:hover:bg-white/[0.02] transition-colors flex flex-col justify-between gap-2.5 border-t xl:border-t-0 xl:border-l border-slate-900/[0.08] dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-white/55 inline-flex items-center gap-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors whitespace-nowrap">
                <Landmark className="w-3.5 h-3.5 text-slate-600 dark:text-white/65 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Net Worth' : 'สินทรัพย์สุทธิ'}</span>
              </span>
              <span className="text-[11px] text-slate-400 dark:text-white/40 whitespace-nowrap shrink-0">
                {isEn ? 'Excl. Vault' : 'ไม่รวมตู้เซฟลับ'}
              </span>
            </div>

            <div
              className={`font-mono tabular-nums text-[1.5rem] font-semibold tracking-tight leading-none sensitive-value ${
                wealth.netWorth < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {wealth.netWorth < 0 ? '-' : ''}
              <AnimatedNumber value={Math.abs(wealth.netWorth)} />
              <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
              {isEn
                ? `Assets ${formatTHB(wealth.totalAssets)} · Debt ${formatTHB(wealth.totalLiabilities)}`
                : `สินทรัพย์ ${formatTHB(wealth.totalAssets)} · หนี้ ${formatTHB(wealth.totalLiabilities)}`}
            </div>
          </button>

          {/* Pillar 4: Lent Money Outstanding */}
          <button
            type="button"
            onClick={() => onNavigateTab('receivables')}
            className="p-5 text-left group cursor-pointer hover:bg-white/70 dark:hover:bg-white/[0.02] transition-colors flex flex-col justify-between gap-2.5 border-t xl:border-t-0 sm:border-l border-slate-900/[0.08] dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-white/55 inline-flex items-center gap-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors whitespace-nowrap">
                <HandCoins className="w-3.5 h-3.5 text-slate-600 dark:text-white/65 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Lent Money Owed' : 'เงินให้ยืมรอคืน'}</span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-white/45 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <span>
                  {receivablesSummary.activeCount > 0
                    ? isEn
                      ? `${receivablesSummary.activeCount} active`
                      : `${receivablesSummary.activeCount} รายการ`
                    : isEn
                    ? 'Open'
                    : 'จัดการ'}
                </span>
                <ArrowRight className="w-3 h-3 opacity-60 group-hover:opacity-100" aria-hidden="true" />
              </span>
            </div>

            <div className="font-mono tabular-nums text-[1.5rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
              <AnimatedNumber value={receivablesSummary.totalOutstanding} />
              <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
              {receivablesSummary.totalOutstanding > 0 ? (
                isEn ? (
                  `Cash ${formatTHB(receivablesSummary.cashLentOutstanding)} · Card ${formatTHB(receivablesSummary.cardLentOutstanding)}`
                ) : (
                  `เงินสด ${formatTHB(receivablesSummary.cashLentOutstanding)} · บัตร ${formatTHB(receivablesSummary.cardLentOutstanding)}`
                )
              ) : (
                <span>
                  {isEn
                    ? 'No unpaid lent money'
                    : 'ไม่มีรายการเงินให้ยืมค้างรับคืน'}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Pending Monthly Income Deposit Action Strip (1-Click Sync to Real Cash Account) */}
        {hasCashAccounts && pendingDepositIncomes.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-white/45 dark:bg-white/[0.015] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <ArrowDownToLine className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" aria-hidden="true" />
              <span className="text-slate-700 dark:text-white/75 truncate">
                {isEn
                  ? `${pendingDepositIncomes.length} income(s) not yet deposited for ${formatThaiMonthShort(summary.monthKey, lang)}`
                  : `รายรับเดือน ${formatThaiMonthShort(summary.monthKey, lang)} ยังไม่ได้กดรับเข้าบัญชี ${pendingDepositIncomes.length} รายการ`}
              </span>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                ·
              </span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 font-medium shrink-0 sensitive-value">
                +{formatTHB(pendingDepositTotal)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pendingDepositIncomes.slice(0, 2).map((inc) => {
                const targetName =
                  (inc.depositAssetId ? cashAssetNameMap.get(inc.depositAssetId) : undefined) ??
                  defaultCashTargetName;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onToggleIncomeDeposit(inc.id, summary.monthKey)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    title={
                      targetName
                        ? isEn
                          ? `Deposit into ${targetName}`
                          : `รับเข้าบัญชี ${targetName}`
                        : undefined
                    }
                  >
                    <ArrowDownToLine className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="max-w-[140px] truncate">{inc.name}</span>
                    <span className="font-mono tabular-nums sensitive-value">
                      +{formatNumber(inc.amount, 0)}฿
                    </span>
                  </button>
                );
              })}
              {pendingDepositIncomes.length > 2 && (
                <button
                  type="button"
                  onClick={onOpenIncomeManager}
                  className="text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap px-1"
                >
                  {isEn ? 'View all' : 'ดูทั้งหมด'}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Subtle Context Divider: Monthly Cashflow (Flow) */}
      <div className="flex items-center justify-between px-0.5 pt-0.5">
        <h2 className="text-xs font-medium text-slate-500 dark:text-white/50">
          {isEn
            ? `Monthly Cash Flow · ${formatThaiMonthShort(summary.monthKey, lang)}`
            : `กระแสเงินสดประจำเดือน · ${formatThaiMonthShort(summary.monthKey, lang)}`}
        </h2>
        {hasCashAccounts && activeMonthIncomes.length > 0 && (
          <button
            type="button"
            onClick={onOpenIncomeManager}
            className="text-[11px] text-slate-500 dark:text-white/45 hover:text-sky-700 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer tabular-nums"
          >
            {isEn
              ? `Income deposited ${depositedIncomeCount}/${activeMonthIncomes.length}`
              : `รับรายรับเข้าบัญชีแล้ว ${depositedIncomeCount}/${activeMonthIncomes.length} รายการ`}
          </button>
        )}
      </div>

      {/* Row 1: 4-Column Executive KPI Bento Strip */}
      <section
        aria-label={isEn ? 'Key monthly metrics' : 'สรุปตัวเลขการเงินหลักประจำเดือน'}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* KPI 1: Net Headroom */}
        <SpotlightPanel
          as="div"
          className="rounded-2xl p-5 flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-medium text-slate-500 dark:text-white/55 truncate"
              title={
                isEn
                  ? 'Monthly income minus living budget and all scheduled bills this month (paid + unpaid) — ticking planned bills paid does not reduce this again'
                  : 'รายรับหักงบกินอยู่และบิลทั้งเดือน (รวมทั้งจ่ายแล้วและค้างจ่าย) จึงไม่ลดซ้ำเมื่อติ๊กจ่ายบิลตามแผน'
              }
            >
              {t(lang, 'headroomLabel')}
            </span>
            <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${verdictMeta.colorClass}`}>
              <VerdictIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{verdictCopy.label}</span>
            </span>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div
              className={`font-mono tabular-nums text-[1.7rem] xl:text-[1.85rem] font-semibold tracking-tight leading-none sensitive-value ${
                summary.verdict === 'tight' || summary.headroom < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-sky-700 dark:text-[#FAF8EC]'
              }`}
            >
              {activeIncome > 0 ? (
                <>
                  {summary.headroom < 0 ? '-' : ''}
                  <AnimatedNumber value={Math.abs(summary.headroom)} />
                  <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
                </>
              ) : (
                <span className="text-slate-400 dark:text-white/40 text-xl">—</span>
              )}
            </div>
            {activeIncome > 0 && (
              <MiniSparkline
                values={headroomSpark}
                strokeColor={summary.verdict === 'tight' ? '#FB7185' : '#34D399'}
                width={54}
                height={18}
              />
            )}
          </div>

          <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
            {activeIncome > 0 ? (
              summary.actualCashOutflow > 0 ? (
                <span>
                  {isEn
                    ? `Paid out ${formatTHB(summary.actualCashOutflow)}${
                        summary.extraDebtOutflow > 0
                          ? ` · Extra payoff ${formatTHB(summary.extraDebtOutflow)}`
                          : summary.unpaidTotal > 0
                          ? ` · Unpaid ${formatTHB(summary.unpaidTotal)}`
                          : summary.safeExtraMonthly > 0
                          ? ` · Safe +${formatTHB(summary.safeExtraMonthly)}/mo`
                          : ''
                      }`
                    : `จ่ายออกจริง ${formatTHB(summary.actualCashOutflow)}${
                        summary.extraDebtOutflow > 0
                          ? ` · โปะ/ปิดเพิ่ม ${formatTHB(summary.extraDebtOutflow)}`
                          : summary.unpaidTotal > 0
                          ? ` · ค้างจ่าย ${formatTHB(summary.unpaidTotal)}`
                          : summary.safeExtraMonthly > 0
                          ? ` · ผ่อนเพิ่มได้ +${formatTHB(summary.safeExtraMonthly)}/ด.`
                          : ''
                      }`}
                </span>
              ) : summary.safeExtraMonthly > 0 ? (
                <span>
                  {isEn
                    ? `Safe room +${formatTHB(summary.safeExtraMonthly)}/mo`
                    : `ผ่อนเพิ่มปลอดภัย +${formatTHB(summary.safeExtraMonthly)}/ด.`}
                </span>
              ) : headroomMoMDelta !== 0 ? (
                <span className={headroomMoMDelta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}>
                  {headroomMoMDelta > 0 ? '↑ +' : '↓ -'}
                  {formatNumber(Math.abs(headroomMoMDelta))}฿{' '}
                  {isEn ? 'vs prev mo' : 'เทียบเดือนก่อน'}
                </span>
              ) : (
                <span>
                  {isEn
                    ? `Above ${safeDsrLimit}% safe DSR ceiling`
                    : `เกินเพดาน DSR ปลอดภัย ${safeDsrLimit}%`}
                </span>
              )
            ) : (
              <span>
                {isEn
                  ? 'Set income to unlock Headroom'
                  : 'ระบุรายได้เพื่อคำนวณเงินเหลือใช้'}
              </span>
            )}
          </div>
        </SpotlightPanel>

        {/* KPI 2: Monthly Income (Click to toggle Budget/DSR Editor) */}
        <button
          type="button"
          onClick={() => setShowBudgetEditor((v) => !v)}
          className="glass-panel rounded-2xl p-5 text-left group cursor-pointer flex flex-col justify-between gap-3.5"
          title={
            isEn
              ? 'Edit income, living budget, and DSR limits'
              : 'คลิกเพื่อปรับรายได้ งบกินอยู่ และเพดานหนี้'
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-white/55 inline-flex items-center gap-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
              <span>{t(lang, 'incomeLabel')}</span>
              <Pencil className="w-3 h-3 opacity-55 group-hover:opacity-100" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC]/80 group-hover:text-[#FAF8EC] transition-colors">
              {showBudgetEditor
                ? isEn
                  ? 'Close'
                  : 'ปิดแถบงบ'
                : isEn
                ? 'Configure'
                : 'ตั้งงบ/DSR'}
            </span>
          </div>

          <div className="font-mono tabular-nums text-[1.7rem] xl:text-[1.85rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
            {activeIncome > 0 ? (
              <>
                <AnimatedNumber value={activeIncome} />
                <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
              </>
            ) : (
              <span className="text-sky-700 dark:text-[#FAF8EC] text-lg font-sans font-medium">
                {isEn ? 'Set up income' : 'ระบุรายได้เดือนนี้'}
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
            {incomes.length > 1
              ? isEn
                ? `${incomes.length} sources · Living ${formatTHB(livingExpense)}`
                : `${incomes.length} แหล่งรายได้ · งบกินอยู่ ${formatTHB(livingExpense)}`
              : isEn
              ? `Living baseline ${formatTHB(livingExpense)}/mo`
              : `งบกินอยู่พื้นฐาน ${formatTHB(livingExpense)}/เดือน`}
          </div>
        </button>

        {/* KPI 3: Monthly Debt & Obligations */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-white/55 truncate">
              {t(lang, 'debtLabel')}
            </span>
            <MiniSparkline
              values={debtSpark}
              strokeColor="var(--chart-accent)"
              width={54}
              height={18}
            />
          </div>

          <div className="font-mono tabular-nums text-[1.7rem] xl:text-[1.85rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
            <AnimatedNumber value={summary.totalDebt} />
            <sup className="text-xs font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
            {summary.paidTotal > 0 || summary.extraDebtOutflow > 0 ? (
              <span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {isEn
                    ? `Paid ${formatTHB(summary.paidTotal + summary.extraDebtOutflow)}`
                    : `จ่ายแล้ว ${formatTHB(summary.paidTotal + summary.extraDebtOutflow)}`}
                </span>
                {' · '}
                {summary.unpaidTotal > 0
                  ? isEn
                    ? `Unpaid ${formatTHB(summary.unpaidTotal)}`
                    : `ค้างจ่าย ${formatTHB(summary.unpaidTotal)}`
                  : isEn
                  ? 'Settled'
                  : 'จ่ายครบเดือนนี้'}
              </span>
            ) : headroomMode === 'live' && summary.cardSwipeDue > 0 ? (
              <span>
                {isEn
                  ? `Card swipes ${formatTHB(summary.cardSwipeDue)} · Unpaid ${formatTHB(summary.unpaidTotal)}`
                  : `รูดบัตรรอบนี้ ${formatTHB(summary.cardSwipeDue)} · ค้าง ${formatTHB(summary.unpaidTotal)}`}
              </span>
            ) : debtMoMDelta !== 0 ? (
              <span className={debtMoMDelta < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}>
                {debtMoMDelta < 0 ? '↓ -' : '↑ +'}
                {formatNumber(Math.abs(debtMoMDelta))}฿ · {t(lang, 'waitingPay')}{' '}
                {formatTHB(summary.unpaidTotal)}
              </span>
            ) : (
              `${t(lang, 'waitingPay')} ${formatTHB(summary.unpaidTotal)}`
            )}
          </div>
        </div>

        {/* KPI 4: DSR Gauge & Daily Spend Progress */}
        <button
          type="button"
          onClick={onOpenExpenseManager}
          className="glass-panel rounded-2xl p-5 text-left group cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white transition-colors inline-flex items-center gap-1 truncate">
              <span>{isEn ? 'DSR & Daily Spend' : 'DSR & รายจ่ายรายวัน'}</span>
              <ArrowRight className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" aria-hidden="true" />
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-white/45">
              {isEn ? `Cap ≤${safeDsrLimit}%` : `เพดาน ≤${safeDsrLimit}%`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono tabular-nums text-[1.45rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
                <AnimatedNumber value={expenseAnalytics.totalSpent} />
                <sup className="text-[11px] font-normal text-slate-500 dark:text-white/55 ml-0.5">฿</sup>
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/45 sensitive-value truncate">
                / {formatTHB(livingExpense)}
              </div>
            </div>

            {/* Compact Circular DSR Gauge */}
            <div
              className="relative w-12 h-12 shrink-0 flex items-center justify-center"
              title={
                activeIncome > 0
                  ? `DSR ${summary.dsrPercent.toFixed(1)}%`
                  : isEn
                  ? 'Set income to calculate DSR'
                  : 'ระบุรายได้เพื่อคำนวณ DSR'
              }
            >
              <svg className="w-full h-full -rotate-90" viewBox="0 0 50 50" aria-hidden="true">
                <circle
                  cx="25"
                  cy="25"
                  r={dsrRadius}
                  fill="none"
                  stroke="var(--chart-grid)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="25"
                  cy="25"
                  r={dsrRadius}
                  fill="none"
                  stroke={verdictMeta.strokeColor}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={dsrCircumference}
                  strokeDashoffset={activeIncome > 0 ? dsrDashOffset : dsrCircumference}
                  className="transition-all duration-300"
                />
              </svg>
              <span className="absolute font-mono tabular-nums text-[11px] font-semibold text-slate-900 dark:text-white">
                {activeIncome > 0 ? `${Math.round(summary.dsrPercent)}%` : '—'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
            {expenseAnalytics.overBudgetAmount > 0 ? (
              <span className="text-rose-600 dark:text-rose-400">
                {isEn
                  ? `Over living cap +${formatTHB(expenseAnalytics.overBudgetAmount)}`
                  : `เกินงบกินอยู่ +${formatTHB(expenseAnalytics.overBudgetAmount)}`}
              </span>
            ) : expenseAnalytics.safeDailySpend > 0 ? (
              <span>
                {isEn
                  ? `Safe ${formatTHB(expenseAnalytics.safeDailySpend)}/day · ${expenseAnalytics.monthExpenses.length} logs`
                  : `ใช้ได้วันละ ${formatTHB(expenseAnalytics.safeDailySpend)} · ${expenseAnalytics.monthExpenses.length} รายการ`}
              </span>
            ) : (
              <span>
                {isEn
                  ? `${expenseAnalytics.monthExpenses.length} expenses logged this month`
                  : `จดรายจ่ายแล้ว ${expenseAnalytics.monthExpenses.length} รายการ`}
              </span>
            )}
          </div>
        </button>
      </section>

      {/* Expandable Inline Income, Living Baseline & Custom DSR Ceilings Bar */}
      {(showBudgetEditor || activeIncome === 0) && (
        <section
          aria-label={isEn ? 'Income and DSR configuration' : 'ตั้งค่ารายได้และเพดาน DSR'}
          className="glass-panel rounded-2xl p-5 space-y-5 animate-panel-enter"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <label className="block">
              <span className="block text-xs text-slate-600 dark:text-white/60 mb-1.5">
                {isEn ? 'Primary Monthly Income (THB)' : 'รายได้หลักต่อเดือน (บาท)'}
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={incomeInput}
                  onChange={(e) => handleIncomeInput(e.target.value)}
                  placeholder={isEn ? 'e.g. 45000.00' : 'เช่น 45000.00'}
                  className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs text-slate-600 dark:text-white/60 mb-1.5">
                {isEn ? 'Essential Living Budget (THB)' : 'งบกินอยู่จำเป็น (บาท)'}
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={livingInput}
                  onChange={(e) => handleLivingInput(e.target.value)}
                  placeholder={isEn ? 'e.g. 12000.00' : 'เช่น 12000.00'}
                  className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
                />
              </div>
            </label>

            {/* Safe DSR Ceiling Slider */}
            <div className="block">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 dark:text-white/60">{t(lang, 'safeCeiling')}</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                  ≤ {safeDsrLimit}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={70}
                step={1}
                value={safeDsrLimit}
                onChange={(e) => handleSafeSlider(Number(e.target.value))}
                className="w-full accent-sky-600 dark:accent-[#FAF8EC] cursor-pointer"
                aria-label={t(lang, 'safeCeiling')}
              />
            </div>

            {/* Caution/Max DSR Ceiling Slider */}
            <div className="block">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 dark:text-white/60">{t(lang, 'cautionCeiling')}</span>
                <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                  ≤ {cautionDsrLimit}%
                </span>
              </div>
              <input
                type="range"
                min={25}
                max={90}
                step={1}
                value={cautionDsrLimit}
                onChange={(e) => handleCautionSlider(Number(e.target.value))}
                className="w-full accent-amber-300 cursor-pointer"
                aria-label={t(lang, 'cautionCeiling')}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenIncomeManager}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? `Manage multiple income sources (${incomes.length})`
                  : `จัดการหลายแหล่งรายได้ (เช่น เงินเดือน โบนัส ฟรีแลนซ์ · ${incomes.length} รายการ)`}
              </span>
            </button>

            {activeIncome > 0 && (
              <button
                type="button"
                onClick={() => setShowBudgetEditor(false)}
                className="px-4 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] rounded-xl hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {t(lang, 'done')}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Row 2: 8:4 Bento — 6-Month Cashflow & DSR Chart + Category Spending Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <FintechAnalyticsChart
            lang={lang}
            activeMonth={summary.monthKey}
            summaries={sixMonthSummaries}
            safeDsrLimit={safeDsrLimit}
            cautionDsrLimit={cautionDsrLimit}
            onSelectMonth={onSelectMonth}
            onOpenTimeline={() => onNavigateTab('timeline')}
          />
        </div>

        {/* Right 4-Col Bento: Category Spending Breakdown & Local Financial Highlights */}
        <section
          aria-label={isEn ? 'Monthly spending breakdown' : 'สัดส่วนรายจ่ายรายหมวด'}
          className="xl:col-span-4 glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Spending Breakdown' : 'สัดส่วนการใช้จ่ายเดือนนี้'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-white/45 mt-0.5">
                  {formatThaiMonthShort(summary.monthKey, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenExpenseManager}
                className="text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'View Log' : 'ดูรายจ่าย'}
              </button>
            </div>

            {activeExpenseCats.length === 0 ? (
              <div className="py-8 text-center space-y-3 border-y border-slate-900/[0.07] dark:border-white/[0.06]">
                <p className="text-xs text-slate-500 dark:text-white/50">
                  {isEn
                    ? 'No daily expenses logged in this month yet.'
                    : 'ยังไม่มีรายจ่ายรายวันบันทึกในเดือนนี้'}
                </p>
                <button
                  type="button"
                  onClick={onOpenQuickExpense}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(lang, 'quickLogExpense')}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Compact Donut Chart + Top Total */}
                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                      <circle
                        cx="50"
                        cy="50"
                        r={donutGeometry.r}
                        fill="none"
                        stroke="var(--chart-grid)"
                        strokeWidth="10"
                      />
                      {donutGeometry.slices.map((slice) => (
                        <circle
                          key={slice.category}
                          cx="50"
                          cy="50"
                          r={donutGeometry.r}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth="10"
                          strokeDasharray={slice.dashArray}
                          strokeDashoffset={slice.dashOffset}
                          strokeLinecap="butt"
                        />
                      ))}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white sensitive-value">
                        {expenseAnalytics.totalSpent >= 10000
                          ? `${(expenseAnalytics.totalSpent / 1000).toFixed(1)}k`
                          : formatNumber(expenseAnalytics.totalSpent)}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-white/45">THB</span>
                    </div>
                  </div>

                  {/* Category Legend Rows */}
                  <div className="flex-1 min-w-0 space-y-2">
                    {activeExpenseCats.slice(0, 4).map((row) => {
                      const cap = categoryBudgets[row.category];
                      const isOver = Boolean(cap && cap > 0 && row.amount > cap);
                      return (
                        <button
                          key={row.category}
                          type="button"
                          onClick={onOpenExpenseManager}
                          className="w-full text-left group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: EXPENSE_DONUT_COLORS[row.category] }}
                                aria-hidden="true"
                              />
                              <span className="text-slate-700 dark:text-white/75 group-hover:text-slate-950 dark:group-hover:text-white truncate">
                                {getExpenseCategoryLabel(row.category, lang)}
                              </span>
                            </span>
                            <span
                              className={`font-mono tabular-nums shrink-0 sensitive-value ${
                                isOver ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-800 dark:text-white/85'
                              }`}
                            >
                              {formatTHB(row.amount)}
                            </span>
                          </div>
                          <div className="mt-1 h-1 w-full rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] overflow-hidden">
                            <div
                              style={{
                                width: `${Math.min(100, Math.max(4, row.sharePercent))}%`,
                                backgroundColor: isOver
                                  ? '#FB7185'
                                  : EXPENSE_DONUT_COLORS[row.category],
                              }}
                              className="h-full rounded-full transition-all duration-200"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Deterministic Local Highlights + Simulator Shortcut */}
          <div className="pt-3.5 border-t border-slate-900/[0.08] dark:border-white/[0.07] space-y-2.5">
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-white/60">
              {overBudgetCat && (
                <div className="flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300">
                  <span className="truncate">
                    {isEn
                      ? `${getExpenseCategoryLabel(overBudgetCat.category, lang)} over cap`
                      : `หมวด${getExpenseCategoryLabel(overBudgetCat.category, lang)}เกินงบ`}
                  </span>
                  <span className="font-mono tabular-nums shrink-0 sensitive-value">
                    +{formatTHB(overBudgetCat.over)}
                  </span>
                </div>
              )}

              {summary.endingItems.length > 0 && (
                <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
                  <span className="truncate">
                    {isEn
                      ? `${summary.endingItems.length} installment(s) ending this month`
                      : `กำลังจะผ่อนหมดเดือนนี้ ${summary.endingItems.length} รายการ`}
                  </span>
                  <span className="font-mono tabular-nums shrink-0 sensitive-value">
                    +{formatTHB(
                      summary.endingItems.reduce((s, item) => s + item.amount, 0)
                    )}
                    /mo
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-white/50">
                  {isEn ? 'Credit cards tracked' : 'บัตรเครดิตที่ผูกไว้'}
                </span>
                <button
                  type="button"
                  onClick={onOpenCardManager}
                  className="font-mono tabular-nums text-slate-800 dark:text-white/85 hover:text-sky-700 dark:hover:text-[#FAF8EC] cursor-pointer"
                >
                  {creditCards.length} {isEn ? 'cards' : 'ใบ'}
                </button>
              </div>
              {loanLines.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-white/50">
                    {isEn ? 'Installment loans' : 'วงเงินสินเชื่อผ่อน'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenLoanManager ?? onOpenCardManager}
                    className="font-mono tabular-nums text-slate-800 dark:text-white/85 hover:text-sky-700 dark:hover:text-[#FAF8EC] cursor-pointer"
                  >
                    {loanLines.length} {isEn ? 'lines' : 'วงเงิน'}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('simulator')}
              className="w-full py-2 px-3 rounded-xl bg-white/60 dark:bg-white/[0.05] hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.09] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs font-medium text-sky-700 dark:text-[#FAF8EC] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'checkNewDebt')}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Row 3: 7:5 Bento — High-Density Monthly Bills Table + 7-Day Alerts & Mini Due Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left 7-Col Bento: High-Density Monthly Bills & Obligations Table */}
        <section
          aria-label={isEn ? 'Monthly bills and debt obligations' : 'ตารางรายการบิลและหนี้ประจำเดือน'}
          className="xl:col-span-7 glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            {/* Table Header & Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Monthly Bills & Obligations' : 'รายการบิลและหนี้ประจำเดือน'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-white/45 mt-0.5 tabular-nums">
                  {summary.entries.filter((e) => e.isPaid).length}/{summary.entries.length}{' '}
                  {isEn ? 'paid' : 'รายการชำระแล้ว'}
                  {defaultCashTargetName && (
                    <>
                      {' · '}
                      {isEn
                        ? `Tick deducts ${defaultCashTargetName}`
                        : `ติ๊กจ่ายตัดจาก ${defaultCashTargetName}`}
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  className="inline-flex items-center p-0.5 rounded-xl bg-white/85 dark:bg-[#09090A] border border-slate-900/[0.08] dark:border-white/[0.08]"
                  role="tablist"
                  aria-label={isEn ? 'Filter debts' : 'กรองหมวดหนี้'}
                >
                  {filterOptions.map((f) => {
                    const active = categoryFilter === f.value;
                    return (
                      <button
                        key={f.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setCategoryFilter(f.value)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                            : 'text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAdd(categoryFilter === 'all' ? 'fixed' : categoryFilter)}
                  aria-label={t(lang, 'addItem')}
                  title={t(lang, 'addItem')}
                  className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Table Rows / Empty State */}
            {summary.entries.length === 0 ? (
              <div className="py-10 text-center space-y-3 border-t border-slate-900/[0.07] dark:border-white/[0.06]">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {t(lang, 'emptyMonthTitle')} ({formatThaiMonthShort(summary.monthKey, lang)})
                </p>
                <p className="text-xs text-slate-500 dark:text-white/50 max-w-md mx-auto leading-relaxed">
                  {t(lang, 'emptyMonthDesc')}
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAdd('installment')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] rounded-xl hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {t(lang, 'addFirstDebt')}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenQuickExpense}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-900 dark:text-white bg-slate-900/[0.05] dark:bg-white/[0.06] hover:bg-slate-900/10 dark:hover:bg-white/[0.11] border border-slate-900/10 dark:border-white/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                    {t(lang, 'quickLogExpense')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('backup')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-white/55 dark:bg-white/[0.04] hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.09] border border-slate-900/10 dark:border-white/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                    {t(lang, 'backupAndExport')}
                  </button>
                </div>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="py-8 text-center border-t border-slate-900/[0.07] dark:border-white/[0.06] text-xs text-slate-500 dark:text-white/50">
                {isEn ? 'No bills in this category for this month.' : 'ไม่มีรายการในหมวดนี้สำหรับเดือนที่เลือก'}
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.06] border-t border-slate-900/[0.08] dark:border-white/[0.07]">
                {filteredEntries.slice(0, 10).map((entry) => {
                  const Icon = getCategoryIcon(entry.item.category);
                  const linkedCardName = entry.item.cardId
                    ? cardNameMap.get(entry.item.cardId)
                    : undefined;
                  const linkedLoanName = entry.item.loanLineId
                    ? loanLineNameMap.get(entry.item.loanLineId)
                    : undefined;

                  return (
                    <div
                      key={entry.item.id}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-white/75 dark:hover:bg-white/[0.025] -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Paid Toggle Button */}
                        <button
                          type="button"
                          onClick={() => onTogglePaid(entry.item.id)}
                          aria-pressed={entry.isPaid}
                          aria-label={
                            entry.isPaid
                              ? `${isEn ? 'Mark unpaid' : 'ยกเลิกสถานะจ่ายแล้ว'} ${entry.item.name}`
                              : `${isEn ? 'Mark paid' : 'ทำเครื่องหมายว่าจ่ายแล้ว'} ${entry.item.name}`
                          }
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            entry.isPaid
                              ? 'bg-emerald-400/20 border-emerald-600/50 dark:border-emerald-400/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-transparent border-slate-900/15 dark:border-white/20 text-transparent hover:border-[#FAF8EC]/70'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        {/* Optional Thumbnail or Quiet Icon */}
                        {entry.item.imageUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                url: entry.item.imageUrl!,
                                title: entry.item.name,
                              })
                            }
                            className="w-8 h-8 rounded-lg overflow-hidden border border-slate-900/15 dark:border-white/15 shrink-0 cursor-pointer"
                            title={isEn ? 'View attached image' : 'ดูรูปแนบ'}
                          >
                            <img
                              src={entry.item.imageUrl}
                              alt={entry.item.name}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-white/60 dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/[0.07] text-slate-600 dark:text-white/65 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                        )}

                        {/* Name & Metadata */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-medium truncate ${
                                entry.isPaid ? 'line-through text-slate-500 dark:text-white/45' : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {entry.item.name}
                            </span>
                            {entry.isFinalMonth && !entry.isPaid && (
                              <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                · {isEn ? 'Final' : 'งวดสุดท้าย'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-white/45 flex items-center gap-1.5 flex-wrap tabular-nums">
                            <span>
                              {linkedLoanName
                                ? isEn
                                  ? 'Monthly loan'
                                  : 'สินเชื่อผ่อนทุกเดือน'
                                : getCategoryLabel(entry.item.category, lang)}
                            </span>
                            {linkedLoanName && (
                              <span className="text-sky-700 dark:text-sky-300 truncate max-w-[140px]">
                                · {linkedLoanName}
                              </span>
                            )}
                            {entry.currentInstallment && entry.totalInstallments && (
                              <span>
                                · {isEn ? '' : 'งวด '}
                                {entry.currentInstallment}/{entry.totalInstallments}
                              </span>
                            )}
                            {entry.item.dueDay && (
                              <span>
                                · {isEn ? `Every day ${entry.item.dueDay}` : `ทุกวันที่ ${entry.item.dueDay}`}
                              </span>
                            )}
                            {linkedLoanName && entry.endMonth && (
                              <span>
                                · {isEn ? 'Ends' : 'หมด'} {formatThaiMonthShort(entry.endMonth, lang)}
                              </span>
                            )}
                            {linkedCardName && (
                              <span className="text-slate-700 dark:text-[#FAF8EC]/75 truncate max-w-[120px]">
                                · {linkedCardName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount + Edit */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <div
                            className={`font-mono tabular-nums text-sm font-semibold sensitive-value ${
                              entry.isPaid ? 'text-slate-500 dark:text-white/45' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {formatTHB(entry.item.amount)}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-white/40">
                            {entry.isPaid ? t(lang, 'paid') : t(lang, 'waitingPay')}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditItem(entry.item)}
                          aria-label={`${isEn ? 'Edit' : 'แก้ไข'} ${entry.item.name}`}
                          className="w-8 h-8 rounded-lg bg-white/55 dark:bg-white/[0.04] hover:bg-slate-900/10 dark:hover:bg-white/[0.1] border border-slate-900/[0.08] dark:border-white/[0.07] text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Link to Full Ledger */}
          {summary.entries.length > 0 && (
            <div className="pt-3 border-t border-slate-900/[0.08] dark:border-white/[0.07] flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500 dark:text-white/45 tabular-nums">
                {filteredEntries.length > 10
                  ? isEn
                    ? `Showing 10 of ${filteredEntries.length} items`
                    : `แสดง 10 จาก ${filteredEntries.length} รายการ`
                  : isEn
                  ? `${filteredEntries.length} item(s) shown`
                  : `ทั้งหมด ${filteredEntries.length} รายการ`}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('debts', categoryFilter)}
                className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                <span>{t(lang, 'viewAllItems')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {/* Right 5-Col Bento: 7-Day Upcoming Alerts & Mini Due-Date Calendar */}
        <section
          aria-label={isEn ? 'Upcoming bills and due calendar' : 'แจ้งเตือนบิลและปฏิทินวันจ่าย'}
          className="xl:col-span-5 glass-panel rounded-2xl p-5 flex flex-col justify-between gap-5"
        >
          {/* Top Half: Unified Card, Loan & Scheduled Bill 7-Day Post-Due Alerts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing
                  className={`w-4 h-4 shrink-0 ${
                    upcomingAlerts.length > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn
                    ? 'Bills Due (7d After Due)'
                    : 'บิลครบกำหนดชำระ (หลังครบกำหนด 7 วัน)'}
                </h2>
              </div>
              {upcomingAlerts.length > 0 && (
                <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-300">
                  {upcomingAlerts.length}
                </span>
              )}
            </div>

            {upcomingAlerts.length === 0 ? (
              <div className="glass-subpanel rounded-xl px-3.5 py-3 text-xs text-emerald-700 dark:text-emerald-300/90 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'All clear — no card, loan, or scheduled bills due or within 7 days after due date.'
                    : 'เรียบร้อยดี ไม่มีบิลบัตร สินเชื่อ หรือบิลทั่วไปที่ครบกำหนดหรือหลังครบกำหนดใน 7 วันนี้'}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.06] border-t border-slate-900/[0.08] dark:border-white/[0.07]">
                {upcomingAlerts.slice(0, 6).map((alert) => {
                  const daysPast = Math.abs(alert.daysUntilDue);
                  const isLoan = alert.kind === 'loan';
                  const isDebt = alert.kind === 'debt';
                  const statusTone =
                    alert.urgency === 'overdue'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-300';

                  const dueLabel =
                    alert.urgency === 'overdue'
                      ? isEn
                        ? `${daysPast}d past due`
                        : `หลังครบกำหนด ${daysPast} วัน`
                      : isEn
                      ? 'Due today'
                      : 'ครบกำหนดวันนี้';

                  return (
                    <div
                      key={alert.id}
                      className="py-2.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isLoan ? (
                            <Landmark
                              className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300 shrink-0"
                              aria-hidden="true"
                            />
                          ) : isDebt ? (
                            <ReceiptText
                              className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <CreditCard
                              className="w-3.5 h-3.5 text-slate-500 dark:text-white/55 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {alert.name}
                          </span>
                          <span className={`text-[11px] font-medium whitespace-nowrap ${statusTone}`}>
                            · {dueLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-white/45 tabular-nums truncate">
                          {alert.subtitle} · {alert.dueDate}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white sensitive-value">
                          {formatTHB(alert.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (onQuickPayAlert) {
                              onQuickPayAlert(alert);
                              return;
                            }
                            if (isLoan && onOpenLoanManager) {
                              onOpenLoanManager();
                              return;
                            }
                            if (isDebt) {
                              onTogglePaid(alert.sourceId);
                              return;
                            }
                            onOpenCardManager();
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.15] text-sky-700 dark:text-[#FAF8EC] border border-slate-900/12 dark:border-white/12 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {isEn ? 'Pay' : 'ชำระบิล'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Half: Compact Mini Due-Date Calendar */}
          <div className="pt-4 border-t border-slate-900/[0.08] dark:border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-white/70 inline-flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                <span>
                  {t(lang, 'dueCalendar')} · {formatThaiMonthShort(summary.monthKey, lang)}
                </span>
              </span>
              <button
                type="button"
                onClick={onOpenBillCalendar}
                className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Full Calendar' : 'ปฏิทินเต็ม'}
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center font-mono tabular-nums text-[11px]">
              {Array.from({ length: daysInMonth }, (_, idx) => {
                const day = idx + 1;
                const dayEntries = dueDayMap.get(day);
                const hasDue = Boolean(dayEntries && dayEntries.length > 0);
                const hasUnpaid = Boolean(dayEntries?.some((e) => !e.isPaid));
                const isSelected = selectedDueDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={!hasDue}
                    onClick={() => setSelectedDueDay(isSelected ? null : day)}
                    className={`h-7 rounded-lg flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#141413] font-semibold cursor-pointer shadow-xs'
                        : hasUnpaid
                        ? 'bg-sky-500/12 dark:bg-white/[0.12] text-slate-900 dark:text-white hover:bg-sky-500/20 dark:hover:bg-white/[0.2] cursor-pointer font-medium'
                        : hasDue
                        ? 'bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-400/25 cursor-pointer'
                        : 'text-slate-400 dark:text-white/35 cursor-default'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {selectedDueDay !== null && selectedDayEntries.length > 0 && (
              <div className="glass-subpanel rounded-xl p-3 space-y-1.5 text-xs animate-panel-enter">
                <div className="flex items-center justify-between text-slate-500 dark:text-white/55">
                  <span>
                    {isEn
                      ? `Due on day ${selectedDueDay}`
                      : `ครบกำหนดวันที่ ${selectedDueDay}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDueDay(null)}
                    className="text-slate-500 dark:text-white/45 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    aria-label={isEn ? 'Close day details' : 'ปิด'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {selectedDayEntries.map((entry) => (
                  <div
                    key={entry.item.id}
                    className="flex items-center justify-between gap-2 text-slate-900 dark:text-white"
                  >
                    <span className="truncate">{entry.item.name}</span>
                    <span className="font-mono tabular-nums sensitive-value shrink-0">
                      {formatTHB(entry.item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Row 4: Financial Progress Dashboard (Cashflow Allocation · Debt Payoff · Savings Goals) */}
      <ProgressDashboardSection
        lang={lang}
        summary={summary}
        items={items}
        goals={goals}
        creditCards={creditCards}
        cardPayments={cardPayments}
        receivables={receivables}
        expenses={expenses}
        livingExpense={livingExpense}
        onEditItem={onEditItem}
        onOpenAddDebt={onOpenAdd}
        onOpenCardManager={onOpenCardManager}
        onQuickAddSavings={onQuickAddSavings}
        onNavigateTab={onNavigateTab}
      />

      {/* Image Lightbox Preview */}
      {previewImage && (
        <ModalPortal onClose={() => setPreviewImage(null)}>
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setPreviewImage(null)}
          >
            <div
              className="relative max-w-lg w-full glass-window rounded-2xl overflow-hidden animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {previewImage.title}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-lg bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="w-full max-h-[75vh] object-contain bg-slate-900/30 dark:bg-black/50"
              />
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
