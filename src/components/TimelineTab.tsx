import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  TrendingDown,
} from 'lucide-react';
import {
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
import {
  addMonths,
  buildInstallmentAmortization,
  formatTHB,
  formatThaiMonthShort,
  getInstallmentMetrics,
  monthDiff,
  roundCurrency,
} from '../utils/debtMath';
import {
  getInterestRateLabel,
  InstallmentAmortizationDetail,
} from './InstallmentAmortizationPanel';
import { MonthlyBillCalendar } from './MonthlyBillCalendar';
import { PayoffOptimizerPanel } from './PayoffOptimizerPanel';

export type TimelineSubView = 'schedule' | 'calendar' | 'optimizer';

interface TimelineTabProps {
  lang: AppLanguage;
  subView: TimelineSubView;
  onSubViewChange: (next: TimelineSubView) => void;
  summaries: MonthSummary[];
  activeSummary: MonthSummary;
  items: DebtItem[];
  creditCards: CreditCardItem[];
  cardPayments?: CardPaymentRecord[];
  loanLines?: InstallmentLoanLine[];
  loanPayments?: LoanPaymentRecord[];
  receivables?: ReceivableItem[];
  expenses: DailyExpenseItem[];
  activeMonth: string;
  safeDsrLimit: number;
  monthlyHeadroom: number;
  onSelectMonth: (monthKey: string) => void;
  onTogglePaid: (itemId: string) => void;
  onInspectMonthLedger: (monthKey: string) => void;
  onOpenAddDebt: (defaultCategory?: DebtCategory) => void;
  onQuickLogExpenseForDate: (dateKey: string) => void;
  onQuickPayAlert?: (alert: UpcomingBillAlert) => void;
}

export function TimelineTab({
  lang,
  subView,
  onSubViewChange,
  summaries,
  activeSummary,
  items,
  creditCards,
  cardPayments = [],
  loanLines = [],
  loanPayments = [],
  receivables = [],
  expenses,
  activeMonth,
  safeDsrLimit,
  monthlyHeadroom,
  onSelectMonth,
  onTogglePaid,
  onInspectMonthLedger,
  onOpenAddDebt,
  onQuickLogExpenseForDate,
  onQuickPayAlert,
}: TimelineTabProps) {
  const isEn = lang === 'en';

  const selectedSummary =
    summaries.find((s) => s.monthKey === activeMonth) ?? summaries[0];
  const baselineIncome = selectedSummary?.totalIncome ?? 0;

  const maxDebt = Math.max(
    ...summaries.map((s) => s.totalDebt),
    baselineIncome > 0 ? baselineIncome * Math.max(0.45, safeDsrLimit / 100 + 0.1) : 0,
    1000
  );
  const safeLineBottomPct =
    baselineIncome > 0
      ? Math.min(92, ((baselineIncome * (safeDsrLimit / 100)) / maxDebt) * 100)
      : null;

  const payoffSchedule = useMemo(() => {
    return items
      .filter((i) => i.category === 'installment')
      .map((item) => {
        const m = getInstallmentMetrics(item);
        const schedule = buildInstallmentAmortization(item, activeMonth);
        const monthsUntilFree = monthDiff(activeMonth, m.endMonth) + 1;
        return {
          item,
          schedule,
          endMonth: m.endMonth,
          freeMonth: addMonths(m.endMonth, 1),
          remainingCount: schedule.remainingCount,
          remainingBalance: m.remainingBalance,
          total: m.total,
          paidCount: schedule.paidCount,
          monthsUntilFree,
        };
      })
      .filter((p) => p.remainingCount > 0)
      .sort((a, b) => a.endMonth.localeCompare(b.endMonth));
  }, [items, activeMonth]);

  const masterTotals = useMemo(() => {
    let monthlyPayment = 0;
    let monthlyPrincipal = 0;
    let monthlyInterest = 0;
    let remainingPrincipal = 0;
    for (const row of payoffSchedule) {
      monthlyPayment = roundCurrency(monthlyPayment + row.item.amount);
      monthlyPrincipal = roundCurrency(monthlyPrincipal + row.schedule.currentMonthPrincipal);
      monthlyInterest = roundCurrency(monthlyInterest + row.schedule.currentMonthInterest);
      remainingPrincipal = roundCurrency(remainingPrincipal + row.schedule.remainingPrincipal);
    }
    return { monthlyPayment, monthlyPrincipal, monthlyInterest, remainingPrincipal };
  }, [payoffSchedule]);

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(
    () => payoffSchedule[0]?.item.id ?? ''
  );

  useEffect(() => {
    if (payoffSchedule.length === 0) {
      if (selectedScheduleId) setSelectedScheduleId('');
      return;
    }
    if (!payoffSchedule.some((p) => p.item.id === selectedScheduleId)) {
      setSelectedScheduleId(payoffSchedule[0].item.id);
    }
  }, [payoffSchedule, selectedScheduleId]);

  const selectedScheduleEntry = useMemo(
    () => payoffSchedule.find((p) => p.item.id === selectedScheduleId) ?? payoffSchedule[0] ?? null,
    [payoffSchedule, selectedScheduleId]
  );

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* In-Tab Segmented Switch: 12-Month Timeline | Full Monthly Bill Calendar | Payoff Optimizer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/10"
          role="tablist"
          aria-label={isEn ? 'Timeline mode' : 'โหมดไทม์ไลน์'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'schedule'}
            onClick={() => onSubViewChange('schedule')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'schedule'
                ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] shadow-xs'
                : 'text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? '12-Month Timeline' : 'ไทม์ไลน์ 12 เดือน'}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'calendar'}
            onClick={() => onSubViewChange('calendar')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'calendar'
                ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] shadow-xs'
                : 'text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Monthly Bill Calendar' : 'ปฏิทินบิลรายเดือน'}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'optimizer'}
            onClick={() => onSubViewChange('optimizer')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'optimizer'
                ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] shadow-xs'
                : 'text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Payoff Optimizer' : 'วางแผนโปะหนี้ไว'}
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-white/55 font-mono tabular-nums">
          {payoffSchedule.length} {isEn ? 'active installments' : 'รายการหนี้ผ่อนที่ยังเหลือ'}
        </div>
      </div>

      {subView === 'calendar' ? (
        <MonthlyBillCalendar
          lang={lang}
          activeMonth={activeMonth}
          summary={activeSummary}
          items={items}
          creditCards={creditCards}
          cardPayments={cardPayments}
          loanLines={loanLines}
          loanPayments={loanPayments}
          receivables={receivables}
          expenses={expenses}
          onSelectMonth={onSelectMonth}
          onTogglePaid={onTogglePaid}
          onOpenAddDebt={onOpenAddDebt}
          onQuickLogExpenseForDate={onQuickLogExpenseForDate}
          onQuickPayAlert={onQuickPayAlert}
        />
      ) : subView === 'optimizer' ? (
        <PayoffOptimizerPanel
          lang={lang}
          items={items}
          activeMonth={activeMonth}
          monthlyHeadroom={monthlyHeadroom}
          onOpenAddDebt={onOpenAddDebt}
        />
      ) : (
        <>
          {/* 12-Month Frosted Glass Bar Chart */}
          <section className="glass-panel rounded-[28px] p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                  {isEn ? '12-Month Debt Timeline' : 'ไทม์ไลน์ภาระหนี้ 12 เดือนข้างหน้า'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 mt-0.5">
                  {isEn
                    ? 'Select any month to inspect upcoming obligations and see when installments end.'
                    : 'กดเลือกแต่ละเดือนเพื่อดูยอดจ่ายและจังหวะที่หนี้ผ่อนหมดลง'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-[#FAF8EC] inline-block" aria-hidden="true" />
                  {isEn ? 'Selected' : 'เดือนที่เลือก'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/55 dark:bg-white/35 inline-block" aria-hidden="true" />
                  {isEn ? 'Installments' : 'หนี้ผ่อน'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-white/18 inline-block" aria-hidden="true" />
                  {isEn ? 'Fixed' : 'Fix รายเดือน'}
                </span>
                {baselineIncome > 0 && (
                  <span className="font-mono tabular-nums text-slate-500 dark:text-white/50">
                    · {isEn ? `Safe ${safeDsrLimit}%` : `เส้นประ ${safeDsrLimit}%`}:{' '}
                    {formatTHB(baselineIncome * (safeDsrLimit / 100))}
                  </span>
                )}
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="min-w-[640px]">
                <div className="grid grid-cols-12 gap-2 items-end h-56 relative pt-4">
                  {safeLineBottomPct !== null && (
                    <div
                      style={{ bottom: `${safeLineBottomPct}%` }}
                      className="absolute inset-x-0 border-t border-dashed border-slate-900/20 dark:border-white/25 pointer-events-none z-10"
                      aria-hidden="true"
                    />
                  )}

                  {summaries.map((s) => {
                    const isActive = s.monthKey === activeMonth;
                    const totalPct = Math.max(4, (s.totalDebt / maxDebt) * 100);
                    const installShare = s.totalDebt > 0 ? (s.installmentTotal / s.totalDebt) * 100 : 0;
                    const fixedShare = s.totalDebt > 0 ? (s.fixedTotal / s.totalDebt) * 100 : 0;
                    const oneOffShare = s.totalDebt > 0 ? (s.oneOffTotal / s.totalDebt) * 100 : 0;

                    return (
                      <button
                        key={s.monthKey}
                        type="button"
                        onClick={() => onSelectMonth(s.monthKey)}
                        className={`group flex flex-col items-center justify-end h-full rounded-2xl px-1 pt-1 transition-colors cursor-pointer focus:outline-none ${
                          isActive ? 'bg-slate-900/[0.06] dark:bg-white/[0.08]' : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <span
                          className={`font-mono tabular-nums text-[11px] mb-1.5 transition-colors ${
                            isActive
                              ? 'font-semibold text-sky-700 dark:text-[#FAF8EC]'
                              : 'text-slate-500 dark:text-white/50 group-hover:text-white/85'
                          }`}
                        >
                          {s.totalDebt >= 1000
                            ? `${(s.totalDebt / 1000).toFixed(1)}k`
                            : formatTHB(s.totalDebt)}
                        </span>

                        <div
                          style={{ height: `${s.totalDebt > 0 ? totalPct : 0}%` }}
                          className="w-full max-w-[38px] rounded-t-xl overflow-hidden flex flex-col-reverse"
                        >
                          {isActive ? (
                            <div className="bg-sky-600 dark:bg-[#FAF8EC] w-full h-full" />
                          ) : (
                            <>
                              {installShare > 0 && (
                                <div
                                  style={{ height: `${installShare}%` }}
                                  className="bg-slate-400/55 dark:bg-white/35 group-hover:bg-white/50 w-full transition-colors"
                                />
                              )}
                              {fixedShare > 0 && (
                                <div
                                  style={{ height: `${fixedShare}%` }}
                                  className="bg-white/18 group-hover:bg-white/28 w-full transition-colors"
                                />
                              )}
                              {oneOffShare > 0 && (
                                <div style={{ height: `${oneOffShare}%` }} className="bg-slate-900/[0.07] dark:bg-white/10 w-full" />
                              )}
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-12 gap-2 mt-2.5 pt-2.5 border-t border-slate-900/10 dark:border-white/10">
                  {summaries.map((s) => {
                    const isActive = s.monthKey === activeMonth;
                    return (
                      <button
                        key={s.monthKey}
                        type="button"
                        onClick={() => onSelectMonth(s.monthKey)}
                        className="text-center cursor-pointer focus:outline-none"
                      >
                        <div
                          className={`text-xs py-0.5 rounded-full whitespace-nowrap ${
                            isActive
                              ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] font-semibold'
                              : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {formatThaiMonthShort(s.monthKey, lang)}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1 min-h-[16px] truncate">
                          {s.endingItems.length > 0
                            ? isEn
                              ? `Ends ${s.endingItems.length}`
                              : `จบ ${s.endingItems.length}`
                            : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Selected Month Footer */}
            {selectedSummary && (
              <div className="mt-6 pt-5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-white/55">{isEn ? 'Selected: ' : 'เดือนที่เลือก: '}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatThaiMonthShort(selectedSummary.monthKey, lang)}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums">
                    <span className="font-sans text-slate-500 dark:text-white/55">{isEn ? 'Total debt ' : 'ภาระรวม '}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatTHB(selectedSummary.totalDebt)}
                    </span>
                  </div>
                  {selectedSummary.totalIncome > 0 && (
                    <div className="font-mono tabular-nums">
                      <span className="font-sans text-slate-500 dark:text-white/55">Headroom </span>
                      <span
                        className={`font-semibold ${
                          selectedSummary.headroom < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {formatTHB(selectedSummary.headroom, true)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onInspectMonthLedger(selectedSummary.monthKey)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] rounded-full hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Inspect Month Ledger' : 'ดูรายการหนี้เดือนนี้'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </section>

          {/* Hybrid Installment Amortization & Payoff Schedule (Master Summary + Single-Debt Detail) */}
          <section className="glass-panel rounded-[28px] overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarCheck2 className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC] shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {isEn
                      ? 'Installment Principal & Payoff Schedule'
                      : 'ตารางหนี้ผ่อน — ตัดเงินต้น ดอกเบี้ย & กี่เดือนหมด'}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                  {isEn
                    ? 'Click any row below to inspect its full month-by-month amortization schedule.'
                    : 'คลิกที่รายการหนี้ด้านล่างเพื่อดูตารางชำระเข้าต้น-ดอกเบี้ยรายงวดอย่างละเอียด'}
                </p>
              </div>
              {payoffSchedule.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSubViewChange('optimizer')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  <span>{isEn ? 'Simulate faster payoff' : 'จำลองแผนโปะหนี้ให้หมดไวขึ้น'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {payoffSchedule.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-600 dark:text-white/60">
                {isEn
                  ? 'No active installment plans — simulate a new purchase in the Check Debt tab.'
                  : 'ตอนนี้ไม่มีหนี้ผ่อนค้างชำระ — คุณสามารถวางแผนเปิดหนี้ใหม่ได้จากแท็บ “เช็กหนี้ใหม่”'}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-900/10 dark:border-white/10 text-[11px] text-slate-500 dark:text-white/55 bg-white/60 dark:bg-black/20">
                        <th className="py-3 pl-6 pr-3 font-medium whitespace-nowrap">
                          {isEn ? 'Item & Rate' : 'รายการ / ดอกเบี้ย'}
                        </th>
                        <th className="py-3 px-3 font-medium whitespace-nowrap">
                          {isEn ? 'Progress' : 'ความคืบหน้า'}
                        </th>
                        <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                          {isEn ? 'Monthly' : 'ผ่อน/เดือน'}
                        </th>
                        <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                          {isEn ? 'Principal / Mo' : 'ตัดต้น/ด.'}
                        </th>
                        <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                          {isEn ? 'Interest / Mo' : 'ดอกเบี้ย/ด.'}
                        </th>
                        <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                          {isEn ? 'Remaining Principal' : 'ต้นคงเหลือ'}
                        </th>
                        <th className="py-3 pl-3 pr-6 font-medium text-right whitespace-nowrap">
                          {isEn ? 'Months Left · Payoff' : 'เหลือ · งวดสุดท้าย'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] text-sm">
                      {payoffSchedule.map((p) => {
                        const pct = Math.min(100, (p.paidCount / p.total) * 100);
                        const isSelected = selectedScheduleEntry?.item.id === p.item.id;
                        return (
                          <tr
                            key={p.item.id}
                            onClick={() => setSelectedScheduleId(p.item.id)}
                            className={`transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#FAF8EC]/[0.08]'
                                : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <td className="py-3.5 pl-6 pr-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    isSelected ? 'bg-sky-600 dark:bg-[#FAF8EC]' : 'bg-slate-900/15 dark:bg-white/20'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="font-medium text-slate-900 dark:text-white">{p.item.name}</span>
                              </div>
                              <div className="pl-3.5 text-[11px] text-slate-500 dark:text-white/50">
                                {getInterestRateLabel(
                                  p.schedule.interestType,
                                  p.schedule.annualRate,
                                  lang
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center gap-2 min-w-[120px]">
                                <div className="h-1.5 flex-1 bg-slate-900/[0.08] dark:bg-white/12 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full bg-sky-600 dark:bg-[#FAF8EC] rounded-full"
                                  />
                                </div>
                                <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-white/70 shrink-0">
                                  {p.paidCount}/{p.total}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white whitespace-nowrap sensitive-value">
                              {formatTHB(p.item.amount)}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap sensitive-value">
                              {formatTHB(p.schedule.currentMonthPrincipal)}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums text-amber-800 dark:text-amber-200/85 whitespace-nowrap sensitive-value">
                              {p.schedule.currentMonthInterest > 0
                                ? formatTHB(p.schedule.currentMonthInterest)
                                : '—'}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-sky-700 dark:text-[#FAF8EC] whitespace-nowrap sensitive-value">
                              {formatTHB(p.schedule.remainingPrincipal)}
                            </td>
                            <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectMonth(p.endMonth);
                                }}
                                className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline underline-offset-2 cursor-pointer font-mono tabular-nums"
                                title={
                                  isEn
                                    ? `Jump to final payment month (${formatThaiMonthShort(p.endMonth, lang)})`
                                    : `ไปยังเดือนที่ผ่อนหมด (${formatThaiMonthShort(p.endMonth, lang)})`
                                }
                              >
                                {isEn
                                  ? `${p.remainingCount} mos · ${formatThaiMonthShort(p.endMonth, lang)}`
                                  : `เหลือ ${p.remainingCount} ด. · หมด ${formatThaiMonthShort(p.endMonth, lang)}`}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-white/80 dark:bg-black/30 border-t border-slate-900/12 dark:border-white/12 text-xs font-semibold text-slate-900 dark:text-white">
                      <tr>
                        <td colSpan={2} className="py-3 pl-6 pr-3 text-slate-700 dark:text-white/75">
                          {isEn
                            ? `Total Active Installments (${payoffSchedule.length})`
                            : `รวมหนี้ผ่อนที่ยังค้าง (${payoffSchedule.length} รายการ)`}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap sensitive-value">
                          {formatTHB(masterTotals.monthlyPayment)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap sensitive-value">
                          {formatTHB(masterTotals.monthlyPrincipal)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-800 dark:text-amber-200 whitespace-nowrap sensitive-value">
                          {masterTotals.monthlyInterest > 0
                            ? formatTHB(masterTotals.monthlyInterest)
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-[#FAF8EC] whitespace-nowrap sensitive-value">
                          {formatTHB(masterTotals.remainingPrincipal)}
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right text-slate-500 dark:text-white/55 font-mono">
                          {isEn
                            ? `Last: ${formatThaiMonthShort(payoffSchedule[payoffSchedule.length - 1].endMonth, lang)}`
                            : `หมดครบ: ${formatThaiMonthShort(payoffSchedule[payoffSchedule.length - 1].endMonth, lang)}`}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Single-Debt Detailed Month-by-Month Amortization Inspector */}
                {selectedScheduleEntry && (
                  <div className="p-5 sm:p-6 border-t border-slate-900/10 dark:border-white/10 bg-slate-900/[0.03] dark:bg-black/15 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
                          <CalendarClock className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {isEn
                              ? `Month-by-Month Schedule: ${selectedScheduleEntry.item.name}`
                              : `ตารางผ่อนรายงวด: ${selectedScheduleEntry.item.name}`}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-white/55">
                            {isEn
                              ? 'Select another installment from the table above or dropdown to compare.'
                              : 'เลือกดูรายการอื่นได้จากการคลิกแถวด้านบนหรือเลือกจากรายการด้านขวา'}
                          </p>
                        </div>
                      </div>

                      {payoffSchedule.length > 1 && (
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-white/65">
                          <span className="hidden sm:inline">
                            {isEn ? 'Debt:' : 'เลือกรายการ:'}
                          </span>
                          <select
                            value={selectedScheduleEntry.item.id}
                            onChange={(e) => setSelectedScheduleId(e.target.value)}
                            aria-label={isEn ? 'Select installment debt' : 'เลือกหนี้ผ่อนเพื่อดูตาราง'}
                            className="px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-white bg-white/90 dark:bg-[#17181B] border border-slate-900/15 dark:border-white/15 rounded-full focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                          >
                            {payoffSchedule.map((p) => (
                              <option
                                key={p.item.id}
                                value={p.item.id}
                                className="bg-white/80 dark:bg-[#121315] text-slate-900 dark:text-white"
                              >
                                {p.item.name} ({p.remainingCount} {isEn ? 'mos left' : 'ด.'})
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>

                    <InstallmentAmortizationDetail
                      item={selectedScheduleEntry.item}
                      activeMonth={activeMonth}
                      lang={lang}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
