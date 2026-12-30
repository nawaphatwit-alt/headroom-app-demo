import { useEffect, useMemo } from 'react';
import { Printer, X } from 'lucide-react';
import { AppLanguage, FinanceState, MonthSummary } from '../types/debt';
import {
  buildMonthlyExpenseAnalytics,
  buildReceivablesSummary,
  buildWealthAnalytics,
  formatTHB,
  formatThaiMonthFull,
  getAssetCategoryLabel,
  getCardTypeLabel,
  getCategoryLabel,
  getCreditCardUsage,
  getExpenseCategoryLabel,
  getVerdictCopy,
} from '../utils/debtMath';

interface MonthlyReportModalProps {
  isOpen: boolean;
  lang: AppLanguage;
  activeMonth: string;
  state: FinanceState;
  summary: MonthSummary;
  onClose: () => void;
}

export function MonthlyReportModal({
  isOpen,
  lang,
  activeMonth,
  state,
  summary,
  onClose,
}: MonthlyReportModalProps) {
  const isEn = lang === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const expenseAnalytics = useMemo(
    () => buildMonthlyExpenseAnalytics(state.expenses, activeMonth, state.livingExpense),
    [state.expenses, activeMonth, state.livingExpense]
  );

  const cardRows = useMemo(
    () =>
      state.creditCards.map((card) => ({
        card,
        usage: getCreditCardUsage(
          card,
          state.items,
          activeMonth,
          state.expenses,
          state.cardPayments ?? [],
          state.receivables ?? []
        ),
      })),
    [state.creditCards, state.items, state.expenses, state.cardPayments, state.receivables, activeMonth]
  );

  const wealth = useMemo(
    () => buildWealthAnalytics(state, summary, lang),
    [state, summary, lang]
  );

  const receivablesSummary = useMemo(
    () => buildReceivablesSummary(state.receivables ?? [], activeMonth),
    [state.receivables, activeMonth]
  );

  if (!isOpen) return null;

  const verdictCopy = getVerdictCopy(
    summary.verdict,
    lang,
    state.safeDsrLimit,
    state.cautionDsrLimit
  );
  const generatedAt = new Date().toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="print-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-report-title"
    >
      <div
        className="print-report-sheet w-full max-w-4xl bg-[#FAF8EC] text-[#181816] rounded-[28px] shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Action Toolbar (hidden when printing) */}
        <div className="no-print px-6 py-4 bg-[#181816] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="monthly-report-title" className="text-base font-semibold">
              {isEn ? 'Monthly Financial Statement (PDF)' : 'รายงานสรุปการเงินประจำเดือน (PDF)'}
            </h2>
            <p className="text-xs text-white/60">
              {isEn
                ? 'Optimized for A4 printing and Save as PDF.'
                : 'จัดหน้าสะอาดตาพร้อมพิมพ์หรือบันทึกเป็นไฟล์ PDF'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              {isEn ? 'Print / Save PDF' : 'พิมพ์ / บันทึก PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-8 h-8 rounded-full text-white/65 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Statement Body */}
        <div className="print-report-content p-6 sm:p-8 space-y-6 overflow-y-auto bg-white text-[#181816]">
          {/* Statement Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <div className="text-xs font-medium text-neutral-500">Headroom Personal Finance</div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 mt-0.5">
                {isEn
                  ? `Monthly Summary — ${formatThaiMonthFull(activeMonth, lang)}`
                  : `สรุปรายงานการเงินประจำเดือน ${formatThaiMonthFull(activeMonth, lang)}`}
              </h1>
            </div>
            <div className="text-right text-xs text-neutral-500">
              <div>
                {isEn ? 'Status: ' : 'สถานะหนี้: '}
                <span className="font-semibold text-neutral-900">{verdictCopy.label}</span>
              </div>
              <div className="mt-0.5">
                {isEn ? 'Generated' : 'ออกรายงานวันที่'} {generatedAt}
              </div>
            </div>
          </div>

          {/* 4-Column Executive KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-neutral-200">
            <div>
              <div className="text-xs text-neutral-500">
                {isEn ? 'Total Income' : 'รายได้รวมเดือนนี้'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-bold text-neutral-900">
                {formatTHB(summary.totalIncome)}
              </div>
            </div>

            <div>
              <div className="text-xs text-neutral-500">
                {isEn ? 'Monthly Debt (DSR)' : 'ภาระหนี้เดือนนี้ (DSR)'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-bold text-neutral-900">
                {formatTHB(summary.totalDebt)}
                {summary.totalIncome > 0 && (
                  <span className="text-xs font-normal text-neutral-500 ml-1">
                    ({Math.round(summary.dsrPercent)}%)
                  </span>
                )}
              </div>
              {summary.cardSwipeDue > 0 && (
                <div className="text-[10px] text-neutral-500 font-mono tabular-nums mt-0.5">
                  {isEn
                    ? `incl. ${formatTHB(summary.cardSwipeDue)} card cycle`
                    : `รวมยอดรูดบัตร ${formatTHB(summary.cardSwipeDue)}`}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs text-neutral-500">
                {isEn ? 'Actual Living Spend' : 'รายจ่ายกินอยู่จริง'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-bold text-neutral-900">
                {formatTHB(expenseAnalytics.totalSpent)}
                {state.livingExpense > 0 && (
                  <span className="text-xs font-normal text-neutral-500 ml-1">
                    / {formatTHB(state.livingExpense)}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs text-neutral-500">
                {isEn ? 'Headroom Left' : 'พื้นที่เงินเหลือ (Headroom)'}
              </div>
              <div
                className={`mt-1 font-mono tabular-nums text-xl font-bold ${
                  summary.headroom < 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatTHB(summary.headroom, true)}
              </div>
            </div>
          </div>

          {/* Section 1: Debt Obligations Table */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">
                {isEn ? '1. Debt & Recurring Bills' : '1. รายการหนี้และค่าใช้จ่ายประจำเดือน'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-neutral-500">
                {isEn ? 'Paid' : 'จ่ายแล้ว'} {formatTHB(summary.paidTotal)} ·{' '}
                {isEn ? 'Unpaid' : 'รอจ่าย'} {formatTHB(summary.unpaidTotal)}
              </span>
            </div>

            {summary.entries.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">
                {isEn ? 'No debt obligations in this month.' : 'ไม่มีรายการหนี้ในเดือนนี้'}
              </p>
            ) : (
              <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Item' : 'รายการ'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Category' : 'หมวด'}</th>
                      <th className="py-2.5 px-3 font-semibold text-center">
                        {isEn ? 'Due' : 'วันจ่าย'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-center">
                        {isEn ? 'Status' : 'สถานะ'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {isEn ? 'Amount' : 'ยอดจ่าย'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {summary.entries.map((entry) => (
                      <tr key={entry.item.id}>
                        <td className="py-2 px-3 font-medium text-neutral-900">
                          {entry.item.name}
                          {entry.currentInstallment && entry.totalInstallments
                            ? ` (${entry.currentInstallment}/${entry.totalInstallments})`
                            : ''}
                        </td>
                        <td className="py-2 px-3 text-neutral-600">
                          {getCategoryLabel(entry.item.category, lang)}
                        </td>
                        <td className="py-2 px-3 text-center font-mono tabular-nums text-neutral-600">
                          {entry.item.dueDay ?? '—'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={
                              entry.isPaid
                                ? 'text-emerald-700 font-medium'
                                : 'text-amber-700 font-medium'
                            }
                          >
                            {entry.isPaid
                              ? isEn
                                ? 'Paid'
                                : 'จ่ายแล้ว'
                              : isEn
                              ? 'Unpaid'
                              : 'รอจ่าย'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-neutral-900">
                          {formatTHB(entry.item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section 2: Daily Expenses by Category */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">
                {isEn
                  ? '2. Daily Living Expenses by Category'
                  : '2. สรุปรายจ่ายประจำวันแยกตามหมวดหมู่'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-neutral-500">
                {expenseAnalytics.monthExpenses.length} {isEn ? 'entries' : 'รายการ'} ·{' '}
                {formatTHB(expenseAnalytics.totalSpent)}
              </span>
            </div>

            {expenseAnalytics.totalSpent === 0 ? (
              <p className="text-xs text-neutral-500 py-2">
                {isEn
                  ? 'No daily expenses logged in this month.'
                  : 'ยังไม่มีการบันทึกรายจ่ายประจำวันในเดือนนี้'}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {expenseAnalytics.byCategory
                  .filter((c) => c.amount > 0)
                  .map((c) => (
                    <div
                      key={c.category}
                      className="border border-neutral-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-neutral-700 truncate">
                        {getExpenseCategoryLabel(c.category, lang)} ({c.count})
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-neutral-900 shrink-0">
                        {formatTHB(c.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* Section 3: Credit Cards & Credit Lines */}
          {cardRows.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-neutral-900">
                {isEn ? '3. Credit Cards & Credit Lines' : '3. สรุปบัตรเครดิตและวงเงินสินเชื่อ'}
              </h3>
              <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Card' : 'ชื่อบัตร'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Type' : 'ประเภท'}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {isEn ? 'Used' : 'ใช้ไป'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {isEn ? 'Limit' : 'วงเงิน'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {isEn ? 'Available' : 'คงเหลือ'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {cardRows.map(({ card, usage }) => (
                      <tr key={card.id}>
                        <td className="py-2 px-3 font-medium text-neutral-900">
                          {card.name}
                          {card.last4 ? ` ••${card.last4}` : ''}
                        </td>
                        <td className="py-2 px-3 text-neutral-600">
                          {getCardTypeLabel(card.cardType, lang)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-neutral-900">
                          {formatTHB(usage.usedCredit)} ({Math.round(usage.utilizationPct)}%)
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-neutral-600">
                          {formatTHB(card.creditLimit)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatTHB(usage.availableCredit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Section 4: Savings Goals */}
          {state.goals.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-neutral-900">
                {isEn ? '4. Savings Goals Progress' : '4. ความคืบหน้าเป้าหมายเก็บเงิน'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {state.goals.map((g) => {
                  const pct =
                    g.targetAmount > 0
                      ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100))
                      : 0;
                  return (
                    <div
                      key={g.id}
                      className="border border-neutral-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-neutral-900 truncate">{g.name}</span>
                      <span className="font-mono tabular-nums text-neutral-700 shrink-0">
                        {formatTHB(g.savedAmount)} / {formatTHB(g.targetAmount)} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 5: Net Worth & Regular Portfolio (Emergency Vault Excluded) */}
          {(state.assets.some((a) => !a.isEmergencyFund) || wealth.totalLiabilities > 0) && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-neutral-900">
                  {isEn
                    ? '5. Net Worth & Portfolio'
                    : '5. ทรัพย์สินสุทธิและพอร์ตหลัก'}
                </h3>
                <span className="text-xs font-mono tabular-nums text-neutral-500">
                  {isEn
                    ? 'Emergency Vault excluded'
                    : 'แยกตู้เซฟเงินสำรองฉุกเฉินออกแล้ว'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5">
                  <div className="text-[11px] text-neutral-500">
                    {isEn ? 'Net Worth' : 'ทรัพย์สินสุทธิ'}
                  </div>
                  <div
                    className={`mt-0.5 font-mono tabular-nums text-sm font-bold ${
                      wealth.netWorth < 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatTHB(wealth.netWorth, true)}
                  </div>
                </div>
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5">
                  <div className="text-[11px] text-neutral-500">
                    {isEn ? 'Total Assets' : 'ทรัพย์สินรวม'}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-neutral-900">
                    {formatTHB(wealth.totalAssets)}
                  </div>
                </div>
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5">
                  <div className="text-[11px] text-neutral-500">
                    {isEn ? 'Total Liabilities' : 'หนี้สินคงค้างรวม'}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-neutral-900">
                    {formatTHB(wealth.totalLiabilities)}
                  </div>
                </div>
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5">
                  <div className="text-[11px] text-neutral-500">
                    {isEn ? 'Emergency Vault' : 'ตู้เซฟเงินสำรอง'}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-neutral-700">
                    {isEn ? 'Hidden (Vault)' : 'ซ่อนแยกในตู้เซฟ'}
                  </div>
                </div>
              </div>

              {state.assets.some((a) => !a.isEmergencyFund) && (
                <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                        <th className="py-2 px-3 font-semibold">{isEn ? 'Asset' : 'ทรัพย์สิน'}</th>
                        <th className="py-2 px-3 font-semibold">{isEn ? 'Category' : 'ประเภท'}</th>
                        <th className="py-2 px-3 font-semibold">
                          {isEn ? 'Institution' : 'สถาบัน / ที่เก็บ'}
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          {isEn ? 'Value' : 'มูลค่า'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {state.assets
                        .filter((asset) => !asset.isEmergencyFund)
                        .map((asset) => (
                          <tr key={asset.id}>
                            <td className="py-2 px-3 font-medium text-neutral-900">
                              {asset.name}
                            </td>
                            <td className="py-2 px-3 text-neutral-600">
                              {getAssetCategoryLabel(asset.category, lang)}
                            </td>
                            <td className="py-2 px-3 text-neutral-600">
                              {asset.institution || '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-neutral-900">
                              {formatTHB(asset.amount)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Section 6: Money Lent / Receivables (Separate from personal Net Worth) */}
          {receivablesSummary.totalOutstanding > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-neutral-900">
                  {isEn
                    ? '6. Money Lent & Receivables'
                    : '6. สรุปเงินให้ยืม (แยกจากสินทรัพย์ส่วนตัว)'}
                </h3>
                <span className="text-xs font-mono tabular-nums text-neutral-500">
                  {isEn ? 'Outstanding' : 'ค้างรับรวม'}{' '}
                  {formatTHB(receivablesSummary.totalOutstanding)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-neutral-600">{isEn ? 'Cash Lent' : 'เงินสดให้ยืม'}</span>
                  <span className="font-mono tabular-nums font-semibold text-neutral-900">
                    {formatTHB(receivablesSummary.cashLentOutstanding)}
                  </span>
                </div>
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-neutral-600">{isEn ? 'Card Limit Lent' : 'รูดบัตรให้ยืม'}</span>
                  <span className="font-mono tabular-nums font-semibold text-amber-800">
                    {formatTHB(receivablesSummary.cardLentOutstanding)}
                  </span>
                </div>
                <div className="border border-neutral-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-neutral-600">
                    {isEn ? 'Repaid This Month' : 'รับคืนเดือนนี้'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {formatTHB(receivablesSummary.repaidThisMonth)}
                  </span>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
