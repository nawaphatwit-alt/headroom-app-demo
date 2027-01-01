import React, { useMemo, useState } from 'react';
import {
  X,
  CreditCard,
  Landmark,
  ReceiptText,
  Wallet,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type {
  AppLanguage,
  AssetItem,
  CreditCardItem,
  DebtItem,
  InstallmentLoanLine,
  UpcomingBillAlert,
} from '../types/debt';
import {
  formatTHB,
  formatThaiMonthShort,
  getEffectiveItemAmountInMonth,
  isItemActiveInMonth,
  roundCurrency,
} from '../utils/debtMath';

export interface QuickAlertPayPayload {
  alert: UpcomingBillAlert;
  amount: number;
  assetId?: string;
  markLinkedBills: boolean;
}

interface QuickAlertPayModalProps {
  lang: AppLanguage;
  alert: UpcomingBillAlert;
  assets: AssetItem[];
  defaultCashAssetId?: string;
  items: DebtItem[];
  creditCards: CreditCardItem[];
  loanLines: InstallmentLoanLine[];
  spendableCash: number;
  onClose: () => void;
  onConfirm: (payload: QuickAlertPayPayload) => void;
}

export const QuickAlertPayModal: React.FC<QuickAlertPayModalProps> = ({
  lang,
  alert,
  assets,
  defaultCashAssetId,
  items,
  creditCards,
  loanLines,
  spendableCash,
  onClose,
  onConfirm,
}) => {
  const isEn = lang === 'en';

  // Strictly regular non-emergency cash/deposit accounts only (Secret Emergency Vault is never exposed)
  const regularCashAssets = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  const initialAssetId = useMemo(() => {
    if (defaultCashAssetId && regularCashAssets.some((a) => a.id === defaultCashAssetId)) {
      return defaultCashAssetId;
    }
    return regularCashAssets[0]?.id ?? '';
  }, [defaultCashAssetId, regularCashAssets]);

  const [amountInput, setAmountInput] = useState<string>(String(roundCurrency(alert.amount)));
  const [selectedAssetId, setSelectedAssetId] = useState<string>(initialAssetId);
  const [markLinkedBills, setMarkLinkedBills] = useState<boolean>(true);

  const parsedAmount = useMemo(() => {
    const num = Number(amountInput);
    return Number.isFinite(num) && num > 0 ? roundCurrency(num) : 0;
  }, [amountInput]);

  const selectedAsset = useMemo(
    () => regularCashAssets.find((a) => a.id === selectedAssetId),
    [regularCashAssets, selectedAssetId]
  );

  // Identify linked unpaid bills in alert.monthKey for Card / Loan alerts so user sees exact sync behavior
  const linkedUnpaidBills = useMemo(() => {
    if (alert.kind === 'card') {
      return items.filter(
        (item) =>
          item.cardId === alert.sourceId &&
          isItemActiveInMonth(item, alert.monthKey) &&
          !item.paidMonths.includes(alert.monthKey) &&
          !(item.category === 'installment' && item.earlyPayoff?.settledImmediately)
      );
    }
    if (alert.kind === 'loan') {
      return items.filter(
        (item) =>
          item.category === 'installment' &&
          item.loanLineId === alert.sourceId &&
          isItemActiveInMonth(item, alert.monthKey) &&
          !item.paidMonths.includes(alert.monthKey) &&
          !item.earlyPayoff?.settledImmediately
      );
    }
    return [];
  }, [alert.kind, alert.monthKey, alert.sourceId, items]);

  const linkedUnpaidTotal = useMemo(
    () =>
      roundCurrency(
        linkedUnpaidBills.reduce(
          (sum, item) => sum + getEffectiveItemAmountInMonth(item, alert.monthKey),
          0
        )
      ),
    [alert.monthKey, linkedUnpaidBills]
  );

  const targetEntityMeta = useMemo(() => {
    if (alert.kind === 'card') {
      const card = creditCards.find((c) => c.id === alert.sourceId);
      return card?.last4 ? `•••• ${card.last4}` : undefined;
    }
    if (alert.kind === 'loan') {
      const line = loanLines.find((l) => l.id === alert.sourceId);
      return line?.lender || undefined;
    }
    return undefined;
  }, [alert.kind, alert.sourceId, creditCards, loanLines]);

  const afterAccountBalance =
    selectedAsset && parsedAmount > 0
      ? roundCurrency(selectedAsset.amount - parsedAmount)
      : selectedAsset?.amount;

  // Liquid Cash reflects real cash in regular bank accounts — drops immediately by the exact payment amount
  const afterLiquidCash =
    selectedAsset && parsedAmount > 0
      ? roundCurrency(spendableCash - parsedAmount)
      : spendableCash;

  const daysPast = Math.abs(alert.daysUntilDue);
  const urgencyText =
    alert.urgency === 'overdue'
      ? isEn
        ? `${daysPast}d past due`
        : `หลังครบกำหนด ${daysPast} วัน`
      : alert.urgency === 'today'
      ? isEn
        ? 'Due today'
        : 'ครบกำหนดวันนี้'
      : isEn
      ? `Due ${alert.dueDate}`
      : `ครบกำหนด ${alert.dueDate}`;

  const urgencyTone =
    alert.urgency === 'overdue'
      ? 'text-rose-600 dark:text-rose-400'
      : alert.urgency === 'today'
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-slate-600 dark:text-white/65';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) return;
    onConfirm({
      alert,
      amount: parsedAmount,
      assetId: selectedAssetId || undefined,
      markLinkedBills,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 dark:bg-black/70 backdrop-blur-md animate-panel-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-alert-pay-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md glass-panel rounded-[28px] border border-slate-900/12 dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-900/[0.08] dark:border-white/[0.08] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-white/55">
              {alert.kind === 'card' ? (
                <CreditCard className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300 shrink-0" aria-hidden="true" />
              ) : alert.kind === 'loan' ? (
                <Landmark className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300 shrink-0" aria-hidden="true" />
              ) : (
                <ReceiptText className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {alert.subtitle}
                {targetEntityMeta ? ` · ${targetEntityMeta}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium whitespace-nowrap ${urgencyTone}`}>{urgencyText}</span>
            </div>
            <h2
              id="quick-alert-pay-title"
              className="mt-1 text-lg font-semibold text-slate-900 dark:text-white truncate"
            >
              {isEn ? `Pay ${alert.name}` : `ชำระบิล ${alert.name}`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-white/50 tabular-nums">
              {isEn
                ? `Billing month ${formatThaiMonthShort(alert.monthKey, lang)} · Due ${alert.dueDate}`
                : `รอบเดือน ${formatThaiMonthShort(alert.monthKey, lang)} · ครบกำหนด ${alert.dueDate}`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="p-2 rounded-xl text-slate-500 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Editable Payment Amount */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quick-pay-amount"
                className="text-xs font-medium text-slate-700 dark:text-white/75"
              >
                {isEn ? 'Payment Amount (THB)' : 'ยอดที่ชำระจริง (บาท)'}
              </label>
              <button
                type="button"
                onClick={() => setAmountInput(String(roundCurrency(alert.amount)))}
                className="text-[11px] font-mono tabular-nums text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {isEn ? `Full due ${formatTHB(alert.amount)}` : `ยอดเต็ม ${formatTHB(alert.amount)}`}
              </button>
            </div>

            <input
              id="quick-pay-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/15 text-slate-900 dark:text-white font-mono tabular-nums text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/40 dark:focus:ring-[#FAF8EC]/35"
              required
            />
          </div>

          {/* Regular Cash Account Selector */}
          <div className="space-y-2">
            <label
              htmlFor="quick-pay-account"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-white/75"
            >
              <Wallet className="w-3.5 h-3.5 text-slate-500 dark:text-white/55" aria-hidden="true" />
              <span>{isEn ? 'Pay From Cash Account' : 'ตัดเงินจากบัญชีเงินสด'}</span>
            </label>

            <select
              id="quick-pay-account"
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-black/35 border border-slate-900/12 dark:border-white/15 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40 dark:focus:ring-[#FAF8EC]/35"
            >
              {regularCashAssets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name} ({formatTHB(asset.amount)})
                </option>
              ))}
              <option value="">
                {isEn
                  ? 'Mark paid only (do not deduct cash account)'
                  : 'บันทึกสถานะจ่ายแล้วเท่านั้น (ไม่ตัดบัญชีเงินสด)'}
              </option>
            </select>

            {regularCashAssets.length === 0 ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'No regular cash accounts found in Wealth. Liquid Cash will not decrease until you add one.'
                    : 'ยังไม่มีบัญชีเงินสด/เงินฝากปกติในหน้าสินทรัพย์ ยอดเงินสดพร้อมใช้จึงยังไม่ลด'}
                </span>
              </p>
            ) : !selectedAssetId ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Status only — Liquid Cash will not decrease because no cash account is selected.'
                    : 'เลือกบันทึกสถานะอย่างเดียว — ยอดเงินสดพร้อมใช้จะไม่ลดลง'}
                </span>
              </p>
            ) : null}
          </div>

          {/* Linked Bills Reconciliation Option (Card / Loan) */}
          {alert.kind === 'card' && linkedUnpaidBills.length > 0 && (
            <label className="flex items-start gap-2.5 glass-subpanel rounded-2xl p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={markLinkedBills}
                onChange={(e) => setMarkLinkedBills(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-sky-600 dark:accent-[#FAF8EC] cursor-pointer shrink-0"
              />
              <span className="text-xs text-slate-700 dark:text-white/80 leading-relaxed">
                {isEn
                  ? `Also mark ${linkedUnpaidBills.length} linked card bill(s) (${formatTHB(linkedUnpaidTotal)}) as paid in Monthly Bills without deducting cash twice.`
                  : `ติ๊กปิดบิลผูกบัตร ${linkedUnpaidBills.length} รายการ (${formatTHB(linkedUnpaidTotal)}) ในรายการบิลให้อัตโนมัติ (ไม่หักเงินสดซ้ำ)`}
              </span>
            </label>
          )}

          {alert.kind === 'loan' && linkedUnpaidBills.length > 0 && (
            <div className="glass-subpanel rounded-2xl px-3.5 py-3 text-xs text-slate-600 dark:text-white/75 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {parsedAmount >= alert.amount
                  ? isEn
                    ? `Marks ${linkedUnpaidBills.length} loan installment(s) paid for ${formatThaiMonthShort(alert.monthKey, lang)} and updates monthly cash flow.`
                    : `ปิดงวดสินเชื่อ ${linkedUnpaidBills.length} รายการในรอบ ${formatThaiMonthShort(alert.monthKey, lang)} และตัดยอดกระแสเงินสดให้อัตโนมัติ`
                  : isEn
                  ? `Records a partial payment of ${formatTHB(parsedAmount)} — remaining balance stays open without double-deducting.`
                  : `บันทึกชำระบางส่วน ${formatTHB(parsedAmount)} ลดยอดค้างเดือนนี้ทันทีโดยไม่หักซ้ำ`}
              </span>
            </div>
          )}

          {/* Live Cash Impact Preview */}
          {selectedAsset && parsedAmount > 0 && (
            <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 px-4 py-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-white/60 truncate">
                  {selectedAsset.name}
                </span>
                <span className="font-mono tabular-nums inline-flex items-center gap-1.5 text-slate-900 dark:text-white sensitive-value shrink-0">
                  <span className="text-slate-500 dark:text-white/50">
                    {formatTHB(selectedAsset.amount)}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 dark:text-white/40" aria-hidden="true" />
                  <span
                    className={
                      (afterAccountBalance ?? 0) < 0
                        ? 'font-semibold text-rose-600 dark:text-rose-400'
                        : 'font-semibold text-slate-900 dark:text-white'
                    }
                  >
                    {formatTHB(afterAccountBalance ?? 0)}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                <span className="text-slate-500 dark:text-white/50">
                  {isEn ? 'Total Liquid Cash After Pay' : 'เงินสดพร้อมใช้รวมหลังจ่าย'}
                </span>
                <span className="font-mono tabular-nums inline-flex items-center gap-1.5 sensitive-value shrink-0">
                  <span className="text-slate-500 dark:text-white/50">
                    {formatTHB(spendableCash)}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 dark:text-white/40" aria-hidden="true" />
                  <span
                    className={
                      afterLiquidCash < 0
                        ? 'font-semibold text-rose-600 dark:text-rose-400'
                        : 'font-semibold text-emerald-700 dark:text-emerald-300'
                    }
                  >
                    {afterLiquidCash < 0 ? '-' : ''}
                    {formatTHB(Math.abs(afterLiquidCash))}
                  </span>
                </span>
              </div>

              {(afterAccountBalance ?? 0) < 0 && (
                <div className="pt-1 flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Account balance will go negative after this payment.'
                      : 'ยอดคงเหลือในบัญชีนี้จะติดลบหลังชำระบิล'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium rounded-xl text-slate-700 dark:text-white/75 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              disabled={parsedAmount <= 0}
              className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isEn ? 'Confirm Bill Payment' : 'ยืนยันชำระบิล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
