import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Scissors, TrendingDown, Wallet, X } from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  DebtItem,
  InstallmentLoanLine,
  LoanExtraPrepayment,
  LoanPaymentRecord,
} from '../../types/debt';
import {
  buildInstallmentAmortization,
  formatCurrencyInputValue,
  formatTHB,
  formatThaiMonthShort,
  getTodayDateKey,
  LoanLineUsageSummary,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../../utils/debtMath';
import { ModalPortal } from '../ModalPortal';
import { ThaiDatePicker } from '../ThaiDatePicker';

export interface LoanInstallmentPaymentOptions {
  markDrawdownsPaid?: boolean;
  overpayTargetItemId?: string;
  overpayAmount?: number;
}

export interface LoanPayModalState {
  summary: LoanLineUsageSummary;
  initialTab: 'pay' | 'prepay';
  focusItemId?: string;
}

interface LoanPayModalProps {
  modalState: LoanPayModalState | null;
  lang: AppLanguage;
  activeMonth: string;
  cashAccounts: AssetItem[];
  defaultCashAssetId?: string;
  onClose: () => void;
  onPayLoanInstallments: (
    payment: LoanPaymentRecord,
    options?: LoanInstallmentPaymentOptions
  ) => void;
  onAddExtraPrepayment: (itemId: string, prepayment: LoanExtraPrepayment) => void;
  onOpenEarlyPayoff: (item: DebtItem) => void;
}

export function LoanPayModal({
  modalState,
  lang,
  activeMonth,
  cashAccounts,
  defaultCashAssetId,
  onClose,
  onPayLoanInstallments,
  onAddExtraPrepayment,
  onOpenEarlyPayoff,
}: LoanPayModalProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();

  const [tab, setTab] = useState<'pay' | 'prepay'>('pay');
  const [amountRaw, setAmountRaw] = useState('');
  const [extraTopUpRaw, setExtraTopUpRaw] = useState('');
  const [assetId, setAssetId] = useState('');
  const [payDate, setPayDate] = useState(todayKey);
  const [targetItemId, setTargetItemId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const preferredCashId = useMemo(() => {
    if (defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)) {
      return defaultCashAssetId;
    }
    return cashAccounts[0]?.id ?? '';
  }, [cashAccounts, defaultCashAssetId]);

  const activeDrawdowns = modalState?.summary.activeDrawdowns ?? [];
  const unpaidDrawdowns = modalState?.summary.unpaidDrawdownsThisMonth ?? [];

  useEffect(() => {
    if (!modalState) return;
    const { summary, initialTab, focusItemId } = modalState;
    setTab(initialTab);
    setError('');
    setNote('');
    setPayDate(todayKey.startsWith(activeMonth) ? todayKey : `${activeMonth}-25`);
    setAssetId(preferredCashId);
    setExtraTopUpRaw('');

    const defaultTarget =
      focusItemId && summary.activeDrawdowns.some((d) => d.id === focusItemId)
        ? focusItemId
        : summary.unpaidDrawdownsThisMonth[0]?.id ?? summary.activeDrawdowns[0]?.id ?? '';
    setTargetItemId(defaultTarget);

    if (initialTab === 'pay') {
      const suggested =
        focusItemId && summary.unpaidDrawdownsThisMonth.some((d) => d.id === focusItemId)
          ? summary.unpaidDrawdownsThisMonth.find((d) => d.id === focusItemId)!.amount
          : summary.thisMonthDue > 0
          ? summary.thisMonthDue
          : summary.initialUsed;
      setAmountRaw(suggested > 0 ? formatCurrencyInputValue(suggested) : '');
    } else {
      setAmountRaw('');
    }
  }, [modalState, activeMonth, todayKey, preferredCashId]);

  const selectedPrepayItem = useMemo(
    () => activeDrawdowns.find((d) => d.id === targetItemId) ?? activeDrawdowns[0] ?? null,
    [activeDrawdowns, targetItemId]
  );

  const amountNum = parseCurrencyInput(amountRaw);
  const extraTopUpNum = parseCurrencyInput(extraTopUpRaw);

  // Live prepayment simulation (comparing baseline vs adding one-time extra principal in activeMonth)
  const prepaySim = useMemo(() => {
    if (!selectedPrepayItem || tab !== 'prepay' || amountNum <= 0) return null;
    const baseline = buildInstallmentAmortization(selectedPrepayItem, activeMonth);
    const simulatedItem: DebtItem = {
      ...selectedPrepayItem,
      extraPrepayments: [
        ...(selectedPrepayItem.extraPrepayments ?? []),
        {
          id: 'sim-preview',
          date: payDate || todayKey,
          monthKey: activeMonth,
          amount: amountNum,
        },
      ],
    };
    const after = buildInstallmentAmortization(simulatedItem, activeMonth);
    return {
      monthsSaved: Math.max(0, baseline.totalInstallments - after.totalInstallments),
      interestSaved: roundCurrency(Math.max(0, baseline.totalInterest - after.totalInterest)),
      newPayoffMonth: after.payoffMonthKey,
      remainingPrincipal: baseline.remainingPrincipal,
    };
  }, [selectedPrepayItem, tab, amountNum, activeMonth, payDate, todayKey]);

  if (!modalState) return null;

  const { summary } = modalState;
  const line: InstallmentLoanLine = summary.line;
  const selectedAsset = assetId ? cashAccounts.find((a) => a.id === assetId) : undefined;
  const totalDeductPreview =
    tab === 'pay' ? roundCurrency(amountNum + extraTopUpNum) : roundCurrency(amountNum);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (tab === 'prepay') {
      if (!selectedPrepayItem) {
        setError(
          isEn
            ? 'No active installment schedule to prepay.'
            : 'ยังไม่มีตารางผ่อนที่สามารถโปะตัดเงินต้นได้'
        );
        return;
      }
      if (amountNum <= 0) {
        setError(isEn ? 'Enter prepayment amount.' : 'กรุณากรอกจำนวนเงินที่ต้องการโปะ');
        return;
      }
      const preId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `pre-${crypto.randomUUID()}`
          : `pre-${Date.now()}`;
      onAddExtraPrepayment(selectedPrepayItem.id, {
        id: preId,
        date: payDate || todayKey,
        monthKey: activeMonth,
        amount: amountNum,
        assetId: assetId || undefined,
        note: note.trim() || undefined,
      });
      onClose();
      return;
    }

    // Pay monthly bill tab
    if (amountNum <= 0 && extraTopUpNum <= 0) {
      setError(isEn ? 'Enter payment amount.' : 'กรุณากรอกยอดชำระ');
      return;
    }

    const focusSingle =
      modalState.focusItemId &&
      unpaidDrawdowns.some((d) => d.id === modalState.focusItemId)
        ? unpaidDrawdowns.find((d) => d.id === modalState.focusItemId)
        : undefined;

    const coveredItems = focusSingle ? [focusSingle] : unpaidDrawdowns;
    const expectedDue = focusSingle ? focusSingle.amount : summary.thisMonthDue;
    const markFullPaid = coveredItems.length > 0 && amountNum >= roundCurrency(expectedDue - 0.01);

    const autoOverpay =
      coveredItems.length > 0 && amountNum > expectedDue
        ? roundCurrency(amountNum - expectedDue)
        : 0;
    const billPortion =
      coveredItems.length > 0 && autoOverpay > 0 ? roundCurrency(expectedDue) : amountNum;
    const totalOverpay = roundCurrency(autoOverpay + extraTopUpNum);
    const overpayTarget = selectedPrepayItem?.id ?? coveredItems[0]?.id;

    const payId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `lpay-${crypto.randomUUID()}`
        : `lpay-${Date.now()}`;

    onPayLoanInstallments(
      {
        id: payId,
        loanLineId: line.id,
        debtItemIds: coveredItems.map((d) => d.id),
        monthKey: activeMonth,
        amount: billPortion,
        date: payDate || todayKey,
        assetId: assetId || undefined,
        kind: billPortion > 0 ? 'installment' : 'prepayment',
        note: note.trim() || undefined,
      },
      {
        markDrawdownsPaid: markFullPaid,
        overpayAmount: totalOverpay > 0 && overpayTarget ? totalOverpay : undefined,
        overpayTargetItemId: totalOverpay > 0 && overpayTarget ? overpayTarget : undefined,
      }
    );
    onClose();
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="loan-pay-modal-title"
      >
        <div
          className="w-full sm:max-w-md glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
            <div className="min-w-0">
              <h2 id="loan-pay-modal-title" className="text-base font-semibold truncate">
                {line.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                {formatThaiMonthShort(activeMonth, lang)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            {/* 2-Tab Switcher: Pay Bill vs Prepay Principal */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setTab('pay');
                  setError('');
                  const suggested =
                    summary.thisMonthDue > 0 ? summary.thisMonthDue : summary.initialUsed;
                  setAmountRaw(suggested > 0 ? formatCurrencyInputValue(suggested) : '');
                }}
                className={`px-3 py-2 text-xs font-medium rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  tab === 'pay'
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Pay Monthly Bill' : 'จ่ายงวดนี้'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('prepay');
                  setError('');
                  setAmountRaw('');
                }}
                className={`px-3 py-2 text-xs font-medium rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  tab === 'prepay'
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Prepay Principal' : 'โปะตัดเงินต้น'}</span>
              </button>
            </div>

            {/* Target Drawdown Picker (only when multiple active drawdowns exist) */}
            {tab === 'prepay' && activeDrawdowns.length > 1 && (
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Apply Prepayment To' : 'เลือกก้อนที่ต้องการโปะตัดเงินต้น'}
                </span>
                <select
                  value={targetItemId}
                  onChange={(e) => setTargetItemId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl"
                >
                  {activeDrawdowns.map((d) => (
                    <option
                      key={d.id}
                      value={d.id}
                      className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white"
                    >
                      {d.name} ({formatTHB(d.amount)}/{isEn ? 'mo' : 'ด.'})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Amount Input */}
            <label className="block">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 dark:text-white/65">
                  {tab === 'pay'
                    ? isEn
                      ? 'Payment Amount (THB)'
                      : 'ยอดชำระงวดนี้ (บาท)'
                    : isEn
                    ? 'Extra Principal to Prepay (THB)'
                    : 'จำนวนเงินที่ต้องการโปะเพิ่ม (บาท)'}
                </span>
                {tab === 'pay' && summary.thisMonthDue > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmountRaw(formatCurrencyInputValue(summary.thisMonthDue))}
                    className="font-mono tabular-nums text-[11px] text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer"
                  >
                    {isEn ? `Due ${formatTHB(summary.thisMonthDue)}` : `ยอดเต็ม ${formatTHB(summary.thisMonthDue)}`}
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(sanitizeDecimalInput(e.target.value));
                    if (error) setError('');
                  }}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </div>
            </label>

            {/* Quick Prepay Presets */}
            {tab === 'prepay' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {[1000, 3000, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setAmountRaw(formatCurrencyInputValue(roundCurrency(amountNum + preset)))
                    }
                    className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer"
                  >
                    +{preset.toLocaleString()}฿
                  </button>
                ))}
              </div>
            )}

            {/* Live Prepay Simulation Result */}
            {prepaySim && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-600/20 dark:border-emerald-400/20 text-xs space-y-1">
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                  {isEn ? 'Estimated Savings from This Prepayment' : 'ผลลัพธ์จากการโปะครั้งนี้'}
                </div>
                <div className="font-mono tabular-nums text-slate-700 dark:text-white/85">
                  {isEn
                    ? `Saves ${formatTHB(prepaySim.interestSaved)} interest · ${prepaySim.monthsSaved} mo faster · Ends ${formatThaiMonthShort(prepaySim.newPayoffMonth, lang)}`
                    : `ประหยัดดอกเบี้ย ~${formatTHB(prepaySim.interestSaved)} · หมดหนี้ไวขึ้น ${prepaySim.monthsSaved} เดือน (${formatThaiMonthShort(prepaySim.newPayoffMonth, lang)})`}
                </div>
              </div>
            )}

            {/* Optional Extra Principal Top-up on Pay Tab */}
            {tab === 'pay' && activeDrawdowns.length > 0 && (
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Optional Extra Principal Top-up (THB)' : 'โปะตัดเงินต้นเพิ่มในครั้งเดียว (ไม่บังคับ)'}
                </span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                    ฿
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={extraTopUpRaw}
                    onChange={(e) => setExtraTopUpRaw(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </div>
              </label>
            )}

            {/* Source Regular Cash Account Selector */}
            <label className="block">
              <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                {isEn ? 'Deduct From Cash / Bank Account' : 'ตัดเงินจากบัญชีเงินสด / ธนาคาร'}
              </span>
              <div className="relative">
                <Wallet
                  className="w-3.5 h-3.5 text-slate-500 dark:text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl cursor-pointer"
                >
                  <option value="" className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                    {isEn ? 'Record only (no cash account deduction)' : 'บันทึกเฉพาะยอดหนี้ (ไม่ตัดบัญชีเงินสด)'}
                  </option>
                  {cashAccounts.map((a) => (
                    <option
                      key={a.id}
                      value={a.id}
                      className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white"
                    >
                      {a.name} ({formatTHB(a.amount)})
                    </option>
                  ))}
                </select>
              </div>
              {selectedAsset && totalDeductPreview > 0 && (
                <p className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/55">
                  {isEn
                    ? `${selectedAsset.name}: ${formatTHB(selectedAsset.amount)} → ${formatTHB(roundCurrency(selectedAsset.amount - totalDeductPreview))}`
                    : `${selectedAsset.name}: ${formatTHB(selectedAsset.amount)} → ${formatTHB(roundCurrency(selectedAsset.amount - totalDeductPreview))}`}
                </p>
              )}
            </label>

            {/* Date & Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Payment Date' : 'วันที่ชำระ'}
                </span>
                <ThaiDatePicker
                  value={payDate}
                  onChange={(val) => setPayDate(val ?? todayKey)}
                  lang={lang}
                  allowClear={false}
                />
              </div>
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Note (Optional)' : 'หมายเหตุ'}
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={isEn ? 'Optional note' : 'เช่น โอนผ่านแอป'}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl"
                />
              </label>
            </div>

            {error && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>}

            {/* Early Payoff Handoff */}
            {selectedPrepayItem && (
              <div className="pt-1 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-white/50">
                  {isEn ? 'Want to close the entire loan today?' : 'ต้องการปิดยอดตัดจบทั้งก้อน?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEarlyPayoff(selectedPrepayItem);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Early Payoff' : 'ปิดยอดตัดจบ'}</span>
                </button>
              </div>
            )}

            {/* Submit Buttons */}
            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white cursor-pointer whitespace-nowrap"
              >
                {tab === 'pay'
                  ? isEn
                    ? 'Confirm Payment'
                    : 'ยืนยันจ่ายงวดนี้'
                  : isEn
                  ? 'Confirm Prepayment'
                  : 'ยืนยันโปะเงินต้น'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
