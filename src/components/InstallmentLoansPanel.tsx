import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Landmark,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  DebtItem,
  InstallmentLoanLine,
  LoanExtraPrepayment,
  LoanPaymentRecord,
} from '../types/debt';
import {
  buildInstallmentAmortization,
  formatDateDisplay,
  formatTHB,
  formatThaiMonthShort,
  getLoanLineUsage,
  getLoanTypeLabel,
  LoanLineUsageSummary,
  roundCurrency,
} from '../utils/debtMath';
import {
  getInterestRateLabel,
  InstallmentAmortizationModal,
} from './InstallmentAmortizationPanel';
import { LoanFormModal, LoanFormModalState } from './loans/LoanFormModal';
import {
  LoanInstallmentPaymentOptions,
  LoanPayModal,
  LoanPayModalState,
} from './loans/LoanPayModal';
import { ModalPortal } from './ModalPortal';

export type { LoanInstallmentPaymentOptions };

type LoanStudioFilter = 'all' | 'single' | 'revolving' | 'closed';

interface InstallmentLoansPanelProps {
  lang: AppLanguage;
  activeMonth: string;
  loanLines: InstallmentLoanLine[];
  items: DebtItem[];
  loanPayments: LoanPaymentRecord[];
  assets: AssetItem[];
  defaultCashAssetId?: string;
  hasCashAccounts?: boolean;
  spendableCash?: number;
  onSaveLoanLine: (
    line: InstallmentLoanLine,
    initialDrawdown?: DebtItem,
    depositToAssetId?: string
  ) => void;
  onDeleteLoanLine: (loanLineId: string, deleteLinkedDebts: boolean) => void;
  onSaveDrawdown: (item: DebtItem, depositToAssetId?: string) => void;
  onDeleteDrawdown: (itemId: string) => void;
  onAddExtraPrepayment: (itemId: string, prepayment: LoanExtraPrepayment) => void;
  onDeleteExtraPrepayment: (itemId: string, prepaymentId: string) => void;
  onPayLoanInstallments: (
    payment: LoanPaymentRecord,
    options?: LoanInstallmentPaymentOptions
  ) => void;
  onDeleteLoanPayment?: (paymentId: string) => void;
  onTogglePaid?: (itemId: string) => void;
  onOpenEarlyPayoff: (item: DebtItem) => void;
  openAddTrigger?: number;
}

function classifyLoanMode(summary: LoanLineUsageSummary): 'single' | 'revolving' {
  if (summary.line.loanType === 'revolving') return 'revolving';
  if (summary.drawdowns.length > 1) return 'revolving';
  return 'single';
}

function isLoanFullyClosed(summary: LoanLineUsageSummary): boolean {
  return (
    summary.usedPrincipal <= 0.01 &&
    summary.initialUsed <= 0.01 &&
    (summary.drawdowns.length > 0 || summary.thisMonthPaid > 0)
  );
}

export function InstallmentLoansPanel({
  lang,
  activeMonth,
  loanLines,
  items,
  loanPayments,
  assets,
  defaultCashAssetId,
  hasCashAccounts = false,
  spendableCash = 0,
  onSaveLoanLine,
  onDeleteLoanLine,
  onSaveDrawdown,
  onDeleteDrawdown,
  onAddExtraPrepayment,
  onPayLoanInstallments,
  onDeleteLoanPayment,
  onTogglePaid,
  onOpenEarlyPayoff,
  openAddTrigger = 0,
}: InstallmentLoansPanelProps) {
  const isEn = lang === 'en';

  const [filter, setFilter] = useState<LoanStudioFilter>('all');
  const [formModal, setFormModal] = useState<LoanFormModalState | null>(null);
  const [payModal, setPayModal] = useState<LoanPayModalState | null>(null);
  const [scheduleItem, setScheduleItem] = useState<DebtItem | null>(null);
  const [deletingLine, setDeletingLine] = useState<InstallmentLoanLine | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Trigger create modal when header "+ เพิ่มวงเงินสินเชื่อผ่อน" button is clicked
  useEffect(() => {
    if (openAddTrigger > 0) {
      setFormModal({ kind: 'create', initialMode: 'single' });
    }
  }, [openAddTrigger]);

  const cashAccounts = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  const assetNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assets) map.set(a.id, a.name);
    return map;
  }, [assets]);

  const lineNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of loanLines) map.set(l.id, l.name);
    return map;
  }, [loanLines]);

  const summaries = useMemo(
    () => loanLines.map((line) => getLoanLineUsage(line, items, activeMonth, loanPayments)),
    [loanLines, items, activeMonth, loanPayments]
  );

  const portfolio = useMemo(() => {
    let remainingPrincipal = 0;
    let thisMonthScheduled = 0;
    let thisMonthPaid = 0;
    let thisMonthDue = 0;
    let remainingInterest = 0;
    let interestSaved = 0;
    let activeCount = 0;

    for (const s of summaries) {
      remainingPrincipal = roundCurrency(remainingPrincipal + s.usedPrincipal);
      thisMonthScheduled = roundCurrency(thisMonthScheduled + s.thisMonthScheduled);
      thisMonthPaid = roundCurrency(thisMonthPaid + s.thisMonthPaid);
      thisMonthDue = roundCurrency(thisMonthDue + s.thisMonthDue);
      remainingInterest = roundCurrency(remainingInterest + s.totalRemainingInterest);
      interestSaved = roundCurrency(interestSaved + s.totalInterestSaved);
      if (!isLoanFullyClosed(s)) activeCount += 1;
    }

    return {
      remainingPrincipal,
      thisMonthScheduled,
      thisMonthPaid,
      thisMonthDue,
      remainingInterest,
      interestSaved,
      activeCount,
    };
  }, [summaries]);

  const filterCounts = useMemo(() => {
    const counts: Record<LoanStudioFilter, number> = {
      all: summaries.length,
      single: 0,
      revolving: 0,
      closed: 0,
    };
    for (const s of summaries) {
      if (isLoanFullyClosed(s)) {
        counts.closed += 1;
      } else if (classifyLoanMode(s) === 'revolving') {
        counts.revolving += 1;
      } else {
        counts.single += 1;
      }
    }
    return counts;
  }, [summaries]);

  const visibleSummaries = useMemo(() => {
    if (filter === 'all') return summaries;
    if (filter === 'closed') return summaries.filter((s) => isLoanFullyClosed(s));
    return summaries.filter(
      (s) => !isLoanFullyClosed(s) && classifyLoanMode(s) === filter
    );
  }, [summaries, filter]);

  const sortedPayments = useMemo(
    () =>
      [...loanPayments].sort(
        (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
      ),
    [loanPayments]
  );

  const handleUndoMonthPayment = (summary: LoanLineUsageSummary) => {
    // 1) If there is a LoanPaymentRecord for activeMonth on this line, reverse it cleanly
    const monthRec = loanPayments.find(
      (p) =>
        p.loanLineId === summary.line.id &&
        p.kind === 'installment' &&
        (p.monthKey === activeMonth || p.date.startsWith(activeMonth))
    );
    if (monthRec && onDeleteLoanPayment) {
      onDeleteLoanPayment(monthRec.id);
      return;
    }
    // 2) Otherwise if ticked via monthly bill checklist, untick each paid drawdown for this month
    if (onTogglePaid) {
      for (const d of summary.drawdowns) {
        if (d.paidMonths.includes(activeMonth)) {
          onTogglePaid(d.id);
        }
      }
    }
  };

  return (
    <div className="space-y-5 animate-panel-enter">
      {loanLines.length === 0 ? (
        /* Clean Empty State */
        <section className="glass-panel rounded-[28px] p-10 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/12 dark:bg-[#FAF8EC]/12 text-sky-700 dark:text-[#FAF8EC] mx-auto flex items-center justify-center">
            <Landmark className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'No installment loans recorded yet' : 'ยังไม่มีรายการสินเชื่อผ่อน'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 max-w-md mx-auto leading-relaxed">
              {isEn
                ? 'Track car, home, personal loans, or revolving credit lines (SEasyCash, Line BK) — auto-calculates monthly bills, updates cash flow on pay, and simulates prepayments.'
                : 'จัดการสินเชื่อรถ บ้าน กู้เงินสด หรือวงเงินหมุนเวียน (SEasyCash, Line BK) คำนวณค่างวดอัตโนมัติ เชื่อมบิลรายเดือน หักกระแสเงินสดเมื่อจ่าย และจำลองโปะต้นลดดอกได้ในที่เดียว'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormModal({ kind: 'create', initialMode: 'single' })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{isEn ? 'Add Single Loan' : 'เพิ่มสินเชื่อก้อนเดียว'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFormModal({ kind: 'create', initialMode: 'revolving' })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-white/75 dark:bg-white/[0.08] text-slate-800 dark:text-white border border-slate-900/12 dark:border-white/15 hover:bg-white dark:hover:bg-white/15 rounded-full transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>{isEn ? 'Add Revolving Line' : 'เพิ่มวงเงินหมุนเวียน'}</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* 3-Metric Executive Summary Strip (Single-Elevation Glass) */}
          <section
            aria-label={isEn ? 'Installment loan summary' : 'สรุปภาพรวมสินเชื่อผ่อน'}
            className="glass-panel rounded-2xl overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-900/[0.08] dark:divide-white/[0.08]">
              {/* Metric 1: Remaining Principal */}
              <div className="p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-white/55">
                  <span>{isEn ? 'Remaining Loan Principal' : 'หนี้สินเชื่อคงเหลือรวม'}</span>
                  <span className="tabular-nums">
                    {portfolio.activeCount}{' '}
                    {isEn ? 'active' : 'สัญญา'}
                  </span>
                </div>
                <div className="font-mono tabular-nums text-[1.6rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
                  {formatTHB(portfolio.remainingPrincipal)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums">
                  {isEn
                    ? 'Synced automatically with Net Worth'
                    : 'รวมในยอดหนี้คงเหลือของสินทรัพย์สุทธิอัตโนมัติ'}
                </div>
              </div>

              {/* Metric 2: Due This Month */}
              <div className="p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-white/55">
                  <span>
                    {isEn
                      ? `Due in ${formatThaiMonthShort(activeMonth, lang)}`
                      : `ค่างวดเดือน ${formatThaiMonthShort(activeMonth, lang)}`}
                  </span>
                  <span className="tabular-nums">
                    {portfolio.thisMonthDue > 0
                      ? isEn
                        ? 'Pending'
                        : 'รอจ่าย'
                      : isEn
                      ? 'Settled'
                      : 'จ่ายครบแล้ว'}
                  </span>
                </div>
                <div
                  className={`font-mono tabular-nums text-[1.6rem] font-semibold tracking-tight leading-none sensitive-value ${
                    portfolio.thisMonthDue > 0
                      ? 'text-sky-700 dark:text-[#FAF8EC]'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {formatTHB(portfolio.thisMonthDue)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate sensitive-value">
                  {isEn
                    ? `Paid ${formatTHB(portfolio.thisMonthPaid)} · Scheduled ${formatTHB(portfolio.thisMonthScheduled)}`
                    : `จ่ายแล้ว ${formatTHB(portfolio.thisMonthPaid)} · ยอดทั้งหมด ${formatTHB(portfolio.thisMonthScheduled)}`}
                </div>
              </div>

              {/* Metric 3: Remaining Interest & Saved */}
              <div className="p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-white/55">
                  <span>{isEn ? 'Remaining Interest' : 'ดอกเบี้ยคงเหลือทั้งหมด'}</span>
                  {portfolio.interestSaved > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                      {isEn
                        ? `Saved ${formatTHB(portfolio.interestSaved)}`
                        : `ประหยัด ${formatTHB(portfolio.interestSaved)}`}
                    </span>
                  )}
                </div>
                <div className="font-mono tabular-nums text-[1.6rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
                  {formatTHB(portfolio.remainingInterest)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-white/50 truncate">
                  {portfolio.interestSaved > 0
                    ? isEn
                      ? 'Reduced via prepayments & early payoffs'
                      : 'ลดลงจากการโปะตัดต้นและปิดยอดไว'
                    : isEn
                    ? 'Use Prepay on any loan to cut interest'
                    : 'กด “โปะเพิ่ม” ในแต่ละรายการเพื่อจำลองลดดอกเบี้ย'}
                </div>
              </div>
            </div>
          </section>

          {/* Segmented Filter & Quick Add Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex items-center gap-1.5 overflow-x-auto"
              role="tablist"
              aria-label={isEn ? 'Filter loans' : 'กรองประเภทสินเชื่อ'}
            >
              {(
                [
                  { id: 'all', th: 'ทั้งหมด', en: 'All' },
                  { id: 'single', th: 'สินเชื่อก้อนเดียว', en: 'Term Loans' },
                  { id: 'revolving', th: 'วงเงินหมุนเวียน', en: 'Revolving Lines' },
                  { id: 'closed', th: 'ปิดยอดแล้ว', en: 'Paid Off' },
                ] as { id: LoanStudioFilter; th: string; en: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                        : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border border-slate-900/10 dark:border-white/10 hover:bg-slate-900/10 dark:hover:bg-white/12'
                    }`}
                  >
                    <span>{isEn ? tab.en : tab.th}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        active ? 'opacity-75' : 'text-slate-500 dark:text-white/50'
                      }`}
                    >
                      {filterCounts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setFormModal({ kind: 'create', initialMode: 'single' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'New Loan' : 'เพิ่มสินเชื่อ'}</span>
            </button>
          </div>

          {/* Loan Cards Grid */}
          {visibleSummaries.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-600 dark:text-white/60">
              {isEn ? 'No loans match this filter.' : 'ไม่มีรายการสินเชื่อในหมวดนี้'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleSummaries.map((summary) => {
                const { line, drawdowns, activeDrawdowns } = summary;
                const mode = classifyLoanMode(summary);
                const closed = isLoanFullyClosed(summary);
                const primaryItem = drawdowns[0];
                const primaryAmort = primaryItem
                  ? buildInstallmentAmortization(primaryItem, activeMonth)
                  : null;

                const isMonthSettled =
                  summary.thisMonthScheduled > 0 && summary.thisMonthDue <= 0.01;
                const hasDueToPay =
                  summary.thisMonthDue > 0 ||
                  (summary.thisMonthScheduled === 0 && summary.initialUsed > 0);

                const progressPct =
                  mode === 'revolving'
                    ? summary.utilizationPct
                    : primaryAmort && primaryAmort.totalInstallments > 0
                    ? Math.min(
                        100,
                        (primaryAmort.paidCount / primaryAmort.totalInstallments) * 100
                      )
                    : closed
                    ? 100
                    : 0;

                return (
                  <article
                    key={line.id}
                    className="glass-panel rounded-[24px] p-5 flex flex-col justify-between gap-4"
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                            {line.name}
                          </h3>
                          {closed && (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                              · {isEn ? 'Paid Off' : 'ปิดยอดแล้ว'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-white/55 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>
                            {mode === 'revolving'
                              ? isEn
                                ? 'Revolving Line'
                                : 'วงเงินหมุนเวียน'
                              : getLoanTypeLabel(line.loanType, lang)}
                          </span>
                          {line.lender && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{line.lender}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {isEn ? `Due day ${line.dueDay}` : `จ่ายวันที่ ${line.dueDay}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {getInterestRateLabel(
                              primaryItem?.interestType ?? line.defaultInterestType,
                              primaryItem?.interestRate ?? line.defaultInterestRate,
                              lang
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setFormModal({
                              kind: 'edit-line',
                              line,
                              linkedDrawdown:
                                mode === 'single' && drawdowns.length === 1
                                  ? drawdowns[0]
                                  : undefined,
                            })
                          }
                          aria-label={`Edit ${line.name}`}
                          className="p-2 rounded-full text-slate-500 dark:text-white/50 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingLine(line)}
                          aria-label={`Delete ${line.name}`}
                          className="p-2 rounded-full text-slate-500 dark:text-white/50 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Key Metrics Row */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-white/50">
                          {isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือ'}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white sensitive-value">
                          {formatTHB(summary.usedPrincipal)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500 dark:text-white/50">
                          {isEn
                            ? `Bill ${formatThaiMonthShort(activeMonth, lang)}`
                            : `ค่างวด ${formatThaiMonthShort(activeMonth, lang)}`}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-xl font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                          {formatTHB(
                            summary.thisMonthScheduled > 0
                              ? summary.thisMonthScheduled
                              : primaryItem?.amount ?? 0
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Single Clean Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-white/55 font-mono tabular-nums">
                        {mode === 'revolving' ? (
                          <>
                            <span>
                              {isEn
                                ? `Used ${Math.round(summary.utilizationPct)}% of ${formatTHB(line.creditLimit)}`
                                : `ใช้ไป ${Math.round(summary.utilizationPct)}% จากวงเงิน ${formatTHB(line.creditLimit)}`}
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {isEn
                                ? `Avail ${formatTHB(summary.availableLimit)}`
                                : `เหลือ ${formatTHB(summary.availableLimit)}`}
                            </span>
                          </>
                        ) : primaryAmort ? (
                          <>
                            <span>
                              {isEn
                                ? `Installment ${primaryAmort.paidCount}/${primaryAmort.totalInstallments}`
                                : `ผ่อนไปแล้ว ${primaryAmort.paidCount}/${primaryAmort.totalInstallments} งวด`}
                            </span>
                            <span>
                              {isEn
                                ? `Ends ${formatThaiMonthShort(primaryAmort.payoffMonthKey, lang)}`
                                : `หมดหนี้ ${formatThaiMonthShort(primaryAmort.payoffMonthKey, lang)}`}
                            </span>
                          </>
                        ) : (
                          <span>
                            {isEn ? 'Legacy balance (unscheduled)' : 'ยอดค้างเดิม (ยังไม่สร้างตารางงวด)'}
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            mode === 'revolving'
                              ? summary.utilizationPct >= 80
                                ? 'bg-rose-500'
                                : 'bg-sky-600 dark:bg-[#FAF8EC]'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                        />
                      </div>
                    </div>

                    {/* Legacy Initial Balance Quick Convert Banner (Zero-Loss Migration) */}
                    {summary.initialUsed > 0 && (
                      <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-amber-800 dark:text-amber-200 font-mono tabular-nums">
                          {isEn
                            ? `Unscheduled balance ${formatTHB(summary.initialUsed)}`
                            : `มียอดค้างเดิม ${formatTHB(summary.initialUsed)}`}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormModal({
                              kind: 'drawdown',
                              line,
                              prefillPrincipal: summary.initialUsed,
                              convertInitialUsed: true,
                            })
                          }
                          className="font-sans font-medium text-amber-900 dark:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                        >
                          {isEn ? 'Convert to schedule' : 'แปลงเป็นตารางผ่อน'}
                        </button>
                      </div>
                    )}

                    {/* Revolving Line Drawdowns Compact List */}
                    {mode === 'revolving' && (
                      <div className="space-y-2 pt-1 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-white/55">
                            {isEn
                              ? `Drawdowns (${drawdowns.length})`
                              : `รายการเบิกผ่อน (${drawdowns.length} ก้อน)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setFormModal({ kind: 'drawdown', line })}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>{isEn ? 'Add Drawdown' : 'เบิกผ่อนเพิ่ม'}</span>
                          </button>
                        </div>

                        {drawdowns.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-white/45 py-1">
                            {isEn
                              ? 'No drawdowns yet — click Add Drawdown to record an installment.'
                              : 'ยังไม่มีรายการเบิกผ่อน กด “เบิกผ่อนเพิ่ม” เพื่อเริ่มคำนวณค่างวด'}
                          </p>
                        ) : (
                          <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                            {drawdowns.map((dd) => {
                              const amort = buildInstallmentAmortization(dd, activeMonth);
                              const ddPaidThisMonth = dd.paidMonths.includes(activeMonth);
                              return (
                                <li
                                  key={dd.id}
                                  className="py-2 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-800 dark:text-white truncate">
                                      {dd.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-white/50 font-mono tabular-nums">
                                      {amort.paidCount}/{amort.totalInstallments}{' '}
                                      {isEn ? 'mo' : 'งวด'} · {isEn ? 'Rem' : 'เหลือ'}{' '}
                                      {formatTHB(amort.remainingPrincipal)}
                                      {ddPaidThisMonth && (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          {' '}
                                          · {isEn ? 'Paid' : 'จ่ายแล้ว'}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                                      {formatTHB(dd.amount)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setScheduleItem(dd)}
                                      aria-label={`Schedule ${dd.name}`}
                                      className="p-1.5 rounded-full text-slate-500 dark:text-white/50 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormModal({
                                          kind: 'drawdown',
                                          line,
                                          editingItem: dd,
                                        })
                                      }
                                      aria-label={`Edit ${dd.name}`}
                                      className="p-1.5 rounded-full text-slate-500 dark:text-white/50 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteDrawdown(dd.id)}
                                      aria-label={`Delete ${dd.name}`}
                                      className="p-1.5 rounded-full text-slate-500 dark:text-white/50 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/12 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* 3 Focused Primary Actions */}
                    <div className="pt-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center gap-2">
                      {/* Action 1: Pay This Month OR Paid + 1-Click Undo */}
                      {isMonthSettled ? (
                        <button
                          type="button"
                          onClick={() => handleUndoMonthPayment(summary)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-600/25 dark:border-emerald-400/25 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                          title={
                            isEn
                              ? 'Click to undo payment & refund cash account'
                              : 'คลิกเพื่อยกเลิกการจ่ายเดือนนี้และคืนเงินกลับบัญชี'
                          }
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Paid' : 'จ่ายแล้ว'}</span>
                          <RotateCcw className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                        </button>
                      ) : hasDueToPay ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPayModal({
                              summary,
                              initialTab: 'pay',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Pay Bill' : 'จ่ายงวดนี้'}</span>
                        </button>
                      ) : null}

                      {/* Action 2: Prepay / Early Payoff */}
                      {activeDrawdowns.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayModal({
                              summary,
                              initialTab: 'prepay',
                              focusItemId: activeDrawdowns[0]?.id,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-800 dark:text-white hover:bg-slate-900/10 dark:hover:bg-white/14 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Prepay / Close' : 'โปะเพิ่ม / ปิดยอด'}</span>
                        </button>
                      )}

                      {/* Action 3: Amortization Schedule */}
                      {primaryItem && (
                        <button
                          type="button"
                          onClick={() => setScheduleItem(primaryItem)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-700 dark:text-white/80 hover:bg-slate-900/10 dark:hover:bg-white/14 transition-colors cursor-pointer whitespace-nowrap ml-auto"
                        >
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Schedule' : 'ตารางผ่อน'}</span>
                        </button>
                      )}

                      {/* Direct Early Payoff shortcut when only 1 active drawdown & no schedule shown */}
                      {!primaryItem && activeDrawdowns[0] && (
                        <button
                          type="button"
                          onClick={() => onOpenEarlyPayoff(activeDrawdowns[0])}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-700 dark:text-white/80 hover:bg-slate-900/10 dark:hover:bg-white/14 transition-colors cursor-pointer whitespace-nowrap ml-auto"
                        >
                          <Scissors className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Early Payoff' : 'ปิดยอด'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Collapsible Reversible Payment & Prepayment History */}
          {sortedPayments.length > 0 && (
            <section className="glass-panel rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-800 dark:text-white/90">
                  {isEn
                    ? `Loan Payment & Prepayment History (${sortedPayments.length})`
                    : `ประวัติการจ่ายงวด & โปะเงินต้น (${sortedPayments.length} รายการ)`}
                </div>
                {showHistory ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 dark:text-white/55" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 dark:text-white/55" aria-hidden="true" />
                )}
              </button>

              {showHistory && (
                <ul className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                  {sortedPayments.slice(0, 20).map((pay) => {
                    const loanName = lineNameMap.get(pay.loanLineId) ?? (isEn ? 'Loan' : 'สินเชื่อ');
                    const assetName = pay.assetId ? assetNameMap.get(pay.assetId) : undefined;
                    return (
                      <li
                        key={pay.id}
                        className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-white truncate">
                            {loanName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-white/50 flex flex-wrap items-center gap-x-1.5">
                            <span>{formatDateDisplay(pay.date, lang)}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                pay.kind === 'prepayment'
                                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  : ''
                              }
                            >
                              {pay.kind === 'prepayment'
                                ? isEn
                                  ? 'Extra Principal'
                                  : 'โปะตัดเงินต้น'
                                : isEn
                                ? 'Monthly Payment'
                                : 'จ่ายค่างวด'}
                            </span>
                            {assetName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{assetName}</span>
                              </>
                            )}
                            {pay.note && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[160px]">{pay.note}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            {formatTHB(pay.amount)}
                          </span>
                          {onDeleteLoanPayment && (
                            <button
                              type="button"
                              onClick={() => onDeleteLoanPayment(pay.id)}
                              title={
                                isEn
                                  ? 'Reverse payment & refund cash account'
                                  : 'ยกเลิกรายการนี้และคืนเงินกลับบัญชี'
                              }
                              aria-label={`Reverse payment ${pay.amount}`}
                              className="p-1.5 rounded-full text-slate-500 dark:text-white/50 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      {/* Modular Add/Edit Loan & Drawdown Modal */}
      <LoanFormModal
        modalState={formModal}
        lang={lang}
        activeMonth={activeMonth}
        cashAccounts={cashAccounts}
        defaultCashAssetId={defaultCashAssetId}
        hasCashAccounts={hasCashAccounts}
        spendableCash={spendableCash}
        onClose={() => setFormModal(null)}
        onSaveLoanLine={onSaveLoanLine}
        onSaveDrawdown={onSaveDrawdown}
      />

      {/* Modular Pay Monthly Bill & Prepay Principal Modal */}
      <LoanPayModal
        modalState={payModal}
        lang={lang}
        activeMonth={activeMonth}
        cashAccounts={cashAccounts}
        defaultCashAssetId={defaultCashAssetId}
        onClose={() => setPayModal(null)}
        onPayLoanInstallments={onPayLoanInstallments}
        onAddExtraPrepayment={onAddExtraPrepayment}
        onOpenEarlyPayoff={onOpenEarlyPayoff}
      />

      {/* Amortization Schedule Modal */}
      {scheduleItem && (
        <InstallmentAmortizationModal
          item={scheduleItem}
          activeMonth={activeMonth}
          lang={lang}
          onClose={() => setScheduleItem(null)}
        />
      )}

      {/* Safe Delete Loan Confirmation Modal */}
      {deletingLine && (
        <ModalPortal onClose={() => setDeletingLine(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/75 backdrop-blur-md"
            onClick={() => setDeletingLine(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-sm glass-window rounded-[26px] p-6 space-y-4 text-slate-900 dark:text-white animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-semibold">
                  {isEn ? `Delete "${deletingLine.name}"?` : `ลบสินเชื่อ "${deletingLine.name}"?`}
                </h3>
                <button
                  type="button"
                  onClick={() => setDeletingLine(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="p-1 rounded-full text-slate-500 dark:text-white/50 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-white/65 leading-relaxed">
                {isEn
                  ? 'Choose whether to remove linked monthly installments as well, or keep them as standalone bills.'
                  : 'เลือกว่าจะลบรายการผ่อนรายเดือนที่ผูกอยู่ไปด้วยเลย หรือเก็บไว้เป็นรายการผ่อนทั่วไป'}
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLoanLine(deletingLine.id, true);
                    setDeletingLine(null);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  {isEn ? 'Delete loan & linked monthly bills' : 'ลบสินเชื่อพร้อมรายการผ่อนทั้งหมด'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLoanLine(deletingLine.id, false);
                    setDeletingLine(null);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-800 dark:text-white hover:bg-slate-900/12 dark:hover:bg-white/14 transition-colors cursor-pointer"
                >
                  {isEn ? 'Delete loan only (keep monthly bills)' : 'ลบเฉพาะวงเงิน (เก็บรายการผ่อนไว้)'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
