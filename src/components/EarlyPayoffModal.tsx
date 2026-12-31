import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  RotateCcw,
  Scissors,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CreditCardItem,
  DebtItem,
  InstallmentEarlyPayoff,
} from '../types/debt';
import {
  calculateEarlyPayoffQuote,
  formatDateDisplay,
  formatTHB,
  formatThaiMonthFull,
  getTodayDateKey,
  resolveCardTransactionBilling,
  roundCurrency,
} from '../utils/debtMath';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface EarlyPayoffModalProps {
  item: DebtItem | null;
  activeMonth: string;
  lang: AppLanguage;
  creditCard?: CreditCardItem;
  assets: AssetItem[];
  defaultCashAssetId?: string;
  onClose: () => void;
  onConfirmPayoff: (itemId: string, payoff: InstallmentEarlyPayoff) => void;
  onUndoPayoff?: (itemId: string) => void;
}

export function EarlyPayoffModal({
  item,
  activeMonth,
  lang,
  creditCard,
  assets,
  defaultCashAssetId,
  onClose,
  onConfirmPayoff,
  onUndoPayoff,
}: EarlyPayoffModalProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();

  const cashAccounts = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  const [payoffDate, setPayoffDate] = useState<string>(todayKey);
  const [settledImmediately, setSettledImmediately] = useState<boolean>(true);
  const [assetId, setAssetId] = useState<string>('');
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!item) return;
    setPayoffDate(item.earlyPayoff?.date ?? todayKey);
    setSettledImmediately(item.earlyPayoff ? item.earlyPayoff.settledImmediately : true);
    setAssetId(
      item.earlyPayoff?.assetId ??
        (defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)
          ? defaultCashAssetId
          : cashAccounts[0]?.id ?? '')
    );
    setNote(item.earlyPayoff?.note ?? '');
  }, [item, todayKey, defaultCashAssetId, cashAccounts]);

  const quote = useMemo(
    () => (item ? calculateEarlyPayoffQuote(item, activeMonth) : null),
    [item, activeMonth]
  );

  const billingInfo = useMemo(() => {
    if (!creditCard || !payoffDate) return null;
    return resolveCardTransactionBilling(creditCard, payoffDate);
  }, [creditCard, payoffDate]);

  const effectiveMonthKey = useMemo(() => {
    if (!settledImmediately && billingInfo) {
      return billingInfo.statementMonth;
    }
    return payoffDate ? payoffDate.slice(0, 7) : activeMonth;
  }, [settledImmediately, billingInfo, payoffDate, activeMonth]);

  const selectedAsset = useMemo(
    () => cashAccounts.find((a) => a.id === assetId),
    [cashAccounts, assetId]
  );

  if (!item || !quote) return null;

  const isAlreadyClosed = Boolean(item.earlyPayoff);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (quote.isAlreadyCompleted && !isAlreadyClosed) return;

    const payload: InstallmentEarlyPayoff = {
      date: payoffDate || todayKey,
      monthKey: effectiveMonthKey,
      principalClosed: quote.remainingPrincipal,
      nextMonthInterest: quote.nextMonthInterest,
      totalAmount: quote.totalPayoff,
      interestSaved: quote.interestSaved,
      settledImmediately,
      assetId: settledImmediately && assetId ? assetId : undefined,
      note: note.trim() || undefined,
    };

    onConfirmPayoff(item.id, payload);
    onClose();
  };

  return (
    <ModalPortal onClose={onClose}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="early-payoff-title"
          className="glass-window rounded-[28px] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/12 dark:bg-[#FAF8EC]/12 text-sky-700 dark:text-[#FAF8EC] inline-flex items-center justify-center shrink-0">
                <Scissors className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="early-payoff-title"
                  className="text-base font-semibold text-slate-900 dark:text-white truncate"
                >
                  {isEn ? 'Early Lump-Sum Payoff' : 'ปิดยอดผ่อนแบบตัดจบ'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {item.name}
                  {creditCard ? ` · ${creditCard.name}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-8 h-8 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {isAlreadyClosed && item.earlyPayoff ? (
            <div className="p-6 space-y-5">
              <div className="rounded-2xl bg-emerald-500/12 border border-emerald-600/25 dark:border-emerald-400/25 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn ? 'This installment has been closed early' : 'ปิดยอดผ่อนแบบตัดจบแล้ว'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <div className="text-slate-500 dark:text-white/55">
                      {isEn ? 'Payoff Date' : 'วันที่ปิดยอด'}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {formatDateDisplay(item.earlyPayoff.date, lang)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-white/55">
                      {isEn ? 'Total Closed' : 'ยอดปิดตัดจบสุทธิ'}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-white sensitive-value">
                      {formatTHB(item.earlyPayoff.totalAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-white/55">
                      {isEn ? 'Principal Closed' : 'เงินต้นที่ปิด'}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-800 dark:text-white/85 sensitive-value">
                      {formatTHB(item.earlyPayoff.principalClosed)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-white/55">
                      {isEn ? 'Next-Month Interest (1 mo)' : 'ดอกเบี้ยเดือนถัดไป (1 เดือน)'}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-800 dark:text-white/85 sensitive-value">
                      {formatTHB(item.earlyPayoff.nextMonthInterest)}
                    </div>
                  </div>
                </div>
                {item.earlyPayoff.interestSaved > 0 && (
                  <div className="pt-2 border-t border-emerald-600/20 dark:border-emerald-400/20 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                    {isEn ? 'Interest saved:' : 'ประหยัดดอกเบี้ยได้:'}{' '}
                    <span className="font-mono tabular-nums sensitive-value">
                      {formatTHB(item.earlyPayoff.interestSaved)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                {onUndoPayoff && (
                  <button
                    type="button"
                    onClick={() => {
                      onUndoPayoff(item.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 rounded-full transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    {isEn ? 'Undo Early Payoff' : 'ยกเลิกการปิดยอดตัดจบ'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Done' : 'ปิดหน้าต่าง'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Formula Breakdown Box */}
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-4 space-y-2.5">
                <div className="text-xs font-medium text-slate-600 dark:text-white/60">
                  {isEn
                    ? 'Closing Quote (Remaining Principal + 1 Month Next Interest)'
                    : 'คำนวณยอดปิดตัดจบ (เงินต้นคงเหลือ + ดอกเบี้ยเดือนถัดไป 1 เดือนเดียว)'}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-700 dark:text-white/80">
                    <span>{isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือทั้งหมด'}</span>
                    <span className="font-mono tabular-nums font-medium sensitive-value">
                      {formatTHB(quote.remainingPrincipal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700 dark:text-white/80">
                    <span>
                      {isEn
                        ? '+ Next-Month Interest (1 month only)'
                        : '+ ดอกเบี้ยเดือนถัดไป (คิดเพียง 1 เดือน)'}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-amber-700 dark:text-amber-300 sensitive-value">
                      +{formatTHB(quote.nextMonthInterest)}
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-baseline justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {isEn ? 'Total Early Payoff' : 'ยอดปิดตัดจบสุทธิ'}
                  </span>
                  <span className="font-mono tabular-nums text-xl font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                    {formatTHB(quote.totalPayoff)}
                  </span>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {isEn
                      ? `Saves ${formatTHB(quote.interestSaved)} interest`
                      : `ประหยัดดอกเบี้ยได้ ${formatTHB(quote.interestSaved)}`}
                  </span>
                  <span className="font-mono tabular-nums">
                    {isEn
                      ? `Clears ${quote.remainingInstallmentsCleared} remaining mos`
                      : `ตัดจบ ${quote.remainingInstallmentsCleared} งวดที่เหลือทันที`}
                  </span>
                </div>
              </div>

              {/* Payoff Date */}
              <div>
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Payoff Date' : 'วันที่ปิดยอดตัดจบ'}
                </span>
                <ThaiDatePicker
                  value={payoffDate}
                  onChange={(d) => d && setPayoffDate(d)}
                  lang={lang}
                  allowClear={false}
                />
              </div>

              {/* Settlement Method */}
              <div className="space-y-2.5">
                <span className="block text-xs text-slate-600 dark:text-white/65">
                  {isEn ? 'How should this payoff be settled?' : 'รูปแบบการชำระยอดปิดตัดจบ'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSettledImmediately(true)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      settledImmediately
                        ? 'bg-sky-600/10 dark:bg-[#FAF8EC]/12 border-sky-600 dark:border-[#FAF8EC] text-slate-900 dark:text-white'
                        : 'bg-white/60 dark:bg-white/[0.03] border-slate-900/12 dark:border-white/10 text-slate-600 dark:text-white/65 hover:border-slate-900/25 dark:hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isEn ? 'Pay & Close Now' : 'ชำระทันที & คืนวงเงิน'}</span>
                    </div>
                    <p className="mt-1 text-[11px] opacity-80 leading-relaxed">
                      {isEn
                        ? 'Deduct from cash/bank now and restore card limit immediately.'
                        : 'ตัดยอดจากบัญชีเงินสด/ธนาคารและคืนวงเงินบัตรทันที'}
                    </p>
                  </button>

                  {creditCard && (
                    <button
                      type="button"
                      onClick={() => setSettledImmediately(false)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        !settledImmediately
                          ? 'bg-sky-600/10 dark:bg-[#FAF8EC]/12 border-sky-600 dark:border-[#FAF8EC] text-slate-900 dark:text-white'
                          : 'bg-white/60 dark:bg-white/[0.03] border-slate-900/12 dark:border-white/10 text-slate-600 dark:text-white/65 hover:border-slate-900/25 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{isEn ? 'Bill to Card Statement' : 'รวมเข้าบิลบัตรรอบนี้'}</span>
                      </div>
                      <p className="mt-1 text-[11px] opacity-80 leading-relaxed">
                        {isEn
                          ? `Include in ${formatThaiMonthFull(effectiveMonthKey, lang)} card bill; stops future months.`
                          : `เรียกเก็บครั้งเดียวในบิล ${formatThaiMonthFull(effectiveMonthKey, lang)} และหยุดงวดถัดไป`}
                      </p>
                    </button>
                  )}
                </div>

                {!settledImmediately && billingInfo?.rolledOver && creditCard && (
                  <p className="text-[11px] text-sky-700 dark:text-sky-300">
                    {isEn
                      ? `After statement day (${creditCard.statementDay}) — payoff rolls into ${formatThaiMonthFull(billingInfo.statementMonth, lang)} bill.`
                      : `เลยวันสรุปยอดบัตร (วันที่ ${creditCard.statementDay}) — ยอดปิดจะยกไปเรียกเก็บในรอบ ${formatThaiMonthFull(billingInfo.statementMonth, lang)}`}
                  </p>
                )}
              </div>

              {/* Cash Account Selector when paying immediately */}
              {settledImmediately && (
                <div className="space-y-1.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn
                        ? 'Deduct from Cash / Bank Account (optional)'
                        : 'ตัดยอดจากบัญชีเงินสด / ธนาคาร (ไม่บังคับ)'}
                    </span>
                    <select
                      value={assetId}
                      onChange={(e) => setAssetId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    >
                      <option value="" className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                        {isEn
                          ? 'Mark closed without deducting an account'
                          : 'ปิดยอดโดยไม่หักยอดบัญชีเงินสด'}
                      </option>
                      {cashAccounts.map((acc) => (
                        <option
                          key={acc.id}
                          value={acc.id}
                          className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                        >
                          {acc.name} ({formatTHB(acc.amount)})
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedAsset && (
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/55 flex items-center justify-between px-1">
                      <span>{isEn ? 'Balance after payoff:' : 'ยอดคงเหลือในบัญชีหลังปิดยอด:'}</span>
                      <span
                        className={
                          selectedAsset.amount - quote.totalPayoff < 0
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'text-slate-800 dark:text-white/85 font-semibold'
                        }
                      >
                        {formatTHB(roundCurrency(selectedAsset.amount - quote.totalPayoff))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Note */}
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isEn ? 'e.g. Call center lump-sum payoff' : 'เช่น โทรปิดยอดกับธนาคารล่วงหน้า'
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              {/* Footer Actions */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-white/70 hover:text-slate-950 dark:hover:text-white rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  disabled={quote.isAlreadyCompleted}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-sky-700 dark:hover:bg-white disabled:opacity-40 rounded-full transition-colors cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? 'Confirm Early Payoff' : 'ยืนยันปิดยอดตัดจบ'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
