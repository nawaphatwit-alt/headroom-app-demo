import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  HardDrive,
  Image as ImageIcon,
  Layers,
  OctagonAlert,
  Pencil,
  Plus,
  Receipt,
  ReceiptText,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ActiveDebtEntry,
  AppLanguage,
  CardPaymentRecord,
  CreditCardItem,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  GoalItem,
  HeadroomMode,
  IncomeItem,
  MonthSummary,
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
  getInterestLabel,
  getVerdictCopy,
  parseCurrencyInput,
  parseMonthKey,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { t } from '../utils/i18n';

export type AppTab =
  | 'overview'
  | 'debts'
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
  goals: GoalItem[];
  expenses: DailyExpenseItem[];
  monthlyIncome: number;
  livingExpense: number;
  safeDsrLimit: number;
  cautionDsrLimit: number;
  headroomMode: HeadroomMode;
  onChangeHeadroomMode: (mode: HeadroomMode) => void;
  onChangeIncome: (value: number) => void;
  onChangeLivingExpense: (value: number) => void;
  onChangeSafeLimit: (value: number) => void;
  onChangeCautionLimit: (value: number) => void;
  onOpenIncomeManager: () => void;
  onOpenCardManager: () => void;
  onOpenExpenseManager: () => void;
  onOpenQuickExpense: () => void;
  onOpenBillCalendar: () => void;
  onTogglePaid: (itemId: string) => void;
  onEditItem: (item: DebtItem) => void;
  onOpenAdd: (defaultCategory?: DebtCategory) => void;
  onQuickAddSavings: (goalId: string, amount: number) => void;
  onSelectMonth: (monthKey: string) => void;
  onNavigateTab: (tab: AppTab, categoryFilter?: 'all' | DebtCategory) => void;
}

const VERDICT_META: Record<
  VerdictLevel,
  { colorClass: string; strokeColor: string; Icon: typeof CheckCircle2 }
> = {
  safe: {
    colorClass: 'text-emerald-300',
    strokeColor: '#FAF8EC',
    Icon: CheckCircle2,
  },
  caution: {
    colorClass: 'text-amber-300',
    strokeColor: '#FCD34D',
    Icon: AlertTriangle,
  },
  tight: {
    colorClass: 'text-rose-300',
    strokeColor: '#FDA4AF',
    Icon: OctagonAlert,
  },
  unconfigured: {
    colorClass: 'text-white/60',
    strokeColor: '#FAF8EC',
    Icon: CircleHelp,
  },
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
  goals,
  expenses,
  monthlyIncome,
  livingExpense,
  safeDsrLimit,
  cautionDsrLimit,
  headroomMode,
  onChangeHeadroomMode,
  onChangeIncome,
  onChangeLivingExpense,
  onChangeSafeLimit,
  onChangeCautionLimit,
  onOpenIncomeManager,
  onOpenCardManager,
  onOpenExpenseManager,
  onOpenQuickExpense,
  onOpenBillCalendar,
  onTogglePaid,
  onEditItem,
  onOpenAdd,
  onQuickAddSavings,
  onSelectMonth,
  onNavigateTab,
}: OverviewTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | DebtCategory>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showBudgetEditor, setShowBudgetEditor] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [hoveredThreeIdx, setHoveredThreeIdx] = useState<number | null>(null);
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

  const isEn = lang === 'en';
  const activeIncome = summary.totalIncome;
  const verdictMeta = VERDICT_META[summary.verdict];
  const verdictCopy = getVerdictCopy(summary.verdict, lang, safeDsrLimit, cautionDsrLimit);
  const VerdictIcon = verdictMeta.Icon;

  const expenseAnalytics = useMemo(
    () => buildMonthlyExpenseAnalytics(expenses, summary.monthKey, livingExpense),
    [expenses, summary.monthKey, livingExpense]
  );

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

  const filteredEntries = useMemo(() => {
    if (categoryFilter === 'all') return summary.entries;
    return summary.entries.filter((e) => e.item.category === categoryFilter);
  }, [summary.entries, categoryFilter]);

  const focusedEntry: ActiveDebtEntry | null = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    if (selectedItemId) {
      const found = filteredEntries.find((e) => e.item.id === selectedItemId);
      if (found) return found;
    }
    return filteredEntries[0];
  }, [filteredEntries, selectedItemId]);

  const sideCards: ActiveDebtEntry[] = useMemo(() => {
    if (filteredEntries.length === 0) return [];
    const others = focusedEntry
      ? filteredEntries.filter((e) => e.item.id !== focusedEntry.item.id)
      : filteredEntries;
    if (others.length >= 2) return others.slice(0, 2);
    if (others.length === 1 && focusedEntry) return [others[0], focusedEntry];
    return focusedEntry ? [focusedEntry] : [];
  }, [filteredEntries, focusedEntry]);

  // 7-day Upcoming Bill & Credit Card Alerts
  const upcomingAlerts = useMemo(
    () =>
      buildUpcomingBillAlerts(
        summary,
        creditCards,
        items,
        expenses,
        cardPayments,
        lang,
        7
      ),
    [summary, creditCards, items, expenses, cardPayments, lang]
  );

  // 6-month upcoming summaries for Fintech Analytics Chart & KPI Sparklines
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
        cardPayments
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
        cardPayments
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

  // 3-month upcoming comparison bars inside the Focus Panel
  const threeMonthBars = useMemo(() => {
    return sixMonthSummaries.slice(0, 3).map((s, offset) => ({
      monthKey: s.monthKey,
      label: formatThaiMonthShort(s.monthKey, lang),
      total: s.totalDebt,
      dsr: s.dsrPercent,
      isCurrent: offset === 0,
    }));
  }, [sixMonthSummaries, lang]);

  const maxThreeMonth = Math.max(...threeMonthBars.map((b) => b.total), 1000);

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

  // SVG Donut Gauge geometry (DSR %)
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dsrClamped = Math.min(100, Math.max(0, summary.dsrPercent));
  const strokeDashoffset = circumference - (dsrClamped / 100) * circumference;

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
    <div className="space-y-6 animate-panel-enter">
      {/* Row 1: Hero Title + Circular DSR Donut Gauge + 3 Big Tabular Metrics */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-6 sm:gap-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-white">
              {t(lang, 'heroTitle1')}
              <br />
              {t(lang, 'heroTitle2')}
            </h1>
            <div
              className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium ${verdictMeta.colorClass}`}
            >
              <VerdictIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{verdictCopy.label}</span>
            </div>

            {/* Live Actual vs Planned Budget Mode Switch */}
            <div className="mt-3">
              <div
                className="inline-flex items-center p-0.5 rounded-full bg-black/30 border border-white/12"
                role="group"
                aria-label={isEn ? 'Headroom calculation mode' : 'โหมดคำนวณเงินเหลือใช้'}
              >
                {(
                  [
                    { id: 'live', label: t(lang, 'modeLive') },
                    { id: 'planned', label: t(lang, 'modePlanned') },
                  ] as const
                ).map((modeOpt) => {
                  const active = headroomMode === modeOpt.id;
                  return (
                    <button
                      key={modeOpt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeHeadroomMode(modeOpt.id)}
                      className={`px-3 py-1 text-[11px] font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#FAF8EC] text-[#181816]'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {modeOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Circular SVG DSR Ring Gauge */}
          <div
            className="relative w-22 h-22 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center"
            title={
              activeIncome > 0
                ? `DSR ${summary.dsrPercent.toFixed(1)}% (Safe ≤ ${safeDsrLimit}%)`
                : isEn
                ? 'Set monthly income to calculate DSR'
                : 'ระบุรายได้เพื่อคำนวณ DSR'
            }
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="8"
              />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={verdictMeta.strokeColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={activeIncome > 0 ? strokeDashoffset : circumference}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-white leading-none">
                {activeIncome > 0 ? (
                  <AnimatedNumber
                    value={summary.dsrPercent}
                    formatter={(v) => `${Math.round(v)}%`}
                  />
                ) : (
                  '—'
                )}
              </span>
              <span className="text-[10px] text-white/55 mt-0.5">DSR</span>
            </div>
          </div>
        </div>

        {/* 3 Large Horizontal KPI Numbers with Micro-Sparklines & MoM Deltas */}
        <div className="grid grid-cols-3 gap-4 sm:gap-7 xl:gap-9">
          <div className="kpi-tile min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-white/60 truncate">{t(lang, 'headroomLabel')}</span>
              {activeIncome > 0 && (
                <MiniSparkline
                  values={headroomSpark}
                  strokeColor={summary.verdict === 'tight' ? '#FDA4AF' : '#6EE7B7'}
                  width={48}
                  height={16}
                  className="hidden sm:block"
                />
              )}
            </div>
            <div
              className={`mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none sensitive-value ${
                summary.verdict === 'tight' ? 'text-rose-300' : 'text-white'
              }`}
            >
              {activeIncome > 0 ? (
                <>
                  {summary.headroom < 0 ? '-' : ''}
                  <AnimatedNumber value={Math.abs(summary.headroom)} />
                  <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="mt-1 text-[11px] text-white/55 tabular-nums truncate sensitive-value">
              {headroomMode === 'live' && (summary.dailyOverspend > 0 || summary.cardSwipeDue > 0) ? (
                <span className="text-amber-200/90">
                  {summary.dailyOverspend > 0
                    ? `${isEn ? 'Overspend' : 'เกินงบ'} -${formatTHB(summary.dailyOverspend)}`
                    : ''}
                  {summary.dailyOverspend > 0 && summary.cardSwipeDue > 0 ? ' · ' : ''}
                  {summary.cardSwipeDue > 0
                    ? `${isEn ? 'Card bill' : 'รูดบัตร'} -${formatTHB(summary.cardSwipeDue)}`
                    : ''}
                </span>
              ) : headroomMode === 'planned' &&
                summary.liveHeadroom !== summary.plannedHeadroom ? (
                <span className="text-white/70">
                  {isEn
                    ? `Live actual: ${formatTHB(summary.liveHeadroom)}`
                    : `หักจ่ายจริงเหลือ ${formatTHB(summary.liveHeadroom)}`}
                </span>
              ) : activeIncome > 0 && headroomMoMDelta !== 0 ? (
                <span className={headroomMoMDelta > 0 ? 'text-emerald-300/90' : 'text-amber-300/90'}>
                  {headroomMoMDelta > 0 ? '↑ +' : '↓ -'}
                  {formatNumber(Math.abs(headroomMoMDelta))}฿{' '}
                  {isEn ? 'vs prev mo' : 'เทียบเดือนก่อน'}
                </span>
              ) : activeIncome > 0 && summary.safeExtraMonthly > 0 ? (
                isEn
                  ? `Safe +${formatTHB(summary.safeExtraMonthly)}/mo`
                  : `เพิ่มได้อีก ${formatTHB(summary.safeExtraMonthly)}/ด.`
              ) : isEn ? (
                `Safe ceiling ≤ ${safeDsrLimit}%`
              ) : (
                `เกณฑ์ปลอดภัย ≤ ${safeDsrLimit}%`
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowBudgetEditor((v) => !v)}
            className="kpi-tile text-left group cursor-pointer focus:outline-none min-w-0"
            title={isEn ? 'Edit income, living budget, and DSR limits' : 'คลิกเพื่อปรับรายได้ งบกินอยู่ และเพดานหนี้'}
          >
            <div className="text-xs text-white/60 inline-flex items-center gap-1 group-hover:text-white transition-colors">
              <span>{t(lang, 'incomeLabel')}</span>
              <Pencil className="w-3 h-3 opacity-60 group-hover:opacity-100" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-white sensitive-value">
              {activeIncome > 0 ? (
                <>
                  <AnimatedNumber value={activeIncome} />
                  <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
                </>
              ) : (
                <span className="text-white/40 text-xl sm:text-2xl">
                  {isEn ? 'Set up' : 'ตั้งค่า'}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] text-white/50 tabular-nums truncate sensitive-value">
              {headroomMode === 'live' && summary.dailyOverspend > 0
                ? isEn
                  ? `Living ${formatTHB(summary.effectiveLivingExpense)} (over +${formatTHB(summary.dailyOverspend)})`
                  : `กินอยู่จริง ${formatTHB(summary.effectiveLivingExpense)} (เกินงบ ${formatTHB(summary.dailyOverspend)})`
                : incomes.length > 1
                ? isEn
                  ? `${incomes.length} sources · Living ${formatTHB(livingExpense)}`
                  : `${incomes.length} แหล่ง · กินอยู่ ${formatTHB(livingExpense)}`
                : isEn
                ? `Living ${formatTHB(livingExpense)}`
                : `กินอยู่ ${formatTHB(livingExpense)}`}
            </div>
          </button>

          <div className="kpi-tile min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-white/60 truncate">{t(lang, 'debtLabel')}</span>
              <MiniSparkline
                values={debtSpark}
                strokeColor="#FAF8EC"
                width={48}
                height={16}
                className="hidden sm:block"
              />
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-white sensitive-value">
              <AnimatedNumber value={summary.totalDebt} />
              <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-white/55 tabular-nums truncate sensitive-value">
              {headroomMode === 'live' && summary.cardSwipeDue > 0 ? (
                <span>
                  {isEn
                    ? `Card swipes ${formatTHB(summary.cardSwipeDue)} · Unpaid ${formatTHB(summary.unpaidTotal)}`
                    : `รูดบัตรรอบนี้ ${formatTHB(summary.cardSwipeDue)} · ค้าง ${formatTHB(summary.unpaidTotal)}`}
                </span>
              ) : debtMoMDelta !== 0 ? (
                <span className={debtMoMDelta < 0 ? 'text-emerald-300/90' : 'text-amber-300/90'}>
                  {debtMoMDelta < 0 ? '↓ -' : '↑ +'}
                  {formatNumber(Math.abs(debtMoMDelta))}฿ · {t(lang, 'waitingPay')}{' '}
                  {formatTHB(summary.unpaidTotal)}
                </span>
              ) : (
                `${t(lang, 'waitingPay')} ${formatTHB(summary.unpaidTotal)}`
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Inline Income, Living Baseline & Custom DSR Ceilings Bar */}
      {(showBudgetEditor || activeIncome === 0) && (
        <div className="glass-panel rounded-2xl p-5 space-y-5 animate-panel-enter">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <label className="block">
              <span className="block text-xs text-white/65 mb-1.5">
                {isEn ? 'Primary Monthly Income (THB)' : 'รายได้หลักต่อเดือน (บาท)'}
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-white/50 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={incomeInput}
                  onChange={(e) => handleIncomeInput(e.target.value)}
                  placeholder={isEn ? 'e.g. 45000.00' : 'เช่น 45000.00'}
                  className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60 transition-colors"
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs text-white/65 mb-1.5">
                {isEn ? 'Essential Living Budget (THB)' : 'งบกินอยู่จำเป็น (บาท)'}
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-white/50 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={livingInput}
                  onChange={(e) => handleLivingInput(e.target.value)}
                  placeholder={isEn ? 'e.g. 12000.00' : 'เช่น 12000.00'}
                  className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60 transition-colors"
                />
              </div>
            </label>

            {/* Safe DSR Ceiling Slider */}
            <div className="block">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-white/65">{t(lang, 'safeCeiling')}</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-300">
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
                className="w-full accent-[#FAF8EC] cursor-pointer"
                aria-label={t(lang, 'safeCeiling')}
              />
            </div>

            {/* Caution/Max DSR Ceiling Slider */}
            <div className="block">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-white/65">{t(lang, 'cautionCeiling')}</span>
                <span className="font-mono tabular-nums font-semibold text-amber-300">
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

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenIncomeManager}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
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
                className="px-4 py-1.5 text-xs font-medium bg-[#FAF8EC] text-[#181816] rounded-full hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {t(lang, 'done')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 7-Day Upcoming Bills & Overdue Alerts Strip */}
      {upcomingAlerts.length > 0 && (
        <section
          aria-label={isEn ? 'Upcoming bills due within 7 days' : 'แจ้งเตือนบิลใกล้ครบกำหนด 7 วัน'}
          className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">
                {isEn ? 'Upcoming & Overdue Bills (7 Days)' : 'บิลครบกำหนดภายใน 7 วัน'}
              </h2>
              <span className="text-xs text-white/55 tabular-nums">
                · {upcomingAlerts.length} {isEn ? 'due' : 'รายการ'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenBillCalendar}
              className="text-xs font-medium text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
            >
              {isEn ? 'View Bill Calendar' : 'ดูปฏิทินบิลทั้งหมด'}
            </button>
          </div>

          <div className="divide-y divide-white/10">
            {upcomingAlerts.slice(0, 5).map((alert) => {
              const statusTone =
                alert.urgency === 'overdue'
                  ? 'text-rose-300'
                  : alert.urgency === 'today'
                  ? 'text-amber-300'
                  : 'text-white/70';

              const dueLabel =
                alert.urgency === 'overdue'
                  ? isEn
                    ? `Overdue ${Math.abs(alert.daysUntilDue)}d`
                    : `เกินกำหนด ${Math.abs(alert.daysUntilDue)} วัน`
                  : alert.urgency === 'today'
                  ? isEn
                    ? 'Due today'
                    : 'ครบกำหนดวันนี้'
                  : isEn
                  ? `Due in ${alert.daysUntilDue}d`
                  : `อีก ${alert.daysUntilDue} วัน`;

              return (
                <div
                  key={alert.id}
                  className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white truncate">
                        {alert.name}
                      </span>
                      <span className={`text-xs font-medium whitespace-nowrap ${statusTone}`}>
                        · {dueLabel}
                      </span>
                    </div>
                    <p className="text-xs text-white/50 tabular-nums mt-0.5">
                      {alert.subtitle} · {alert.dueDate}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-white sensitive-value">
                      {formatTHB(alert.amount)}
                    </span>
                    {alert.kind === 'debt' ? (
                      <button
                        type="button"
                        onClick={() => onTogglePaid(alert.sourceId)}
                        className="min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-full bg-[#FAF8EC] text-[#181816] hover:bg-white transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Mark Paid' : 'จ่ายแล้ว'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenCardManager}
                        className="min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-full bg-white/10 hover:bg-white/20 text-[#FAF8EC] border border-white/15 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isEn ? 'Pay Bill' : 'ชำระบิล'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Row 2: Category Filter Capsule Strip + Right Quick Action Circles */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-2 flex-wrap"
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
                onClick={() => {
                  setCategoryFilter(f.value);
                  setSelectedItemId(null);
                }}
                className={`px-4 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#FAF8EC] text-[#181816] shadow-sm'
                    : 'bg-white/[0.06] text-white/75 border border-white/15 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onOpenAdd(categoryFilter === 'all' ? 'fixed' : categoryFilter)}
            aria-label={t(lang, 'addItem')}
            title={t(lang, 'addItem')}
            className="w-9 h-9 rounded-full bg-[#FAF8EC] text-[#181816] hover:bg-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickExpense}
            className="px-3.5 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'quickLogExpense')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenExpenseManager}
            className="px-3.5 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] border border-white/15 rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEn ? 'Spend Log' : 'ดูรายจ่ายวัน'}</span>
            {expenseAnalytics.totalSpent > 0 && (
              <span
                className={`font-mono tabular-nums sensitive-value ${
                  expenseAnalytics.overBudgetAmount > 0
                    ? 'text-rose-300'
                    : expenseAnalytics.usedPercent >= 80
                    ? 'text-amber-300'
                    : 'text-[#FAF8EC]'
                }`}
              >
                {formatTHB(expenseAnalytics.totalSpent)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBillCalendar}
            className="px-3.5 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] border border-white/15 rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEn ? 'Bill Calendar' : 'ปฏิทินบิล'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCardManager}
            className="px-3.5 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] border border-white/15 rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isEn ? 'Cards' : 'บัตรเครดิต'}
              {creditCards.length > 0 ? ` (${creditCards.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowBudgetEditor((v) => !v)}
            className={`px-3.5 py-2 text-xs font-medium border rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              showBudgetEditor
                ? 'bg-white/15 text-white border-white/30'
                : 'text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] border-white/15'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            {t(lang, 'settingsBtn')}
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('simulator')}
            className="px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {t(lang, 'checkNewDebt')}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Row 3: Iconic Spatial Bento Grid (8-col Focus Panel + 4-col Stacked Glass & Ivory Cards) */}
      {summary.entries.length === 0 ? (
        <section className="glass-panel rounded-[26px] p-10 text-center space-y-4">
          <p className="text-base font-medium text-white">
            {t(lang, 'emptyMonthTitle')} ({formatThaiMonthShort(summary.monthKey, lang)})
          </p>
          <p className="text-sm text-white/60 max-w-md mx-auto leading-relaxed">
            {t(lang, 'emptyMonthDesc')}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAdd('installment')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FAF8EC] text-[#181816] rounded-full hover:bg-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t(lang, 'addFirstDebt')}
            </button>
            <button
              type="button"
              onClick={onOpenQuickExpense}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-full transition-colors cursor-pointer"
            >
              <ReceiptText className="w-4 h-4" aria-hidden="true" />
              {t(lang, 'quickLogExpense')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('backup')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white/80 hover:text-white bg-white/[0.06] hover:bg-white/12 border border-white/12 rounded-full transition-colors cursor-pointer"
            >
              <HardDrive className="w-4 h-4" aria-hidden="true" />
              {t(lang, 'backupAndExport')}
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-stagger-1">
          {/* Left Large Frosted Focus Card (8 cols) */}
          <SpotlightPanel className="lg:col-span-8 rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5">
            {focusedEntry ? (
              <>
                {/* Card Top Header */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {focusedEntry.item.imageUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImage({
                            url: focusedEntry.item.imageUrl!,
                            title: focusedEntry.item.name,
                          })
                        }
                        className="w-11 h-11 rounded-full overflow-hidden border border-white/25 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        title={isEn ? 'View attached image' : 'ดูรูปภาพแนบ'}
                      >
                        <img
                          src={focusedEntry.item.imageUrl}
                          alt={focusedEntry.item.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#FAF8EC] text-[#181816] flex items-center justify-center shrink-0">
                        {(() => {
                          const Icon = getCategoryIcon(focusedEntry.item.category);
                          return <Icon className="w-5 h-5" aria-hidden="true" />;
                        })()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-white truncate">
                        {focusedEntry.item.name}
                      </h2>
                      <div className="text-xs text-white/60 flex items-center gap-2 flex-wrap">
                        <span>{getCategoryLabel(focusedEntry.item.category, lang)}</span>
                        {focusedEntry.item.cardId && cardNameMap.get(focusedEntry.item.cardId) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FAF8EC]/85">
                              {cardNameMap.get(focusedEntry.item.cardId)}
                            </span>
                          </>
                        )}
                        {focusedEntry.item.category === 'installment' &&
                          focusedEntry.item.interestType &&
                          focusedEntry.item.interestType !== 'zero' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-300/90 font-mono">
                                {getInterestLabel(focusedEntry.item.interestType, lang)}{' '}
                                {focusedEntry.item.interestRate ?? 0}%
                              </span>
                            </>
                          )}
                        {focusedEntry.item.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[180px]">{focusedEntry.item.note}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Photo / Edit Buttons */}
                  <div className="flex items-center gap-2 shrink-0">
                    {focusedEntry.item.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImage({
                            url: focusedEntry.item.imageUrl!,
                            title: focusedEntry.item.name,
                          })
                        }
                        aria-label={isEn ? 'View image' : 'ดูรูปแนบ'}
                        className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditItem(focusedEntry.item)}
                      aria-label={`${isEn ? 'Edit' : 'แก้ไข'} ${focusedEntry.item.name}`}
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* 3 Frosted Inner Sub-Panels (Calendar · Plan/Interest · 3-Month Bar Trio) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Sub-panel 1: Payment Due Calendar */}
                  <div className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between">
                    <div className="text-xs font-medium text-white/75 mb-3">
                      {t(lang, 'dueCalendar')}
                    </div>
                    <div className="grid grid-cols-7 gap-y-1.5 text-center font-mono tabular-nums text-[11px]">
                      {Array.from({ length: daysInMonth }, (_, idx) => {
                        const day = idx + 1;
                        const dayEntries = dueDayMap.get(day);
                        const isFocusedDay = focusedEntry.item.dueDay === day;
                        const hasAnyDue = Boolean(dayEntries && dayEntries.length > 0);
                        return (
                          <button
                            key={day}
                            type="button"
                            disabled={!hasAnyDue}
                            onClick={() => {
                              if (dayEntries?.[0]) {
                                setSelectedItemId(dayEntries[0].item.id);
                              }
                            }}
                            className={`w-6 h-6 mx-auto rounded-full flex items-center justify-center transition-colors ${
                              isFocusedDay
                                ? 'bg-[#FAF8EC] text-[#181816] font-semibold cursor-pointer'
                                : hasAnyDue
                                ? 'bg-white/15 text-white hover:bg-white/25 cursor-pointer'
                                : 'text-white/45 cursor-default'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sub-panel 2: Debt Plan & Interest Detail */}
                  <div className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-medium text-white/75 mb-3">
                        {t(lang, 'debtPlan')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['fixed', 'installment', 'oneoff'] as DebtCategory[]).map((cat) => {
                          const isCurrent = focusedEntry.item.category === cat;
                          return (
                            <span
                              key={cat}
                              className={`px-3 py-1.5 rounded-full text-[11px] font-medium ${
                                isCurrent
                                  ? 'bg-[#FAF8EC] text-[#181816]'
                                  : 'border border-white/15 text-white/50'
                              }`}
                            >
                              {getCategoryLabel(cat, lang)}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-white/10">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono tabular-nums text-2xl font-semibold text-white sensitive-value">
                          {formatNumber(focusedEntry.item.amount)}
                          <sup className="text-xs font-normal text-white/70 ml-0.5">฿</sup>
                        </span>
                        <span className="text-xs text-white/55">{t(lang, 'perMonth')}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-white/55 sensitive-value">
                        {focusedEntry.item.category === 'installment' && focusedEntry.endMonth
                          ? isEn
                            ? `Paid off in ${formatThaiMonthShort(focusedEntry.endMonth, lang)}${
                                focusedEntry.totalInterest && focusedEntry.totalInterest > 0
                                  ? ` · Int. ${formatTHB(focusedEntry.totalInterest)}`
                                  : ''
                              }`
                            : `ผ่อนหมด ${formatThaiMonthShort(focusedEntry.endMonth, lang)}${
                                focusedEntry.totalInterest && focusedEntry.totalInterest > 0
                                  ? ` · ดอกเบี้ย ${formatTHB(focusedEntry.totalInterest)}`
                                  : ''
                              }`
                          : focusedEntry.item.category === 'fixed'
                          ? isEn
                            ? `${formatTHB(focusedEntry.item.amount * 12)} / year`
                            : `รวมปีละ ${formatTHB(focusedEntry.item.amount * 12)}`
                          : isEn
                          ? 'One-time charge for this month'
                          : 'จ่ายครั้งเดียวเฉพาะรอบเดือนนี้'}
                      </p>
                    </div>
                  </div>

                  {/* Sub-panel 3: Interactive 3-Month Burden Comparison Bars */}
                  <div className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-medium text-white/75">
                        {t(lang, 'threeMonthBurden')}
                      </span>
                      {hoveredThreeIdx !== null && threeMonthBars[hoveredThreeIdx] && (
                        <span className="text-[10px] font-mono tabular-nums text-[#FAF8EC] sensitive-value">
                          {formatTHB(threeMonthBars[hoveredThreeIdx].total)}
                        </span>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-3 gap-2 items-end h-28 pt-2"
                      onMouseLeave={() => setHoveredThreeIdx(null)}
                    >
                      {threeMonthBars.map((bar, idx) => {
                        const pct = Math.max(18, (bar.total / maxThreeMonth) * 100);
                        const isHovered = hoveredThreeIdx === idx;
                        const highlight = hoveredThreeIdx !== null ? isHovered : idx === 0;
                        return (
                          <button
                            key={bar.monthKey}
                            type="button"
                            onMouseEnter={() => setHoveredThreeIdx(idx)}
                            onClick={() => onSelectMonth(bar.monthKey)}
                            title={`${bar.label}: ${formatTHB(bar.total)}`}
                            className="flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer group focus:outline-none"
                          >
                            <span
                              className={`font-mono tabular-nums text-[10px] transition-colors sensitive-value ${
                                highlight ? 'text-white font-semibold' : 'text-white/60'
                              }`}
                            >
                              {bar.total >= 1000
                                ? `${(bar.total / 1000).toFixed(1)}k`
                                : formatNumber(bar.total)}
                            </span>
                            <div
                              style={{ height: `${pct}%`, animationDelay: `${idx * 45}ms` }}
                              className={`w-full rounded-xl animate-bar-rise transition-colors duration-150 ${
                                highlight
                                  ? 'bg-[#FAF8EC]'
                                  : idx === 1
                                  ? 'bg-white/25 group-hover:bg-white/40'
                                  : 'bg-white/15 group-hover:bg-white/30'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-2.5 text-center">
                      {threeMonthBars.map((bar, idx) => {
                        const isHovered = hoveredThreeIdx === idx;
                        const highlight = hoveredThreeIdx !== null ? isHovered : idx === 0;
                        return (
                          <button
                            key={bar.monthKey}
                            type="button"
                            onClick={() => onSelectMonth(bar.monthKey)}
                            className={`py-1 rounded-full text-[10px] font-medium truncate transition-colors cursor-pointer ${
                              highlight
                                ? 'bg-[#FAF8EC] text-[#181816]'
                                : 'border border-white/12 text-white/65 hover:text-white'
                            }`}
                          >
                            {bar.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Bottom 4-Metric Strip + Warm Ivory Check Action */}
                <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 sm:gap-7 flex-1">
                    <div>
                      <div className="text-[11px] text-white/55">{t(lang, 'dueDayLabel')}</div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-white">
                        {focusedEntry.item.dueDay ? (
                          <>
                            {focusedEntry.item.dueDay}
                            <span className="text-xs font-sans font-normal text-white/55 ml-1">
                              {t(lang, 'perMonth')}
                            </span>
                          </>
                        ) : (
                          t(lang, 'notSet')
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-white/55">
                        {t(lang, 'installmentProgress')}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-white">
                        {focusedEntry.item.category === 'installment' &&
                        focusedEntry.currentInstallment &&
                        focusedEntry.totalInstallments
                          ? `${focusedEntry.currentInstallment}/${focusedEntry.totalInstallments}`
                          : getCategoryLabel(focusedEntry.item.category, lang)}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-white/55">
                        {t(lang, 'remainingBalance')}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-white sensitive-value">
                        {focusedEntry.item.category === 'installment'
                          ? formatTHB(focusedEntry.remainingBalance ?? 0)
                          : formatTHB(focusedEntry.item.amount)}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-white/55">
                        {t(lang, 'statusThisMonth')}
                      </div>
                      <div
                        className={`mt-1 text-base font-semibold ${
                          focusedEntry.isPaid ? 'text-emerald-300' : 'text-white'
                        }`}
                      >
                        {focusedEntry.isPaid ? t(lang, 'paid') : t(lang, 'waitingPay')}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTogglePaid(focusedEntry.item.id)}
                    aria-label={
                      focusedEntry.isPaid
                        ? `${isEn ? 'Mark unpaid' : 'ยกเลิกจ่ายแล้ว'} ${focusedEntry.item.name}`
                        : `${isEn ? 'Mark paid' : 'ติ๊กจ่ายแล้ว'} ${focusedEntry.item.name}`
                    }
                    title={
                      focusedEntry.isPaid
                        ? isEn
                          ? 'Mark unpaid'
                          : 'ยกเลิกจ่ายแล้ว'
                        : isEn
                        ? 'Mark paid'
                        : 'ติ๊กจ่ายแล้ว'
                    }
                    className={`w-11 h-11 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                      focusedEntry.isPaid
                        ? 'bg-emerald-400 text-[#121210]'
                        : 'bg-[#FAF8EC] text-[#181816] hover:bg-white'
                    }`}
                  >
                    <Check className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-white/65">
                {isEn ? 'No items in this category' : 'ไม่มีรายการในหมวดหมู่นี้'}
              </div>
            )}
          </SpotlightPanel>

          {/* Right Stacked Cards (4 cols): Card 1 Smoked Glass + Card 2 Signature Warm Ivory */}
          <div className="lg:col-span-4 flex flex-col gap-5 justify-between">
            {sideCards.map((entry, idx) => {
              const isIvory = idx === 1;
              const Icon = getCategoryIcon(entry.item.category);
              const isSelected = focusedEntry?.item.id === entry.item.id;
              return (
                <article
                  key={`${entry.item.id}-${idx}`}
                  onClick={() => setSelectedItemId(entry.item.id)}
                  className={`flex-1 rounded-[26px] p-5 sm:p-6 flex flex-col justify-between card-lift cursor-pointer ${
                    isIvory
                      ? 'ivory-card'
                      : `glass-panel text-white ${isSelected ? 'ring-1 ring-[#FAF8EC]/50' : ''}`
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {entry.item.imageUrl ? (
                        <img
                          src={entry.item.imageUrl}
                          alt={entry.item.name}
                          className="w-10 h-10 rounded-full object-cover border border-black/15 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            isIvory
                              ? 'bg-[#181816]/10 text-[#181816]'
                              : 'bg-[#FAF8EC] text-[#181816]'
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-semibold truncate ${
                            isIvory ? 'text-[#181816]' : 'text-white'
                          }`}
                        >
                          {entry.item.name}
                        </h3>
                        <p
                          className={`text-xs truncate ${
                            isIvory ? 'text-[#57564F]' : 'text-white/60'
                          }`}
                        >
                          {entry.item.dueDay
                            ? isEn
                              ? `Due day ${entry.item.dueDay}`
                              : `ทุกวันที่ ${entry.item.dueDay}`
                            : getCategoryLabel(entry.item.category, lang)}
                          {entry.currentInstallment && entry.totalInstallments
                            ? isEn
                              ? ` · #${entry.currentInstallment}/${entry.totalInstallments}`
                              : ` · งวด ${entry.currentInstallment}/${entry.totalInstallments}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditItem(entry.item);
                      }}
                      aria-label={`${isEn ? 'Edit' : 'แก้ไข'} ${entry.item.name}`}
                      className={`w-9 h-9 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isIvory
                          ? 'border-[#181816]/20 text-[#181816] hover:bg-[#181816]/10'
                          : 'border-white/15 text-white/80 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-6 flex items-end justify-between gap-3">
                    <div>
                      <div
                        className={`text-[11px] ${
                          isIvory ? 'text-[#57564F]' : 'text-white/55'
                        }`}
                      >
                        {entry.isPaid
                          ? isEn
                            ? 'Paid this cycle'
                            : 'จ่ายรอบนี้แล้ว'
                          : isEn
                          ? 'Monthly amount'
                          : 'ยอดรอบเดือนนี้'}
                      </div>
                      <div
                        className={`mt-0.5 font-mono tabular-nums text-3xl font-semibold tracking-tight leading-none sensitive-value ${
                          isIvory ? 'text-[#181816]' : 'text-white'
                        }`}
                      >
                        {formatNumber(entry.item.amount)}
                        <sup
                          className={`text-xs font-normal ml-0.5 ${
                            isIvory ? 'text-[#57564F]' : 'text-white/65'
                          }`}
                        >
                          ฿
                        </sup>
                      </div>
                    </div>

                    {/* Signature Capsule Paid Toggle Switch (✕ | ✓) */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={entry.isPaid}
                      aria-label={
                        entry.isPaid
                          ? `${isEn ? 'Mark unpaid' : 'ยกเลิกจ่ายแล้ว'} ${entry.item.name}`
                          : `${isEn ? 'Mark paid' : 'ทำเครื่องหมายว่าจ่ายแล้ว'} ${entry.item.name}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePaid(entry.item.id);
                      }}
                      className={`p-1 rounded-full border inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                        isIvory
                          ? 'border-[#181816]/25 bg-[#181816]/[0.05]'
                          : 'border-white/20 bg-black/25'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                          !entry.isPaid
                            ? isIvory
                              ? 'bg-[#181816] text-[#FAF8EC]'
                              : 'bg-white/20 text-white'
                            : isIvory
                            ? 'text-[#181816]/40'
                            : 'text-white/35'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                          entry.isPaid
                            ? isIvory
                              ? 'bg-[#181816] text-[#FAF8EC]'
                              : 'bg-[#FAF8EC] text-[#181816]'
                            : isIvory
                            ? 'text-[#181816]/40'
                            : 'text-white/35'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}

            {summary.entries.length > 2 && (
              <button
                type="button"
                onClick={() => onNavigateTab('debts', categoryFilter)}
                className="text-xs text-white/70 hover:text-white inline-flex items-center justify-end gap-1.5 transition-colors cursor-pointer px-1"
              >
                <span>
                  {t(lang, 'viewAllItems')} ({summary.entries.length})
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Row 4: Interactive 6-Month Fintech Analytics Chart */}
      <FintechAnalyticsChart
        lang={lang}
        activeMonth={summary.monthKey}
        summaries={sixMonthSummaries}
        safeDsrLimit={safeDsrLimit}
        cautionDsrLimit={cautionDsrLimit}
        onSelectMonth={onSelectMonth}
        onOpenTimeline={() => onNavigateTab('timeline')}
      />

      {/* Row 5: Financial Progress Dashboard (Cashflow · Debt Payoff · Savings Goals) */}
      <ProgressDashboardSection
        lang={lang}
        summary={summary}
        items={items}
        goals={goals}
        creditCards={creditCards}
        expenses={expenses}
        livingExpense={livingExpense}
        onEditItem={onEditItem}
        onOpenAddDebt={onOpenAdd}
        onOpenCardManager={onOpenCardManager}
        onQuickAddSavings={onQuickAddSavings}
        onNavigateTab={onNavigateTab}
      />

      {/* Image Lightbox */}
      {previewImage && (
        <ModalPortal onClose={() => setPreviewImage(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setPreviewImage(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative max-w-lg w-full glass-window rounded-[24px] p-3 space-y-2 animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-sm font-medium text-white truncate">{previewImage.title}</span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  aria-label={lang === 'en' ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="w-full max-h-[70vh] object-contain rounded-2xl bg-black/40"
              />
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
