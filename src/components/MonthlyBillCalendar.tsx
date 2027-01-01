import { useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Landmark,
  Plus,
  Receipt,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import {
  ActiveDebtEntry,
  AppLanguage,
  CardPaymentRecord,
  CreditCardItem,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  InstallmentLoanLine,
  LoanPaymentRecord,
  MonthSummary,
  ReceivableItem,
  UpcomingBillAlert,
} from '../types/debt';
import { downloadIcsFile } from '../utils/backupExport';
import {
  addMonths,
  buildMonthlyBillsIcs,
  buildUpcomingBillAlerts,
  formatNumber,
  formatTHB,
  formatThaiMonthFull,
  getCardTypeLabel,
  getCategoryLabel,
  getCreditCardUsage,
  getEffectiveItemAmountInMonth,
  getExpenseCategoryLabel,
  getLoanLineUsage,
  getLoanTypeLabel,
  getTodayDateKey,
  parseMonthKey,
} from '../utils/debtMath';
import { SpotlightPanel } from './FintechPrimitives';

interface MonthlyBillCalendarProps {
  lang: AppLanguage;
  activeMonth: string;
  summary: MonthSummary;
  items?: DebtItem[];
  creditCards: CreditCardItem[];
  cardPayments?: CardPaymentRecord[];
  loanLines?: InstallmentLoanLine[];
  loanPayments?: LoanPaymentRecord[];
  receivables?: ReceivableItem[];
  expenses: DailyExpenseItem[];
  onSelectMonth: (monthKey: string) => void;
  onTogglePaid: (itemId: string) => void;
  onOpenAddDebt: (defaultCategory?: DebtCategory) => void;
  onQuickLogExpenseForDate: (dateKey: string) => void;
  onQuickPayAlert?: (alert: UpcomingBillAlert) => void;
}

const WEEKDAYS_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface DayBucket {
  day: number;
  dateKey: string;
  debts: ActiveDebtEntry[];
  cardStatements: CreditCardItem[];
  cardDues: CreditCardItem[];
  loanStatements: InstallmentLoanLine[];
  loanDues: InstallmentLoanLine[];
  expenses: DailyExpenseItem[];
  debtTotal: number;
  expenseTotal: number;
  hasUnpaidDebt: boolean;
}

export function MonthlyBillCalendar({
  lang,
  activeMonth,
  summary,
  items = [],
  creditCards,
  cardPayments = [],
  loanLines = [],
  loanPayments = [],
  receivables = [],
  expenses,
  onSelectMonth,
  onTogglePaid,
  onOpenAddDebt,
  onQuickLogExpenseForDate,
  onQuickPayAlert,
}: MonthlyBillCalendarProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();
  const todayMonth = todayKey.slice(0, 7);
  const todayDay = Number(todayKey.slice(8, 10)) || 1;

  const { year, month } = parseMonthKey(activeMonth);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();

  const [selectedDayRaw, setSelectedDayRaw] = useState<number>(() =>
    activeMonth === todayMonth ? todayDay : 1
  );
  const [icsNotice, setIcsNotice] = useState<string | null>(null);

  const selectedDay = Math.min(daysInMonth, Math.max(1, selectedDayRaw));

  const dayBuckets = useMemo(() => {
    const map = new Map<number, DayBucket>();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${activeMonth}-${String(d).padStart(2, '0')}`;
      map.set(d, {
        day: d,
        dateKey,
        debts: [],
        cardStatements: [],
        cardDues: [],
        loanStatements: [],
        loanDues: [],
        expenses: [],
        debtTotal: 0,
        expenseTotal: 0,
        hasUnpaidDebt: false,
      });
    }

    for (const entry of summary.entries) {
      const day = Math.min(daysInMonth, Math.max(1, entry.item.dueDay ?? 1));
      const bucket = map.get(day);
      if (!bucket) continue;
      bucket.debts.push(entry);
      bucket.debtTotal += getEffectiveItemAmountInMonth(entry.item, activeMonth);
      if (!entry.isPaid) bucket.hasUnpaidDebt = true;
    }

    for (const card of creditCards) {
      const stmtDay = Math.min(daysInMonth, Math.max(1, card.statementDay));
      const dueDay = Math.min(daysInMonth, Math.max(1, card.dueDay));
      map.get(stmtDay)?.cardStatements.push(card);
      map.get(dueDay)?.cardDues.push(card);
    }

    for (const loan of loanLines) {
      if (loan.statementDay) {
        const stmtDay = Math.min(daysInMonth, Math.max(1, loan.statementDay));
        map.get(stmtDay)?.loanStatements.push(loan);
      }
      const dueDay = Math.min(daysInMonth, Math.max(1, loan.dueDay));
      map.get(dueDay)?.loanDues.push(loan);
    }

    for (const exp of expenses) {
      if (!exp.date.startsWith(activeMonth)) continue;
      const d = Number(exp.date.slice(8, 10));
      const bucket = map.get(d);
      if (!bucket) continue;
      bucket.expenses.push(exp);
      bucket.expenseTotal += exp.amount;
    }

    return map;
  }, [activeMonth, daysInMonth, summary.entries, creditCards, loanLines, expenses]);

  // Unified card & installment loan alerts from due date through 7 days AFTER due date (0..7 days post-due)
  const urgentCardAlerts = useMemo(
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

  const selectedBucket = dayBuckets.get(selectedDay);
  const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_TH;

  const handleExportIcs = () => {
    const ics = buildMonthlyBillsIcs(activeMonth, summary.entries, creditCards, lang, loanLines);
    const filename = downloadIcsFile(activeMonth, ics);
    setIcsNotice(
      isEn
        ? `Exported ${filename} — import into Google or Apple Calendar.`
        : `ส่งออกไฟล์ ${filename} แล้ว นำเข้า Google / Apple Calendar ได้ทันที`
    );
    window.setTimeout(() => setIcsNotice(null), 5000);
  };

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Top Calendar Toolbar + Due-Soon Alert Strip */}
      <SpotlightPanel className="rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12 rounded-full p-0.5">
              <button
                type="button"
                onClick={() => onSelectMonth(addMonths(activeMonth, -1))}
                aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                className="p-1.5 text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-3 text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                {formatThaiMonthFull(activeMonth, lang)}
              </span>
              <button
                type="button"
                onClick={() => onSelectMonth(addMonths(activeMonth, 1))}
                aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                className="p-1.5 text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-3 text-xs text-slate-600 dark:text-white/60">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-300" aria-hidden="true" />
                {isEn ? 'Bill unpaid' : 'บิลรอจ่าย'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                {isEn ? 'Paid' : 'จ่ายแล้ว'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-300" aria-hidden="true" />
                {isEn ? 'Card / Loan cycle' : 'รอบบัตร / สินเชื่อ'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportIcs}
              disabled={
                summary.entries.length === 0 && creditCards.length === 0 && loanLines.length === 0
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {isEn ? 'Export Calendar (.ics)' : 'ส่งออกปฏิทิน (.ics)'}
            </button>
          </div>
        </div>

        {icsNotice && (
          <div className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 rounded-xl px-4 py-2">
            {icsNotice}
          </div>
        )}

        {/* Unified Card, Loan & Scheduled Bill Post-Due Alert Strip (0–7 days after due date) */}
        {urgentCardAlerts.length > 0 && (
          <div className="glass-subpanel rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                <span className="font-medium">
                  {isEn
                    ? `${urgentCardAlerts.length} bill(s) due (0–7d after due)`
                    : `มีบิลต้องชำระ ${urgentCardAlerts.length} รายการ (หลังครบกำหนดไม่เกิน 7 วัน)`}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-white/50 hidden sm:inline">
                {isEn ? 'Click a name to inspect date, or Pay directly' : 'กดชื่อเพื่อดูวันในปฏิทิน หรือกดชำระบิลได้ทันที'}
              </span>
            </div>

            <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] border-t border-slate-900/[0.08] dark:border-white/[0.08]">
              {urgentCardAlerts.slice(0, 5).map((alert) => {
                const daysPast = Math.abs(alert.daysUntilDue);
                const alertMonth = alert.dueDate.slice(0, 7);
                const alertDay = Number(alert.dueDate.slice(8, 10)) || 1;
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
                    className="py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (alertMonth !== activeMonth) {
                          onSelectMonth(alertMonth);
                        }
                        setSelectedDayRaw(alertDay);
                      }}
                      className="min-w-0 flex-1 text-left flex items-center gap-2 hover:opacity-85 transition-opacity cursor-pointer"
                    >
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
                      <span className="text-[11px] text-slate-500 dark:text-white/45 hidden md:inline truncate">
                        · {alert.subtitle} · {alert.dueDate}
                      </span>
                      <span className={`text-[11px] font-medium whitespace-nowrap ${statusTone}`}>
                        · {dueLabel}
                      </span>
                    </button>

                    <div className="flex items-center gap-2.5 shrink-0 ml-auto">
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
                          if (alertMonth !== activeMonth) {
                            onSelectMonth(alertMonth);
                          }
                          setSelectedDayRaw(alertDay);
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isEn ? 'Pay' : 'ชำระบิล'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </SpotlightPanel>

      {/* Main Split: 7-Column Full Calendar Grid (8 cols) + Selected Day Inspector (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-8 glass-panel rounded-[28px] p-4 sm:p-6">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 text-center">
            {weekdays.map((w) => (
              <div key={w} className="text-[11px] font-medium text-slate-500 dark:text-white/45 py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Month Day Cells */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: firstWeekday }, (_, idx) => (
              <div key={`pad-${idx}`} className="min-h-[72px] sm:min-h-[92px]" />
            ))}

            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const bucket = dayBuckets.get(day);
              const isSelected = selectedDay === day;
              const isToday = activeMonth === todayMonth && day === todayDay;
              const hasActivity = Boolean(
                bucket &&
                  (bucket.debts.length > 0 ||
                    bucket.cardDues.length > 0 ||
                    bucket.cardStatements.length > 0 ||
                    bucket.loanDues.length > 0 ||
                    bucket.loanStatements.length > 0 ||
                    bucket.expenses.length > 0)
              );

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDayRaw(day)}
                  className={`min-h-[72px] sm:min-h-[92px] rounded-2xl p-2 text-left flex flex-col justify-between border transition-all cursor-pointer focus:outline-none ${
                    isSelected
                      ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC] shadow-md'
                      : isToday
                      ? 'bg-sky-500/12 dark:bg-white/[0.11] text-slate-900 dark:text-white border-sky-500/50 dark:border-[#FAF8EC]/45'
                      : hasActivity
                      ? 'bg-white/70 dark:bg-white/[0.045] text-slate-900 dark:text-white border-slate-900/10 dark:border-white/10 hover:bg-sky-500/[0.08] dark:hover:bg-white/[0.09]'
                      : 'bg-white/60 dark:bg-black/20 text-slate-500 dark:text-white/55 border-slate-900/[0.07] dark:border-white/[0.05] hover:bg-white/85 dark:hover:bg-white/[0.05] hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        isSelected
                          ? 'text-white dark:text-[#181816]'
                          : isToday
                          ? 'text-sky-700 dark:text-[#FAF8EC]'
                          : 'text-current'
                      }`}
                    >
                      {day}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {bucket?.hasUnpaidDebt && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-amber-300 dark:bg-amber-600' : 'bg-amber-500 dark:bg-amber-300'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      {bucket && bucket.debts.some((d) => d.isPaid) && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-emerald-300 dark:bg-emerald-700' : 'bg-emerald-500 dark:bg-emerald-400'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      {bucket &&
                        (bucket.cardDues.length > 0 ||
                          bucket.cardStatements.length > 0 ||
                          bucket.loanDues.length > 0 ||
                          bucket.loanStatements.length > 0) && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-sky-300 dark:bg-sky-700' : 'bg-sky-500 dark:bg-sky-300'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                    </div>
                  </div>

                  {/* Compact Day Totals */}
                  <div className="space-y-0.5 w-full mt-1 overflow-hidden">
                    {bucket && bucket.debtTotal > 0 && (
                      <div
                        className={`text-[10px] font-mono tabular-nums truncate font-medium sensitive-value ${
                          isSelected
                            ? 'text-white dark:text-[#181816]'
                            : bucket.hasUnpaidDebt
                            ? 'text-sky-700 dark:text-[#FAF8EC]'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {formatNumber(bucket.debtTotal)}฿
                      </div>
                    )}
                    {bucket && bucket.expenseTotal > 0 && (
                      <div
                        className={`text-[10px] font-mono tabular-nums truncate sensitive-value ${
                          isSelected ? 'text-white/75 dark:text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                        }`}
                      >
                        -{formatNumber(bucket.expenseTotal)}฿
                      </div>
                    )}
                    {bucket &&
                      bucket.debtTotal === 0 &&
                      bucket.expenseTotal === 0 &&
                      (bucket.cardDues.length > 0 || bucket.loanDues.length > 0) && (
                        <div
                          className={`text-[10px] truncate ${
                            isSelected ? 'text-white/75 dark:text-[#57564F]' : 'text-sky-700 dark:text-sky-300/85'
                          }`}
                        >
                          {bucket.cardDues.length > 0 && bucket.loanDues.length > 0
                            ? isEn
                              ? 'Card & loan'
                              : 'จ่ายบัตร/สินเชื่อ'
                            : bucket.loanDues.length > 0
                            ? isEn
                              ? 'Loan due'
                              : 'จ่ายสินเชื่อ'
                            : isEn
                            ? 'Card due'
                            : 'จ่ายบัตร'}
                        </div>
                      )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Side Selected Day Inspector */}
        <section className="xl:col-span-4 glass-panel rounded-[28px] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-900/10 dark:border-white/10">
            <div>
              <div className="text-xs text-slate-500 dark:text-white/55">
                {isEn ? 'Selected Date' : 'รายละเอียดวันที่เลือก'}
              </div>
              <h3 className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white">
                {isEn
                  ? `${formatThaiMonthFull(activeMonth, lang)} ${selectedDay}`
                  : `วันที่ ${selectedDay} ${formatThaiMonthFull(activeMonth, lang)}`}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                selectedBucket && onQuickLogExpenseForDate(selectedBucket.dateKey)
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {isEn ? 'Log Spend' : 'จดรายจ่าย'}
            </button>
          </div>

          {selectedBucket && (
            <div className="space-y-4">
              {/* Scheduled Debt Bills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-white/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    {isEn ? 'Scheduled Bills' : 'บิลหนี้ครบกำหนด'}
                  </span>
                  <span className="font-mono tabular-nums sensitive-value">
                    {formatTHB(selectedBucket.debtTotal)}
                  </span>
                </div>

                {selectedBucket.debts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-white/45 py-1">
                    {isEn ? 'No debt bills due on this day.' : 'ไม่มีบิลหนี้ครบกำหนดในวันนี้'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedBucket.debts.map((entry) => {
                      const effectiveAmount = getEffectiveItemAmountInMonth(
                        entry.item,
                        activeMonth
                      );
                      const isStandaloneUnpaid =
                        !entry.isPaid && !entry.item.cardId && !entry.item.loanLineId;

                      return (
                        <div
                          key={entry.item.id}
                          className="glass-subpanel rounded-2xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {entry.item.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-white/55">
                              {getCategoryLabel(entry.item.category, lang)} ·{' '}
                              <span className="font-mono tabular-nums text-slate-700 dark:text-white/80 sensitive-value">
                                {formatTHB(effectiveAmount)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isStandaloneUnpaid && onQuickPayAlert) {
                                onQuickPayAlert({
                                  id: `debt-${entry.item.id}-${activeMonth}`,
                                  kind: 'debt',
                                  sourceId: entry.item.id,
                                  monthKey: activeMonth,
                                  name: entry.item.name,
                                  subtitle: getCategoryLabel(entry.item.category, lang),
                                  dueDate: selectedBucket.dateKey,
                                  daysUntilDue: 0,
                                  amount: effectiveAmount,
                                  urgency: 'soon',
                                });
                                return;
                              }
                              onTogglePaid(entry.item.id);
                            }}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                              entry.isPaid
                                ? 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                : 'bg-slate-900/[0.08] dark:bg-white/12 text-slate-900 dark:text-white hover:bg-slate-900 hover:text-white dark:hover:bg-[#FAF8EC] dark:hover:text-[#181816]'
                            }`}
                          >
                            {entry.isPaid && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                            {entry.isPaid
                              ? isEn
                                ? 'Paid'
                                : 'จ่ายแล้ว'
                              : isStandaloneUnpaid && onQuickPayAlert
                              ? isEn
                                ? 'Pay'
                                : 'ชำระบิล'
                              : isEn
                              ? 'Mark Paid'
                              : 'ติ๊กจ่าย'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Credit Card Statement / Due Dates */}
              {(selectedBucket.cardStatements.length > 0 ||
                selectedBucket.cardDues.length > 0) && (
                <div className="space-y-2 pt-3 border-t border-slate-900/10 dark:border-white/10">
                  <div className="text-xs text-slate-600 dark:text-white/60 inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
                    {isEn ? 'Credit Card Dates' : 'รอบบัญชีบัตรเครดิต'}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {selectedBucket.cardStatements.map((c) => (
                      <div
                        key={`stmt-${c.id}`}
                        className="glass-subpanel rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-800 dark:text-white/85 truncate">{c.name}</span>
                        <span className="text-sky-700 dark:text-sky-300 shrink-0">
                          {isEn ? 'Statement close' : 'วันสรุปยอด'}
                        </span>
                      </div>
                    ))}
                    {selectedBucket.cardDues.map((c) => {
                      const usage = getCreditCardUsage(
                        c,
                        items,
                        activeMonth,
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
                      const isSettled = dueAmount <= 0;

                      return (
                        <div
                          key={`due-${c.id}`}
                          className="glass-subpanel rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-slate-900 dark:text-white font-medium truncate">
                              {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-white/50">
                              {isEn ? 'Payment due' : 'วันครบกำหนดจ่าย'}
                              {!isSettled && (
                                <>
                                  {' · '}
                                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 font-semibold sensitive-value">
                                    {formatTHB(dueAmount)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {isSettled ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              {isEn ? 'Settled' : 'จ่ายแล้ว'}
                            </span>
                          ) : onQuickPayAlert ? (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickPayAlert({
                                  id: `card-${c.id}-${activeMonth}`,
                                  kind: 'card',
                                  sourceId: c.id,
                                  monthKey: activeMonth,
                                  name: c.name,
                                  subtitle: getCardTypeLabel(c.cardType ?? 'credit', lang),
                                  dueDate: selectedBucket.dateKey,
                                  daysUntilDue: 0,
                                  amount: dueAmount,
                                  urgency: 'soon',
                                })
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                            >
                              {isEn ? 'Pay' : 'ชำระบิล'}
                            </button>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300 shrink-0">
                              {isEn ? 'Due' : 'รอชำระ'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Installment Loan Statement / Due Dates */}
              {(selectedBucket.loanStatements.length > 0 ||
                selectedBucket.loanDues.length > 0) && (
                <div className="space-y-2 pt-3 border-t border-slate-900/10 dark:border-white/10">
                  <div className="text-xs text-slate-600 dark:text-white/60 inline-flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
                    {isEn ? 'Installment Loan Dates' : 'รอบบัญชีสินเชื่อผ่อน'}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {selectedBucket.loanStatements.map((loan) => (
                      <div
                        key={`loan-stmt-${loan.id}`}
                        className="glass-subpanel rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-800 dark:text-white/85 truncate">
                          {loan.name}
                        </span>
                        <span className="text-sky-700 dark:text-sky-300 shrink-0">
                          {isEn ? 'Statement close' : 'วันสรุปยอด'}
                        </span>
                      </div>
                    ))}
                    {selectedBucket.loanDues.map((loan) => {
                      const usage = getLoanLineUsage(loan, items, activeMonth, loanPayments);
                      const dueAmount =
                        usage.thisMonthDue > 0
                          ? usage.thisMonthDue
                          : usage.thisMonthScheduled === 0 && usage.thisMonthPaid === 0
                          ? usage.initialUsed
                          : 0;
                      const isSettled = dueAmount <= 0;

                      return (
                        <div
                          key={`loan-due-${loan.id}`}
                          className="glass-subpanel rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-slate-900 dark:text-white font-medium truncate">
                              {loan.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-white/50">
                              {isEn ? 'Payment due' : 'วันครบกำหนดจ่าย'}
                              {!isSettled && (
                                <>
                                  {' · '}
                                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 font-semibold sensitive-value">
                                    {formatTHB(dueAmount)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {isSettled ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              {isEn ? 'Settled' : 'จ่ายแล้ว'}
                            </span>
                          ) : onQuickPayAlert ? (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickPayAlert({
                                  id: `loan-${loan.id}-${activeMonth}`,
                                  kind: 'loan',
                                  sourceId: loan.id,
                                  monthKey: activeMonth,
                                  name: loan.name,
                                  subtitle: getLoanTypeLabel(loan.loanType, lang),
                                  dueDate: selectedBucket.dateKey,
                                  daysUntilDue: 0,
                                  amount: dueAmount,
                                  urgency: 'soon',
                                })
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                            >
                              {isEn ? 'Pay' : 'ชำระบิล'}
                            </button>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300 shrink-0">
                              {isEn ? 'Due' : 'รอชำระ'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Daily Expenses on Selected Date */}
              <div className="space-y-2 pt-3 border-t border-slate-900/10 dark:border-white/10">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-white/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                    {isEn ? 'Daily Spending' : 'รายจ่ายประจำวัน'}
                  </span>
                  <span className="font-mono tabular-nums sensitive-value">
                    {formatTHB(selectedBucket.expenseTotal)}
                  </span>
                </div>

                {selectedBucket.expenses.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-white/45 py-1">
                    {isEn ? 'No daily spending logged on this day.' : 'ยังไม่มีรายจ่ายที่จดไว้ในวันนี้'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedBucket.expenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="glass-subpanel rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-900 dark:text-white font-medium truncate">{exp.title}</div>
                          <div className="text-slate-500 dark:text-white/50">
                            {getExpenseCategoryLabel(exp.category, lang)}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold shrink-0 sensitive-value">
                          -{formatTHB(exp.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenAddDebt('fixed')}
                  className="text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
                >
                  {isEn ? '+ Add scheduled bill' : '+ เพิ่มบิลหนี้ใหม่'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
