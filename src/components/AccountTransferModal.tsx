import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  X,
} from 'lucide-react';
import {
  AccountTransferRecord,
  AppLanguage,
  AssetItem,
} from '../types/debt';
import {
  formatCurrencyInputValue,
  formatTHB,
  getAssetCategoryLabel,
  getTodayDateKey,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { ModalPortal } from './ModalPortal';

interface AccountTransferModalProps {
  isOpen: boolean;
  lang: AppLanguage;
  assets: AssetItem[];
  initialFromAssetId?: string;
  onClose: () => void;
  onSubmit: (transfer: AccountTransferRecord) => void;
}

const QUICK_RATIO_PRESETS = [
  { labelTh: '25%', labelEn: '25%', ratio: 0.25 },
  { labelTh: '50%', labelEn: '50%', ratio: 0.5 },
  { labelTh: 'ทั้งหมด', labelEn: '100%', ratio: 1 },
];

export function AccountTransferModal({
  isOpen,
  lang,
  assets,
  initialFromAssetId,
  onClose,
  onSubmit,
}: AccountTransferModalProps) {
  const isEn = lang === 'en';

  const [fromAssetId, setFromAssetId] = useState('');
  const [toAssetId, setToAssetId] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [feeRaw, setFeeRaw] = useState('');
  const [date, setDate] = useState(getTodayDateKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const preferredFrom =
      (initialFromAssetId && assets.some((a) => a.id === initialFromAssetId)
        ? initialFromAssetId
        : null) ??
      assets.find((a) => a.category === 'cash' || a.category === 'deposit')?.id ??
      assets[0]?.id ??
      '';
    const preferredTo =
      assets.find((a) => a.id !== preferredFrom)?.id ?? '';

    setFromAssetId(preferredFrom);
    setToAssetId(preferredTo);
    setAmountRaw('');
    setFeeRaw('');
    setDate(getTodayDateKey());
    setNote('');
    setError('');
  }, [isOpen, initialFromAssetId, assets]);

  const fromAsset = useMemo(
    () => assets.find((a) => a.id === fromAssetId) ?? null,
    [assets, fromAssetId]
  );

  const toAsset = useMemo(
    () => assets.find((a) => a.id === toAssetId) ?? null,
    [assets, toAssetId]
  );

  const parsedAmount = parseCurrencyInput(amountRaw);
  const parsedFee = parseCurrencyInput(feeRaw);
  const totalDeduct = roundCurrency(parsedAmount + parsedFee);

  const fromAfter = fromAsset
    ? roundCurrency(fromAsset.amount - totalDeduct)
    : 0;
  const toAfter = toAsset ? roundCurrency(toAsset.amount + parsedAmount) : 0;
  const willOverdraw = Boolean(fromAsset && totalDeduct > 0 && fromAfter < 0);

  if (!isOpen) return null;

  const handleSelectFrom = (nextFromId: string) => {
    setFromAssetId(nextFromId);
    if (nextFromId === toAssetId) {
      const alt = assets.find((a) => a.id !== nextFromId)?.id ?? '';
      setToAssetId(alt);
    }
    if (error) setError('');
  };

  const handleSelectTo = (nextToId: string) => {
    setToAssetId(nextToId);
    if (nextToId === fromAssetId) {
      const alt = assets.find((a) => a.id !== nextToId)?.id ?? '';
      setFromAssetId(alt);
    }
    if (error) setError('');
  };

  const handleSwapDirection = () => {
    if (!fromAssetId || !toAssetId) return;
    setFromAssetId(toAssetId);
    setToAssetId(fromAssetId);
    if (error) setError('');
  };

  const handleApplyRatio = (ratio: number) => {
    if (!fromAsset || fromAsset.amount <= 0) return;
    const base = Math.max(0, roundCurrency(fromAsset.amount - parsedFee));
    const computed = roundCurrency(base * ratio);
    setAmountRaw(formatCurrencyInputValue(computed));
    if (error) setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fromAsset || !toAsset) {
      setError(
        isEn
          ? 'Please select both source and destination accounts.'
          : 'กรุณาเลือกบัญชีต้นทางและบัญชีปลายทาง'
      );
      return;
    }
    if (fromAsset.id === toAsset.id) {
      setError(
        isEn
          ? 'Source and destination accounts must be different.'
          : 'บัญชีต้นทางและปลายทางต้องไม่ใช่บัญชีเดียวกัน'
      );
      return;
    }
    if (parsedAmount <= 0) {
      setError(
        isEn
          ? 'Please enter a transfer amount greater than 0.'
          : 'กรุณากรอกจำนวนเงินที่โอนมากกว่า 0 บาท'
      );
      return;
    }

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `xfer-${Date.now()}`;

    onSubmit({
      id,
      fromAssetId: fromAsset.id,
      toAssetId: toAsset.id,
      fromAssetName: fromAsset.name,
      toAssetName: toAsset.name,
      amount: roundCurrency(parsedAmount),
      fee: parsedFee > 0 ? roundCurrency(parsedFee) : undefined,
      date: date || getTodayDateKey(),
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-modal-title"
      >
        <div
          className="w-full sm:max-w-xl glass-window rounded-t-[28px] sm:rounded-[28px] p-6 space-y-5 animate-panel-enter max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-white/55">
                {isEn
                  ? 'Internal Balance Move · Does not affect monthly spending'
                  : 'ย้ายเงินระหว่างบัญชี · ไม่นับเป็นรายรับหรือรายจ่ายรายเดือน'}
              </div>
              <h2
                id="transfer-modal-title"
                className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white"
              >
                {isEn ? 'Transfer Between Accounts' : 'โอนเงินระหว่างบัญชี / กระเป๋าเงิน'}
              </h2>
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Source & Destination Account Selectors with Swap Button */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-end">
              <label className="block min-w-0">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'From Account' : 'จากบัญชีต้นทาง'}
                </span>
                <select
                  value={fromAssetId}
                  onChange={(e) => handleSelectFrom(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                >
                  {assets.map((asset) => (
                    <option key={asset.id} value={asset.id} className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                      {asset.name} ({formatTHB(asset.amount)})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center justify-center sm:pb-0.5">
                <button
                  type="button"
                  onClick={handleSwapDirection}
                  title={isEn ? 'Swap accounts' : 'สลับบัญชีต้นทางและปลายทาง'}
                  aria-label={isEn ? 'Swap accounts' : 'สลับบัญชีต้นทางและปลายทาง'}
                  className="w-9 h-9 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.16] border border-slate-900/12 dark:border-white/12 text-sky-700 dark:text-[#FAF8EC] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <label className="block min-w-0">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'To Account' : 'ไปยังบัญชีปลายทาง'}
                </span>
                <select
                  value={toAssetId}
                  onChange={(e) => handleSelectTo(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                >
                  {assets.map((asset) => (
                    <option key={asset.id} value={asset.id} className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                      {asset.name} ({formatTHB(asset.amount)})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Amount & Optional Fee */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-7 space-y-2">
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Transfer Amount (THB)' : 'จำนวนเงินที่โอน (บาท)'}
                  </span>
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
                      className="w-full pl-8 pr-3.5 py-2.5 text-base font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>

                {fromAsset && fromAsset.amount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_RATIO_PRESETS.map((preset) => (
                      <button
                        key={preset.ratio}
                        type="button"
                        onClick={() => handleApplyRatio(preset.ratio)}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/10 dark:border-white/10 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? preset.labelEn : preset.labelTh}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="sm:col-span-5 block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Transfer Fee (optional)' : 'ค่าธรรมเนียม (ถ้ามี)'}
                </span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                    ฿
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={feeRaw}
                    onChange={(e) => {
                      setFeeRaw(sanitizeDecimalInput(e.target.value));
                      if (error) setError('');
                    }}
                    placeholder="0.00"
                    className="w-full pl-8 pr-3.5 py-2.5 text-base font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </div>
              </label>
            </div>

            {/* Date & Note */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <label className="sm:col-span-5 block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Transfer Date' : 'วันที่โอน'}
                </span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              <label className="sm:col-span-7 block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Monthly savings, Top up cash wallet'
                      : 'เช่น ออมเงินเดือน, เติมกระเป๋าเงินสด, เข้าพอร์ตลงทุน'
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>
            </div>

            {/* Live Before -> After Balance Preview */}
            {fromAsset && toAsset && (
              <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-white/60">
                  <span>{isEn ? 'Live Balance Preview' : 'ตัวอย่างยอดคงเหลือหลังโอน'}</span>
                  {parsedFee > 0 && (
                    <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300/90">
                      {isEn
                        ? `Total deducted: ${formatTHB(totalDeduct)}`
                        : `หักต้นทางรวมค่าธรรมเนียม: ${formatTHB(totalDeduct)}`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Source Preview */}
                  <div className="rounded-xl bg-white/65 dark:bg-black/25 border border-slate-900/10 dark:border-white/10 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-white truncate">
                        {fromAsset.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-white/45 shrink-0">
                        {getAssetCategoryLabel(fromAsset.category, lang)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums sensitive-value">
                      <span className="text-slate-500 dark:text-white/55">{formatTHB(fromAsset.amount)}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400 dark:text-white/40 shrink-0" aria-hidden="true" />
                      <span
                        className={`font-semibold ${
                          willOverdraw ? 'text-amber-700 dark:text-amber-300' : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {formatTHB(fromAfter)}
                      </span>
                    </div>
                    {totalDeduct > 0 && (
                      <div className="font-mono tabular-nums text-[11px] text-rose-300/85 sensitive-value">
                        -{formatTHB(totalDeduct)}
                      </div>
                    )}
                  </div>

                  {/* Destination Preview */}
                  <div className="rounded-xl bg-white/65 dark:bg-black/25 border border-slate-900/10 dark:border-white/10 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-white truncate">
                        {toAsset.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-white/45 shrink-0">
                        {getAssetCategoryLabel(toAsset.category, lang)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums sensitive-value">
                      <span className="text-slate-500 dark:text-white/55">{formatTHB(toAsset.amount)}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400 dark:text-white/40 shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatTHB(toAfter)}
                      </span>
                    </div>
                    {parsedAmount > 0 && (
                      <div className="font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-300/85 sensitive-value">
                        +{formatTHB(parsedAmount)}
                      </div>
                    )}
                  </div>
                </div>

                {willOverdraw && (
                  <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-500/12 border border-amber-600/25 dark:border-amber-300/25 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Transfer exceeds current source balance — source account will show a negative balance until adjusted.'
                        : 'ยอดโอนสูงกว่ายอดคงเหลือปัจจุบันของบัญชีต้นทาง (ยอดต้นทางจะติดลบจนกว่าจะปรับปรุงยอด)'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-500/15 border border-rose-500/30 dark:border-rose-300/30 rounded-xl px-3.5 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowDown className="w-3.5 h-3.5 -rotate-90" aria-hidden="true" />
                <span>
                  {parsedAmount > 0
                    ? isEn
                      ? `Transfer ${formatTHB(parsedAmount)}`
                      : `ยืนยันโอน ${formatTHB(parsedAmount)}`
                    : isEn
                    ? 'Confirm Transfer'
                    : 'ยืนยันการโอน'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
