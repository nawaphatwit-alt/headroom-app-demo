import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  PiggyBank,
  Plus,
  Target,
  TrendingDown,
} from 'lucide-react';
import {
  AppLanguage,
  CardPaymentRecord,
  CreditCardItem,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  GoalItem,
  MonthSummary,
  ReceivableItem,
} from '../types/debt';
import {
  formatDateDisplay,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getCreditCardUsage,
  getInstallmentMetrics,
} from '../utils/debtMath';
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';
import type { AppTab } from './OverviewTab';

type CashflowSliceKey = 'paid' | 'unpaid' | 'living' | 'savable';

interface ProgressDashboardSectionProps {
  lang: AppLanguage;
  summary: MonthSummary;
  items: DebtItem[];
  goals: GoalItem[];
  creditCards: CreditCardItem[];
  cardPayments?: CardPaymentRecord[];
  receivables?: ReceivableItem[];
  expenses: DailyExpenseItem[];
  livingExpense: number;
  onEditItem: (item: DebtItem) => void;
  onOpenAddDebt: (defaultCategory?: DebtCategory) => void;
  onOpenCardManager: () => void;
  onQuickAddSavings: (goalId: string, amount: number) => void;
  onNavigateTab: (tab: AppTab, categoryFilter?: 'all' | DebtCategory) => void;
}

export function ProgressDashboardSection({
  lang,
  summary,
  items,
  goals,
  creditCards,
  cardPayments = [],
  receivables = [],
  expenses,
  livingExpense,
  onEditItem,
  onOpenAddDebt,
  onOpenCardManager,
  onQuickAddSavings,
  onNavigateTab,
}: ProgressDashboardSectionProps) {
  const isEn = lang === 'en';
  const [hoveredSlice, setHoveredSlice] = useState<CashflowSliceKey | null>(null);

  // 1. Monthly Cashflow Allocation & Monthly Bill Progress
  const cashflow = useMemo(() => {
    const income = Math.max(0, summary.totalIncome);
    const paidDebt = Math.max(0, summary.paidTotal);
    const unpaidDebt = Math.max(0, summary.unpaidTotal);
    const living = Math.max(
      0,
      summary.headroomMode === 'live' ? summary.effectiveLivingExpense : livingExpense
    );
    const savable = Math.max(0, summary.headroom);
    const denom = Math.max(income, paidDebt + unpaidDebt + living + savable, 1);

    const paidEntriesCount = summary.entries.filter((e) => e.isPaid).length;
    const totalEntriesCount = summary.entries.length;
    const monthlyBillPct =
      summary.totalDebt > 0
        ? Math.min(100, (paidDebt / summary.totalDebt) * 100)
        : totalEntriesCount > 0
        ? (paidEntriesCount / totalEntriesCount) * 100
        : 0;

    return {
      income,
      paidDebt,
      unpaidDebt,
      living,
      savable,
      paidDebtPct: (paidDebt / denom) * 100,
      unpaidDebtPct: (unpaidDebt / denom) * 100,
      livingPct: (living / denom) * 100,
      savablePct: (savable / denom) * 100,
      paidEntriesCount,
      totalEntriesCount,
      monthlyBillPct,
    };
  }, [summary, livingExpense]);

  // 2. Overall Installment Debt Payoff Progress
  const debtProgress = useMemo(() => {
    const plans = items
      .filter((i) => i.category === 'installment')
      .map((item) => {
        const m = getInstallmentMetrics(item);
        const totalAmount = m.total * item.amount;
        const paidAmount = m.paidCount * item.amount;
        const pct = m.total > 0 ? Math.min(100, (m.paidCount / m.total) * 100) : 0;
        return {
          item,
          paidCount: m.paidCount,
          totalCount: m.total,
          remainingCount: m.remainingCount,
          paidAmount,
          remainingBalance: m.remainingBalance,
          totalAmount,
          endMonth: m.endMonth,
          pct,
        };
      });

    const totalCommitment = plans.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaidAmount = plans.reduce((s, p) => s + p.paidAmount, 0);
    const totalRemaining = plans.reduce((s, p) => s + p.remainingBalance, 0);
    const overallPct =
      totalCommitment > 0 ? Math.min(100, (totalPaidAmount / totalCommitment) * 100) : 0;

    const activePlans = plans
      .filter((p) => p.remainingCount > 0)
      .sort((a, b) => a.endMonth.localeCompare(b.endMonth));

    const completedCount = plans.filter((p) => p.remainingCount === 0).length;
    const latestEndMonth =
      activePlans.length > 0 ? activePlans[activePlans.length - 1].endMonth : null;

    return {
      allCount: plans.length,
      activePlans,
      completedCount,
      totalCommitment,
      totalPaidAmount,
      totalRemaining,
      overallPct,
      latestEndMonth,
    };
  }, [items]);

  // 3. Overall Credit Card Utilization Summary
  const cardTotals = useMemo(() => {
    if (creditCards.length === 0) return null;
    let totalLimit = 0;
    let totalUsed = 0;
    for (const card of creditCards) {
      const usage = getCreditCardUsage(card, items, summary.monthKey, expenses, cardPayments, receivables);
      totalLimit += card.creditLimit;
      totalUsed += usage.usedCredit;
    }
    const pct = totalLimit > 0 ? Math.min(100, (totalUsed / totalLimit) * 100) : 0;
    return { totalLimit, totalUsed, pct };
  }, [creditCards, items, expenses, cardPayments, receivables, summary.monthKey]);

  // 4. Overall Savings Goals Progress
  const savingsProgress = useMemo(() => {
    const totalTarget = goals.reduce((s, g) => s + Math.max(0, g.targetAmount), 0);
    const totalSaved = goals.reduce(
      (s, g) => s + Math.min(Math.max(0, g.savedAmount), Math.max(0, g.targetAmount)),
      0
    );
    const rawSaved = goals.reduce((s, g) => s + Math.max(0, g.savedAmount), 0);
    const totalRemaining = Math.max(0, totalTarget - totalSaved);
    const overallPct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;
    const completedGoals = goals.filter(
      (g) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount
    ).length;

    const sortedGoals = [...goals].sort((a, b) => {
      const aDone = a.savedAmount >= a.targetAmount ? 1 : 0;
      const bDone = b.savedAmount >= b.targetAmount ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const pctA = a.targetAmount > 0 ? a.savedAmount / a.targetAmount : 0;
      const pctB = b.targetAmount > 0 ? b.savedAmount / b.targetAmount : 0;
      return pctB - pctA;
    });

    const suggestedMonthlySave = summary.headroom > 0 ? Math.round(summary.headroom * 0.5) : 0;
    const estMonthsToFinish =
      suggestedMonthlySave > 0 && totalRemaining > 0
        ? Math.ceil(totalRemaining / suggestedMonthlySave)
        : null;

    return {
      totalTarget,
      totalSaved: rawSaved,
      totalRemaining,
      overallPct,
      completedGoals,
      sortedGoals,
      suggestedMonthlySave,
      estMonthsToFinish,
    };
  }, [goals, summary.headroom]);

  // Shared SVG ring geometry
  const ringR = 29;
  const ringC = 2 * Math.PI * ringR;
  const debtRingOffset = ringC - (debtProgress.overallPct / 100) * ringC;
  const savingsRingOffset = ringC - (savingsProgress.overallPct / 100) * ringC;

  return (
    <div className="space-y-5 pt-2">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {isEn ? 'Financial Progress Dashboard' : 'แดชบอร์ดความคืบหน้าหนี้และการเก็บเงิน'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-white/55 mt-0.5">
            {isEn
              ? 'Live breakdown of monthly cashflow, installment payoff milestones, and savings targets.'
              : 'ติดตามสัดส่วนเงินเดือนนี้ ยอดปลดหนี้สะสม และความคืบหน้าเป้าหมายเก็บเงินในมุมมองเดียว'}
          </p>
        </div>

        <div className="text-xs text-slate-600 dark:text-white/60 font-mono tabular-nums">
          {isEn ? 'Monthly bills paid: ' : 'บิลเดือนนี้จ่ายแล้ว: '}
          <span className="text-sky-700 dark:text-[#FAF8EC] font-semibold">
            {cashflow.paidEntriesCount}/{cashflow.totalEntriesCount}
          </span>
          {summary.totalDebt > 0 && ` (${Math.round(cashflow.monthlyBillPct)}%)`}
        </div>
      </div>

      {/* Row A: Interactive Monthly Cashflow Allocation Bar */}
      <SpotlightPanel className="rounded-2xl p-5 sm:p-6 space-y-4 animate-stagger-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {isEn ? 'Monthly Cashflow Allocation' : 'โครงสร้างการใช้เงินเดือนนี้'}
          </div>
          <div className="text-xs text-slate-600 dark:text-white/60 font-mono tabular-nums sensitive-value">
            {cashflow.income > 0
              ? `${isEn ? 'Total income' : 'รายได้รวม'} ${formatTHB(cashflow.income)}`
              : isEn
              ? 'Set monthly income to see allocation'
              : 'ระบุรายได้ต่อเดือนเพื่อดูสัดส่วนเงิน'}
          </div>
        </div>

        {/* Segmented Progress Track with Interactive Hover Focus */}
        <div
          className="h-3.5 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden flex gap-0.5 p-0.5"
          onMouseLeave={() => setHoveredSlice(null)}
        >
          {cashflow.paidDebtPct > 0 && (
            <div
              onMouseEnter={() => setHoveredSlice('paid')}
              style={{
                width: `${cashflow.paidDebtPct}%`,
                opacity: hoveredSlice && hoveredSlice !== 'paid' ? 0.32 : 1,
              }}
              className="h-full rounded-full bg-emerald-400 transition-all duration-200 cursor-pointer"
              title={`${isEn ? 'Paid debt' : 'หนี้ที่จ่ายแล้ว'}: ${formatTHB(cashflow.paidDebt)}`}
            />
          )}
          {cashflow.unpaidDebtPct > 0 && (
            <div
              onMouseEnter={() => setHoveredSlice('unpaid')}
              style={{
                width: `${cashflow.unpaidDebtPct}%`,
                opacity: hoveredSlice && hoveredSlice !== 'unpaid' ? 0.32 : 1,
              }}
              className="h-full rounded-full bg-sky-600 dark:bg-[#FAF8EC] transition-all duration-200 cursor-pointer"
              title={`${isEn ? 'Unpaid debt' : 'หนี้รอจ่าย'}: ${formatTHB(cashflow.unpaidDebt)}`}
            />
          )}
          {cashflow.livingPct > 0 && (
            <div
              onMouseEnter={() => setHoveredSlice('living')}
              style={{
                width: `${cashflow.livingPct}%`,
                opacity: hoveredSlice && hoveredSlice !== 'living' ? 0.32 : 1,
              }}
              className="h-full rounded-full bg-slate-400/55 dark:bg-white/35 transition-all duration-200 cursor-pointer"
              title={`${isEn ? 'Living budget' : 'งบกินอยู่'}: ${formatTHB(cashflow.living)}`}
            />
          )}
          {cashflow.savablePct > 0 && (
            <div
              onMouseEnter={() => setHoveredSlice('savable')}
              style={{
                width: `${cashflow.savablePct}%`,
                opacity: hoveredSlice && hoveredSlice !== 'savable' ? 0.32 : 1,
              }}
              className="h-full rounded-full bg-emerald-300/40 transition-all duration-200 cursor-pointer"
              title={`${isEn ? 'Headroom / Savable' : 'พื้นที่เหลือ / เก็บออมได้'}: ${formatTHB(cashflow.savable)}`}
            />
          )}
        </div>

        {/* 4-Column Interactive Legend Metrics */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-1"
          onMouseLeave={() => setHoveredSlice(null)}
        >
          <div
            onMouseEnter={() => setHoveredSlice('paid')}
            className={`rounded-xl px-2.5 py-2 -mx-2.5 transition-colors cursor-default ${
              hoveredSlice === 'paid' ? 'bg-slate-900/[0.05] dark:bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-white/60">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Paid Debt' : 'หนี้จ่ายแล้ว'}</span>
            </div>
            <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
              <span className="sensitive-value">
                <AnimatedNumber
                  value={cashflow.paidDebt}
                  formatter={(v) => formatTHB(Math.round(v))}
                />
              </span>
              {cashflow.income > 0 && (
                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-white/50">
                  {Math.round((cashflow.paidDebt / cashflow.income) * 100)}%
                </span>
              )}
            </div>
          </div>

          <div
            onMouseEnter={() => setHoveredSlice('unpaid')}
            className={`rounded-xl px-2.5 py-2 -mx-2.5 transition-colors cursor-default ${
              hoveredSlice === 'unpaid' ? 'bg-slate-900/[0.05] dark:bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-white/60">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-[#FAF8EC] shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Unpaid Debt' : 'หนี้รอจ่าย'}</span>
            </div>
            <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
              <span className="sensitive-value">
                <AnimatedNumber
                  value={cashflow.unpaidDebt}
                  formatter={(v) => formatTHB(Math.round(v))}
                />
              </span>
              {cashflow.income > 0 && (
                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-white/50">
                  {Math.round((cashflow.unpaidDebt / cashflow.income) * 100)}%
                </span>
              )}
            </div>
          </div>

          <div
            onMouseEnter={() => setHoveredSlice('living')}
            className={`rounded-xl px-2.5 py-2 -mx-2.5 transition-colors cursor-default ${
              hoveredSlice === 'living' ? 'bg-slate-900/[0.05] dark:bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-white/60">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/55 dark:bg-white/35 shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Living Budget' : 'งบกินอยู่'}</span>
            </div>
            <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
              <span className="sensitive-value">
                <AnimatedNumber
                  value={cashflow.living}
                  formatter={(v) => formatTHB(Math.round(v))}
                />
              </span>
              {cashflow.income > 0 && (
                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-white/50">
                  {Math.round((cashflow.living / cashflow.income) * 100)}%
                </span>
              )}
            </div>
          </div>

          <div
            onMouseEnter={() => setHoveredSlice('savable')}
            className={`rounded-xl px-2.5 py-2 -mx-2.5 transition-colors cursor-default ${
              hoveredSlice === 'savable' ? 'bg-slate-900/[0.05] dark:bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-white/60">
              <span
                className="w-2.5 h-2.5 rounded-xs bg-emerald-300/50 shrink-0"
                aria-hidden="true"
              />
              <span>{isEn ? 'Headroom / Savable' : 'เหลือออม / สำรอง'}</span>
            </div>
            <div
              className={`mt-1 font-mono tabular-nums text-base font-semibold ${
                summary.headroom < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span className="sensitive-value">
                <AnimatedNumber
                  value={summary.headroom}
                  formatter={(v) => formatTHB(Math.round(v), true)}
                />
              </span>
              {cashflow.income > 0 && summary.headroom > 0 && (
                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-white/50">
                  {Math.round((summary.headroom / cashflow.income) * 100)}%
                </span>
              )}
            </div>
          </div>
        </div>
      </SpotlightPanel>

      {/* Row B: Dual Progress Panels (Left: Debt Payoff · Right: Savings Goals) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-stagger-3">
        {/* Left Panel (6 cols): Debt Payoff Progress (Smoked Glass) */}
        <SpotlightPanel className="lg:col-span-6 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Header + Overall Debt Payoff Ring */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-white/55">
                  <TrendingDown className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                  <span>{isEn ? 'Debt Payoff Tracker' : 'ความคืบหน้าปลดหนี้สิน'}</span>
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-white">
                  {debtProgress.allCount > 0 ? (
                    isEn ? (
                      <>
                        <span className="sensitive-value">
                          {formatTHB(debtProgress.totalRemaining)}
                        </span>{' '}
                        remaining
                      </>
                    ) : (
                      <>
                        ยอดผ่อนคงเหลือ{' '}
                        <span className="sensitive-value">
                          {formatTHB(debtProgress.totalRemaining)}
                        </span>
                      </>
                    )
                  ) : isEn ? (
                    'No active installment debt'
                  ) : (
                    'ยังไม่มีหนี้ผ่อนค้างชำระ'
                  )}
                </h3>
                <div className="mt-1 text-xs text-slate-600 dark:text-white/60 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span>
                    {isEn ? 'Paid off' : 'จ่ายไปแล้ว'}{' '}
                    <span className="sensitive-value">
                      {formatTHB(debtProgress.totalPaidAmount)}
                    </span>
                  </span>
                  {debtProgress.latestEndMonth && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        {isEn ? 'Debt-free' : 'หมดงวดสุดท้าย'}{' '}
                        {formatThaiMonthShort(debtProgress.latestEndMonth, lang)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Circular Debt Payoff Ring */}
              <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
                  <circle
                    cx="36"
                    cy="36"
                    r={ringR}
                    fill="none"
                    stroke="var(--chart-grid)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={ringR}
                    fill="none"
                    stroke="var(--chart-accent)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={debtProgress.allCount > 0 ? debtRingOffset : ringC}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                  {debtProgress.allCount > 0 ? (
                    <AnimatedNumber
                      value={debtProgress.overallPct}
                      formatter={(v) => `${Math.round(v)}%`}
                    />
                  ) : (
                    '0%'
                  )}
                </span>
              </div>
            </div>

            {/* Individual Installment Progress Bars */}
            {debtProgress.activePlans.length === 0 ? (
              <div className="py-6 border-t border-slate-900/10 dark:border-white/10 text-center space-y-3">
                <p className="text-xs text-slate-600 dark:text-white/60">
                  {debtProgress.completedCount > 0
                    ? isEn
                      ? `All ${debtProgress.completedCount} installment plans are paid off!`
                      : `ยอดเยี่ยม! คุณปิดหนี้ผ่อนครบทั้ง ${debtProgress.completedCount} รายการแล้ว`
                    : isEn
                    ? 'Add an installment debt to track your payoff milestone here.'
                    : 'เพิ่มรายการหนี้ผ่อน เพื่อติดตามเปอร์เซ็นต์การปลดหนี้และวันปิดจบที่นี่'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAddDebt('installment')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? 'Add Installment' : 'เพิ่มหนี้ผ่อน'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] border-t border-slate-900/10 dark:border-white/10">
                {debtProgress.activePlans.slice(0, 4).map((plan) => (
                  <button
                    key={plan.item.id}
                    type="button"
                    onClick={() => onEditItem(plan.item)}
                    className="w-full py-3.5 text-left hover:bg-white/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900 dark:text-white group-hover:text-[#FAF8EC] transition-colors truncate">
                        {plan.item.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-sky-700 dark:text-[#FAF8EC] shrink-0">
                        {Math.round(plan.pct)}%
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-900/[0.08] dark:bg-white/12 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(3, plan.pct)}%` }}
                        className="h-full rounded-full bg-sky-600 dark:bg-[#FAF8EC] transition-all duration-200"
                      />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-white/55 font-mono tabular-nums">
                      <span>
                        {isEn
                          ? `${plan.paidCount}/${plan.totalCount} mos · Ends ${formatThaiMonthShort(plan.endMonth, lang)}`
                          : `งวด ${plan.paidCount}/${plan.totalCount} · จบ ${formatThaiMonthShort(plan.endMonth, lang)}`}
                      </span>
                      <span>
                        {isEn ? 'Left' : 'เหลือ'}{' '}
                        <span className="sensitive-value">{formatTHB(plan.remainingBalance)}</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Credit Card Utilization Summary / Quick Add Strip */}
            <div className="pt-3 border-t border-slate-900/10 dark:border-white/10">
              {cardTotals ? (
                <button
                  type="button"
                  onClick={onOpenCardManager}
                  className="w-full text-left space-y-2 group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-white/70 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
                      <CreditCard className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                      <span>
                        {isEn
                          ? `Credit Cards (${creditCards.length})`
                          : `วงเงินบัตรเครดิตรวม (${creditCards.length} ใบ)`}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-800 dark:text-white/85">
                      <span className="sensitive-value">
                        {formatTHB(cardTotals.totalUsed)} / {formatTHB(cardTotals.totalLimit)}
                      </span>{' '}
                      ({Math.round(cardTotals.pct)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-900/[0.08] dark:bg-white/12 overflow-hidden">
                    <div
                      style={{ width: `${cardTotals.pct}%` }}
                      className={`h-full rounded-full transition-all duration-200 ${
                        cardTotals.pct >= 80
                          ? 'bg-rose-400'
                          : cardTotals.pct >= 50
                          ? 'bg-amber-300'
                          : 'bg-emerald-400'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-white/50">
                    <span className="sensitive-value">
                      {isEn
                        ? `Available ${formatTHB(Math.max(0, cardTotals.totalLimit - cardTotals.totalUsed))}`
                        : `วงเงินคงเหลือ ${formatTHB(Math.max(0, cardTotals.totalLimit - cardTotals.totalUsed))}`}
                    </span>
                    <span className="text-sky-700 dark:text-[#FAF8EC] group-hover:underline underline-offset-4">
                      {isEn ? 'Manage Cards' : 'จัดการบัตร'}
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-white/55">
                    <CreditCard className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'No credit cards or credit lines added'
                        : 'ยังไม่ได้เพิ่มบัตรเครดิต / วงเงิน'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCardManager}
                    className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    {isEn ? 'Add Card' : 'เพิ่มบัตร'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Footer Link */}
          <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-white/50 tabular-nums">
              {debtProgress.activePlans.length}{' '}
              {isEn ? 'active plans' : 'รายการกำลังผ่อน'}
              {debtProgress.completedCount > 0
                ? isEn
                  ? ` · ${debtProgress.completedCount} paid off`
                  : ` · ปิดแล้ว ${debtProgress.completedCount}`
                : ''}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('timeline')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <span>{isEn ? 'Full Payoff Schedule' : 'ดูตารางปลดหนี้ทั้งหมด'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </SpotlightPanel>

        {/* Right Panel (6 cols): Savings & Wishlist Goals Progress (Signature Warm Ivory) */}
        <section className="lg:col-span-6 ivory-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Header + Overall Savings Ring */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#57564F]">
                  <PiggyBank className="w-3.5 h-3.5 text-[#181816]" aria-hidden="true" />
                  <span>{isEn ? 'Savings Goals Tracker' : 'ความคืบหน้าเก็บตัง & เป้าหมาย'}</span>
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-[#181816]">
                  {goals.length > 0 ? (
                    isEn ? (
                      <>
                        <span className="sensitive-value">
                          {formatTHB(savingsProgress.totalSaved)}
                        </span>{' '}
                        saved
                      </>
                    ) : (
                      <>
                        เก็บได้แล้ว{' '}
                        <span className="sensitive-value">
                          {formatTHB(savingsProgress.totalSaved)}
                        </span>
                      </>
                    )
                  ) : isEn ? (
                    'No savings goals yet'
                  ) : (
                    'ยังไม่มีเป้าหมายเก็บเงิน'
                  )}
                </h3>
                <div className="mt-1 text-xs text-[#57564F] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  {goals.length > 0 ? (
                    <>
                      <span>
                        {isEn ? 'Target' : 'เป้าหมายรวม'}{' '}
                        <span className="sensitive-value">
                          {formatTHB(savingsProgress.totalTarget)}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {savingsProgress.totalRemaining > 0 ? (
                          isEn ? (
                            <>
                              <span className="sensitive-value">
                                {formatTHB(savingsProgress.totalRemaining)}
                              </span>{' '}
                              to go
                            </>
                          ) : (
                            <>
                              ยังขาด{' '}
                              <span className="sensitive-value">
                                {formatTHB(savingsProgress.totalRemaining)}
                              </span>
                            </>
                          )
                        ) : isEn ? (
                          'All goals funded!'
                        ) : (
                          'เก็บครบทุกเป้าหมายแล้ว!'
                        )}
                      </span>
                    </>
                  ) : (
                    <span>
                      {isEn
                        ? 'Set a wishlist goal and track your savings progress.'
                        : 'เพิ่มสิ่งที่อยากได้ เพื่อดูแนวทางเก็บเงินและเปอร์เซ็นต์ความคืบหน้า'}
                    </span>
                  )}
                </div>
              </div>

              {/* Circular Savings Ring (Dark ink on Warm Ivory) */}
              <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
                  <circle
                    cx="36"
                    cy="36"
                    r={ringR}
                    fill="none"
                    stroke="rgba(24,24,22,0.12)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={ringR}
                    fill="none"
                    stroke="#181816"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={goals.length > 0 ? savingsRingOffset : ringC}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute font-mono tabular-nums text-sm font-semibold text-[#181816]">
                  {goals.length > 0 ? (
                    <AnimatedNumber
                      value={savingsProgress.overallPct}
                      formatter={(v) => `${Math.round(v)}%`}
                    />
                  ) : (
                    '0%'
                  )}
                </span>
              </div>
            </div>

            {/* Individual Goal Progress Rows + Quick Top-Up */}
            {goals.length === 0 ? (
              <div className="py-6 border-t border-[#181816]/12 text-center space-y-3">
                <p className="text-xs text-[#57564F]">
                  {summary.headroom > 0
                    ? isEn
                      ? `With 50% of your Headroom (${formatTHB(savingsProgress.suggestedMonthlySave)}/mo), you can fund your next goal without taking new debt.`
                      : `หากแบ่ง 50% ของ Headroom (${formatTHB(savingsProgress.suggestedMonthlySave)}/ด.) มาออม คุณจะซื้อของที่อยากได้โดยไม่ต้องก่อหนี้เพิ่ม`
                    : isEn
                    ? 'Create your first savings target to start tracking progress.'
                    : 'เริ่มสร้างเป้าหมายแรกเพื่อติดตามยอดเงินเก็บที่นี่'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#181816] text-[#FAF8EC] hover:bg-[#2B2A27] rounded-full transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? 'Add First Goal' : 'เพิ่มเป้าหมายเก็บเงิน'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#181816]/10 border-t border-[#181816]/12">
                {savingsProgress.sortedGoals.slice(0, 4).map((goal) => {
                  const pct =
                    goal.targetAmount > 0
                      ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
                      : 0;
                  const isDone = goal.targetAmount > 0 && goal.savedAmount >= goal.targetAmount;
                  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
                  const quickStep = remaining > 0 && remaining < 1000 ? remaining : 1000;

                  return (
                    <div key={goal.id} className="py-3.5 flex items-center gap-3">
                      {goal.imageUrl ? (
                        <img
                          src={goal.imageUrl}
                          alt={goal.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-[#181816]/15 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#181816]/10 text-[#181816] flex items-center justify-center shrink-0">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <Target className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#181816] truncate">
                            {goal.name}
                          </span>
                          <span className="font-mono tabular-nums text-xs font-semibold text-[#181816] shrink-0">
                            {Math.round(pct)}%
                          </span>
                        </div>

                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#181816]/12 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(isDone ? 100 : 3, pct)}%` }}
                            className={`h-full rounded-full transition-all duration-200 ${
                              isDone ? 'bg-emerald-700' : 'bg-[#181816]'
                            }`}
                          />
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#57564F] font-mono tabular-nums">
                          <span className="truncate">
                            <span className="sensitive-value">
                              {formatTHB(goal.savedAmount)} / {formatTHB(goal.targetAmount)}
                            </span>
                            {goal.targetDate
                              ? ` · ${formatDateDisplay(goal.targetDate, lang)}`
                              : ''}
                          </span>
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => onQuickAddSavings(goal.id, quickStep)}
                              className="px-2 py-0.5 text-[10px] font-medium bg-[#181816] text-[#FAF8EC] hover:bg-[#2B2A27] rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                              title={
                                isEn
                                  ? `Add ${formatTHB(quickStep)} to ${goal.name}`
                                  : `เติมเงินเก็บ ${formatTHB(quickStep)} ให้ ${goal.name}`
                              }
                            >
                              +฿{formatNumber(quickStep)}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Link & Headroom Saving Guidance */}
          <div className="pt-3 border-t border-[#181816]/12 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#57564F] tabular-nums">
              {savingsProgress.estMonthsToFinish !== null
                ? isEn
                  ? `At 50% Headroom: ~${savingsProgress.estMonthsToFinish} mos left`
                  : `ออม 50% Headroom: ~${savingsProgress.estMonthsToFinish} เดือนครบ`
                : `${savingsProgress.completedGoals}/${goals.length} ${
                    isEn ? 'completed' : 'เป้าหมายสำเร็จ'
                  }`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181816] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <span>{isEn ? 'Manage Goals' : 'จัดการเป้าหมายทั้งหมด'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
