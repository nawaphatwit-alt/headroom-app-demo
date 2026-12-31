import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Circle, Sparkles, X } from 'lucide-react';
import { AppLanguage, DebtItem } from '../types/debt';
import {
  buildInstallmentAmortization,
  formatDateDisplay,
  formatThaiMonthShort,
  formatTHB,
  roundCurrency,
} from '../utils/debtMath';
import { ModalPortal } from './ModalPortal';

interface InstallmentAmortizationDetailProps {
  item: DebtItem;
  activeMonth: string;
  lang: AppLanguage;
}

export function getInterestRateLabel(
  interestType: 'zero' | 'flat' | 'effective',
  annualRate: number,
  lang: AppLanguage
): string {
  const isEn = lang === 'en';
  if (interestType === 'zero' || annualRate <= 0) {
    return isEn ? '0% Interest' : 'ดอกเบี้ย 0%';
  }
  const rateText = `${Number(annualRate.toFixed(2))}%`;
  if (interestType === 'flat') {
    return isEn ? `Flat ${rateText}/yr` : `คงที่ ${rateText}/ปี`;
  }
  return isEn ? `Effective ${rateText}/yr` : `ลดต้นลดดอก ${rateText}/ปี`;
}

export function InstallmentAmortizationDetail({
  item,
  activeMonth,
  lang,
}: InstallmentAmortizationDetailProps) {
  const isEn = lang === 'en';
  const [rowFilter, setRowFilter] = useState<'all' | 'remaining'>('all');

  const schedule = useMemo(
    () => buildInstallmentAmortization(item, activeMonth),
    [item, activeMonth]
  );

  // Reset filter to 'all' if user switches to a completed item
  useEffect(() => {
    if (schedule.remainingCount === 0 && rowFilter === 'remaining') {
      setRowFilter('all');
    }
  }, [schedule.itemId, schedule.remainingCount, rowFilter]);

  const visibleRows = useMemo(() => {
    if (rowFilter === 'remaining') {
      return schedule.rows.filter((r) => r.status !== 'paid');
    }
    return schedule.rows;
  }, [schedule.rows, rowFilter]);

  const visibleTotals = useMemo(() => {
    let payment = 0;
    let principal = 0;
    let interest = 0;
    for (const row of visibleRows) {
      payment = roundCurrency(payment + row.payment);
      principal = roundCurrency(principal + row.principalPart);
      interest = roundCurrency(interest + row.interestPart);
    }
    return { payment, principal, interest };
  }, [visibleRows]);

  const principalSharePct =
    schedule.totalPayable > 0
      ? Math.min(100, (schedule.originalPrincipal / schedule.totalPayable) * 100)
      : 100;
  const interestSharePct = Math.max(0, 100 - principalSharePct);
  const progressPct =
    schedule.totalInstallments > 0
      ? Math.round((schedule.paidCount / schedule.totalInstallments) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-white/55">
            {isEn ? 'Original Principal' : 'เงินต้นตั้งต้น'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white sensitive-value">
            {formatTHB(schedule.originalPrincipal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-white/45 truncate">
            {getInterestRateLabel(schedule.interestType, schedule.annualRate, lang)}
          </div>
        </div>

        <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-white/55">
            {isEn ? 'Principal Paid' : 'ตัดเงินต้นไปแล้ว'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
            {formatTHB(schedule.principalPaidToDate)}
          </div>
          <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/50">
            {schedule.paidCount}/{schedule.totalInstallments}{' '}
            {isEn ? 'mos' : 'งวด'} ({progressPct}%)
          </div>
        </div>

        <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-white/55">
            {isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือ'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
            {formatTHB(schedule.remainingPrincipal)}
          </div>
          <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/50 sensitive-value">
            {schedule.remainingInterest > 0
              ? isEn
                ? `+ ${formatTHB(schedule.remainingInterest)} int. left`
                : `+ ดอกเบี้ยคงเหลือ ${formatTHB(schedule.remainingInterest)}`
              : isEn
              ? 'No remaining interest'
              : 'ไม่มีดอกเบี้ยคงค้าง'}
          </div>
        </div>

        <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-white/55">
            {isEn ? 'Payoff Countdown' : 'ระยะเวลาผ่อนหมด'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
            {schedule.isCompleted
              ? isEn
                ? 'Paid Off'
                : 'ผ่อนครบแล้ว'
              : isEn
              ? `${schedule.remainingCount} mos left`
              : `เหลือ ${schedule.remainingCount} เดือน`}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-white/55 truncate">
            {schedule.isCompleted
              ? isEn
                ? `Finished ${formatThaiMonthShort(schedule.payoffMonthKey, lang)}`
                : `งวดสุดท้าย ${formatThaiMonthShort(schedule.payoffMonthKey, lang)}`
              : isEn
              ? `Final: ${formatThaiMonthShort(schedule.payoffMonthKey, lang)} · Free ${formatThaiMonthShort(schedule.freeMonthKey, lang)}`
              : `หมดงวด ${formatThaiMonthShort(schedule.payoffMonthKey, lang)} · โล่ง ${formatThaiMonthShort(schedule.freeMonthKey, lang)}`}
          </div>
        </div>
      </div>

      {/* Principal vs Interest Split Bar + Filter Toggle */}
      <div className="rounded-2xl bg-white/50 dark:bg-white/[0.03] border border-slate-900/10 dark:border-white/10 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 dark:text-white/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400" aria-hidden="true" />
              <span>
                {isEn ? 'Principal' : 'เงินต้น'}{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white sensitive-value">
                  {formatTHB(schedule.originalPrincipal)}
                </strong>{' '}
                <span className="font-mono text-slate-500 dark:text-white/50">({Math.round(principalSharePct)}%)</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-300" aria-hidden="true" />
              <span>
                {isEn ? 'Total Interest' : 'ดอกเบี้ยรวม'}{' '}
                <strong className="font-mono tabular-nums text-amber-800 dark:text-amber-200 sensitive-value">
                  {formatTHB(schedule.totalInterest)}
                </strong>{' '}
                <span className="font-mono text-slate-500 dark:text-white/50">({Math.round(interestSharePct)}%)</span>
              </span>
            </span>
          </div>

          {schedule.paidCount > 0 && schedule.remainingCount > 0 && (
            <div
              className="inline-flex items-center p-0.5 rounded-full bg-white/80 dark:bg-black/35 border border-slate-900/10 dark:border-white/10"
              role="group"
              aria-label={isEn ? 'Filter schedule rows' : 'กรองงวดในตารางผ่อน'}
            >
              <button
                type="button"
                onClick={() => setRowFilter('all')}
                className={`px-3 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
                  rowFilter === 'all'
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {isEn ? `All (${schedule.totalInstallments})` : `ทั้งหมด (${schedule.totalInstallments})`}
              </button>
              <button
                type="button"
                onClick={() => setRowFilter('remaining')}
                className={`px-3 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
                  rowFilter === 'remaining'
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {isEn ? `Remaining (${schedule.remainingCount})` : `เหลืออีก (${schedule.remainingCount})`}
              </button>
            </div>
          )}
        </div>

        <div className="h-2 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/10 overflow-hidden flex">
          <div
            style={{ width: `${principalSharePct}%` }}
            className="h-full bg-emerald-400 transition-all duration-300"
          />
          {interestSharePct > 0 && (
            <div
              style={{ width: `${interestSharePct}%` }}
              className="h-full bg-amber-300 transition-all duration-300"
            />
          )}
        </div>

        {schedule.estimatedPrincipal && (
          <p className="text-[11px] text-slate-500 dark:text-white/50">
            {isEn
              ? 'Estimated from monthly payment × total installments (0% assumed). Edit this debt to enter exact principal and interest rate.'
              : 'คำนวณจากยอดผ่อนต่อเดือน × จำนวนงวด (ยังไม่ได้ระบุเงินต้น/อัตราดอกเบี้ย) สามารถกดแก้ไขรายการหนี้เพื่อระบุเงินต้นและดอกเบี้ยจริงได้'}
          </p>
        )}
      </div>

      {/* Month-by-Month Amortization Schedule Table */}
      <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 overflow-hidden bg-white/65 dark:bg-black/25">
        <div className="max-h-[380px] overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#151618] border-b border-slate-900/10 dark:border-white/10 text-[11px] text-slate-500 dark:text-white/55">
              <tr>
                <th className="py-2.5 pl-4 pr-2 font-medium whitespace-nowrap">
                  {isEn ? '#' : 'งวด'}
                </th>
                <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                  {isEn ? 'Month' : 'เดือน/ปี'}
                </th>
                <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                  {isEn ? 'Status' : 'สถานะ'}
                </th>
                <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                  {isEn ? 'Payment' : 'ค่างวดรวม'}
                </th>
                <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                  {isEn ? 'Principal' : 'ชำระเข้าต้น'}
                </th>
                <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                  {isEn ? 'Interest' : 'ดอกเบี้ย'}
                </th>
                <th className="py-2.5 pl-2.5 pr-4 font-medium text-right whitespace-nowrap">
                  {isEn ? 'Remaining' : 'ต้นคงเหลือ'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.06]">
              {visibleRows.map((row) => {
                const isPaid = row.status === 'paid';
                const isCurrent = row.status === 'current';
                return (
                  <tr
                    key={row.installmentNumber}
                    className={`transition-colors ${
                      isCurrent
                        ? 'bg-sky-500/10 dark:bg-[#FAF8EC]/[0.09] text-slate-900 dark:text-white'
                        : isPaid
                        ? 'text-slate-500 dark:text-white/55 hover:bg-white/70 dark:hover:bg-white/[0.02]'
                        : 'text-slate-800 dark:text-white/90 hover:bg-white/75 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2 font-mono tabular-nums whitespace-nowrap">
                      <span className={isCurrent ? 'font-semibold text-sky-700 dark:text-[#FAF8EC]' : ''}>
                        {row.installmentNumber}/{schedule.totalInstallments}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <div className={isCurrent ? 'font-semibold text-sky-700 dark:text-[#FAF8EC]' : ''}>
                        {formatThaiMonthShort(row.monthKey, lang)}
                      </div>
                      {row.paymentDate && (
                        <div className="text-[10px] font-mono text-slate-400 dark:text-white/45">
                          {formatDateDisplay(row.paymentDate, lang)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      {row.isEarlyPayoffRow ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Closed Early' : 'ปิดยอดตัดจบ'}</span>
                        </span>
                      ) : isPaid ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300/85">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Paid' : 'จ่ายแล้ว'}</span>
                        </span>
                      ) : isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-sky-700 dark:text-[#FAF8EC] font-medium">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'This Month' : 'งวดเดือนนี้'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-white/45">
                          <Circle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Upcoming' : 'รอชำระ'}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap sensitive-value">
                      <div>{formatTHB(row.payment)}</div>
                      {row.extraPrepayment && row.extraPrepayment > 0 && (
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-300">
                          +{isEn ? 'Extra' : 'โปะ'} {formatTHB(row.extraPrepayment)}
                        </div>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap sensitive-value ${
                        isPaid ? 'text-emerald-700/75 dark:text-emerald-300/70' : 'text-emerald-700 dark:text-emerald-300 font-medium'
                      }`}
                    >
                      {formatTHB(row.principalPart)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap sensitive-value text-amber-800 dark:text-amber-200/85">
                      {row.interestPart > 0 ? formatTHB(row.interestPart) : '—'}
                    </td>
                    <td className="py-2.5 pl-2.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap sensitive-value font-medium">
                      {formatTHB(row.remainingPrincipal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="sticky bottom-0 bg-slate-100/95 dark:bg-[#151618] border-t border-slate-900/15 dark:border-white/15 text-xs font-semibold text-slate-900 dark:text-white">
              <tr>
                <td colSpan={3} className="py-2.5 pl-4 pr-2 text-slate-700 dark:text-white/75">
                  {rowFilter === 'remaining'
                    ? isEn
                      ? `Remaining Total (${visibleRows.length} mos)`
                      : `รวมงวดที่เหลือ (${visibleRows.length} งวด)`
                    : isEn
                    ? `Full Term Total (${visibleRows.length} mos)`
                    : `รวมตลอดสัญญา (${visibleRows.length} งวด)`}
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums sensitive-value">
                  {formatTHB(visibleTotals.payment)}
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 sensitive-value">
                  {formatTHB(visibleTotals.principal)}
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-amber-800 dark:text-amber-200 sensitive-value">
                  {visibleTotals.interest > 0 ? formatTHB(visibleTotals.interest) : '—'}
                </td>
                <td className="py-2.5 pl-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-white/60">
                  {formatTHB(0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

interface InstallmentAmortizationModalProps {
  item: DebtItem | null;
  activeMonth: string;
  lang: AppLanguage;
  onClose: () => void;
}

export function InstallmentAmortizationModal({
  item,
  activeMonth,
  lang,
  onClose,
}: InstallmentAmortizationModalProps) {
  const isEn = lang === 'en';
  if (!item) return null;

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/80 backdrop-blur-md overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="amortization-modal-title"
      >
        <div
          className="w-full sm:max-w-3xl glass-window rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 space-y-5 animate-panel-enter max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="amortization-modal-title"
                  className="text-lg font-semibold text-slate-900 dark:text-white truncate"
                >
                  {item.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                  {isEn
                    ? 'Installment Amortization — Principal vs. Interest & Payoff Schedule'
                    : 'ตารางผ่อนชำระรายงวด — ตัดเงินต้น ดอกเบี้ย และจำนวนเดือนคงเหลือ'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-8 h-8 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <InstallmentAmortizationDetail item={item} activeMonth={activeMonth} lang={lang} />
        </div>
      </div>
    </ModalPortal>
  );
}
