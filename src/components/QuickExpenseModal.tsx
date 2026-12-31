import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Car,
  Coffee,
  CreditCard,
  Film,
  HeartPulse,
  MoreHorizontal,
  Plus,
  ShoppingBag,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CreditCardItem,
  DailyExpenseItem,
  ExpenseCategory,
  ExpensePreset,
} from '../types/debt';
import {
  EXPENSE_CATEGORY_ORDER,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getExpenseCategoryLabel,
  getTodayDateKey,
  parseCurrencyInput,
  parseMonthKey,
  resolveCardTransactionBilling,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { compressImageFile } from '../utils/imageUpload';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface QuickExpenseModalProps {
  isOpen: boolean;
  lang: AppLanguage;
  activeMonth: string;
  creditCards: CreditCardItem[];
  assets: AssetItem[];
  defaultCashAssetId?: string;
  expensePresets: ExpensePreset[];
  initialCardId?: string;
  initialDate?: string;
  onClose: () => void;
  onSave: (expense: DailyExpenseItem) => void;
}

const CATEGORY_ICONS: Record<ExpenseCategory, typeof Coffee> = {
  food: Coffee,
  transport: Car,
  shopping: ShoppingBag,
  health: HeartPulse,
  entertainment: Film,
  other: MoreHorizontal,
};

function resolveDefaultDate(monthKey: string, override?: string): string {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
  const today = getTodayDateKey();
  if (today.startsWith(monthKey)) return today;
  const { year, month } = parseMonthKey(monthKey);
  const maxDay = new Date(year, month, 0).getDate();
  const day = Math.min(maxDay, Number(today.slice(8, 10)) || 1);
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}

function createExpenseId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `exp-${Date.now()}`;
}

export function QuickExpenseModal({
  isOpen,
  lang,
  activeMonth,
  creditCards,
  assets,
  defaultCashAssetId,
  expensePresets,
  initialCardId,
  initialDate,
  onClose,
  onSave,
}: QuickExpenseModalProps) {
  const isEn = lang === 'en';
  const slipInputRef = useRef<HTMLInputElement | null>(null);

  const cashAssets = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  const resolveDefaultPaymentSource = () => {
    if (initialCardId) return `card:${initialCardId}`;
    if (defaultCashAssetId && cashAssets.some((a) => a.id === defaultCashAssetId)) {
      return `asset:${defaultCashAssetId}`;
    }
    if (cashAssets.length > 0) return `asset:${cashAssets[0].id}`;
    return 'cash-unlinked';
  };

  const [amountRaw, setAmountRaw] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState(() => resolveDefaultDate(activeMonth, initialDate));
  const [paymentSource, setPaymentSource] = useState<string>(() => resolveDefaultPaymentSource());
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAmountRaw('');
    setTitle('');
    setCategory('food');
    setDate(resolveDefaultDate(activeMonth, initialDate));
    setPaymentSource(resolveDefaultPaymentSource());
    setNote('');
    setImageUrl('');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeMonth, initialCardId, initialDate, defaultCashAssetId]);

  if (!isOpen) return null;

  const isCardSource = paymentSource.startsWith('card:');
  const isAssetSource = paymentSource.startsWith('asset:');
  const selectedCardId = isCardSource ? paymentSource.slice(5) : undefined;
  const selectedCard = selectedCardId
    ? creditCards.find((c) => c.id === selectedCardId)
    : undefined;
  const selectedCardBilling = selectedCard
    ? resolveCardTransactionBilling(selectedCard, resolveDefaultDate(activeMonth, date))
    : null;
  const selectedAssetId = isAssetSource ? paymentSource.slice(6) : undefined;
  const selectedAsset = selectedAssetId
    ? cashAssets.find((a) => a.id === selectedAssetId)
    : undefined;

  const handlePresetTap = (preset: ExpensePreset) => {
    onSave({
      id: createExpenseId(),
      title: preset.title,
      category: preset.category,
      amount: preset.amount,
      date: resolveDefaultDate(activeMonth, date),
      cardId: selectedCardId,
      assetId: selectedCardId ? undefined : selectedAssetId,
    });
    onClose();
  };

  const handleSlipChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlip(true);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
          ? 'Could not process image.'
          : 'ไม่สามารถอ่านรูปสลิปได้'
      );
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(amountRaw);
    if (amount <= 0) {
      setError(isEn ? 'Please enter spending amount.' : 'กรุณากรอกจำนวนเงินที่ใช้จ่าย');
      return;
    }

    onSave({
      id: createExpenseId(),
      title: title.trim() || getExpenseCategoryLabel(category, lang),
      category,
      amount,
      date: resolveDefaultDate(activeMonth, date),
      cardId: selectedCardId,
      assetId: selectedCardId ? undefined : selectedAssetId,
      imageUrl: imageUrl || undefined,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 dark:bg-black/75 backdrop-blur-md p-0 sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-expense-modal-title"
      >
        <div
          className="w-full sm:max-w-lg glass-window rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto animate-panel-enter"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="quick-expense-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                {selectedCardId
                  ? isEn
                    ? 'Log Credit Card Spend'
                    : 'จดยอดรูดบัตร / รายจ่ายด่วน'
                  : isEn
                  ? 'Quick Log Daily Spend'
                  : 'จดรายจ่ายประจำวัน'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">
                {selectedAsset
                  ? isEn
                    ? `Auto-deducts from ${selectedAsset.name} (${formatTHB(selectedAsset.amount)})`
                    : `หักยอดจาก ${selectedAsset.name} (${formatTHB(selectedAsset.amount)}) อัตโนมัติ`
                  : isEn
                  ? 'Updates your daily budget and live Headroom immediately.'
                  : 'อัปเดตงบกินอยู่ รอบบิลบัตร และเงินเหลือใช้สุทธิทันที'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-9 h-9 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 1-Tap Offline Presets */}
          {expensePresets.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-white/65">
                <Zap className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                <span>
                  {isEn
                    ? '1-Tap Instant Log (uses selected payment source below)'
                    : 'กดปุ่มเดียวจดทันที (ตัดตามช่องทางจ่ายที่เลือกด้านล่าง)'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {expensePresets.map((preset) => {
                  const Icon = CATEGORY_ICONS[preset.category] ?? MoreHorizontal;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetTap(preset)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900 dark:bg-[#FAF8EC] hover:text-slate-950 dark:hover:text-white dark:text-[#181816] text-slate-900 dark:text-white border border-slate-900/12 dark:border-white/12 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{preset.title}</span>
                      <span className="font-mono tabular-nums opacity-75">
                        {formatNumber(preset.amount)}฿
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1">
                  {isEn ? 'Amount (THB)' : 'จำนวนเงิน (บาท)'}
                </span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/50 pointer-events-none">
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
                    placeholder={isEn ? 'e.g. 120.50' : 'เช่น 120.50'}
                    className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </div>
              </label>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1">
                  {isEn ? 'Description' : 'รายการ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. Lunch, BTS, Supermarket' : 'เช่น ข้าวเที่ยง, กาแฟ, เติมน้ำมัน'}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>
            </div>

            {/* Category Chips */}
            <div>
              <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                {isEn ? 'Category' : 'หมวดหมู่'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORY_ORDER.map((cat) => {
                  const active = category === cat;
                  const Icon = CATEGORY_ICONS[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                          : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border border-slate-900/12 dark:border-white/12 hover:bg-slate-900/10 dark:hover:bg-white/[0.12]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{getExpenseCategoryLabel(cat, lang)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1">
                  {isEn ? 'Date' : 'วันที่ใช้จ่าย'}
                </span>
                <ThaiDatePicker
                  value={date}
                  lang={lang}
                  onChange={(val) => setDate(val ?? resolveDefaultDate(activeMonth))}
                />
              </div>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1">
                  {isEn ? 'Payment Source' : 'จ่ายจากบัญชี / บัตร'}
                </span>
                <div className="relative">
                  {isCardSource ? (
                    <CreditCard
                      className="w-3.5 h-3.5 text-slate-500 dark:text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  ) : (
                    <Wallet
                      className="w-3.5 h-3.5 text-slate-500 dark:text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                  <select
                    value={paymentSource}
                    onChange={(e) => setPaymentSource(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                  >
                    {cashAssets.length > 0 && (
                      <optgroup
                        label={
                          isEn
                            ? 'Cash / Bank Accounts (Auto-Deduct)'
                            : 'บัญชีเงินสด / ธนาคาร (หักยอดอัตโนมัติ)'
                        }
                        className="bg-white/95 dark:bg-[#1B1A18] text-slate-700 dark:text-white/70"
                      >
                        {cashAssets.map((asset) => (
                          <option
                            key={asset.id}
                            value={`asset:${asset.id}`}
                            className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                          >
                            {asset.name} ({formatTHB(asset.amount)})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup
                      label={isEn ? 'Budget Only' : 'ไม่ผูกบัญชี'}
                      className="bg-white/95 dark:bg-[#1B1A18] text-slate-700 dark:text-white/70"
                    >
                      <option value="cash-unlinked" className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                        {isEn
                          ? 'Cash / PromptPay (Budget only)'
                          : 'เงินสดทั่วไป (หักเฉพาะงบกินอยู่)'}
                      </option>
                    </optgroup>
                    {creditCards.length > 0 && (
                      <optgroup
                        label={isEn ? 'Credit & Cash Cards' : 'บัตรเครดิต / บัตรกดเงินสด'}
                        className="bg-white/95 dark:bg-[#1B1A18] text-slate-700 dark:text-white/70"
                      >
                        {creditCards.map((c) => (
                          <option
                            key={c.id}
                            value={`card:${c.id}`}
                            className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                          >
                            {c.name} ({isEn ? `Cut ${c.statementDay}` : `ตัดรอบ ${c.statementDay}`})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </label>
            </div>

            {selectedCard && selectedCardBilling && (
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                  selectedCardBilling.rolledOver
                    ? 'bg-amber-500/12 dark:bg-amber-400/12 border-amber-600/25 dark:border-amber-300/25 text-amber-950 dark:text-amber-100'
                    : 'bg-sky-500/[0.07] dark:bg-white/[0.04] border-sky-600/15 dark:border-white/10 text-slate-700 dark:text-white/70'
                }`}
              >
                {selectedCardBilling.rolledOver ? (
                  <span>
                    <strong className="font-semibold">
                      {isEn
                        ? `Past statement day ${selectedCardBilling.clampedStatementDay} → Rolls to ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} bill`
                        : `เลยวันสรุปยอดวันที่ ${selectedCardBilling.clampedStatementDay} → ยกไปรวมบิลเดือน ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} อัตโนมัติ`}
                    </strong>
                    <span className="opacity-80 ml-1">
                      {isEn ? '(deducts card limit now)' : '(หักวงเงินบัตรทันที)'}
                    </span>
                  </span>
                ) : selectedCardBilling.rolloverEnabled ? (
                  <span>
                    {isEn
                      ? `Billed in ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} (closes day ${selectedCardBilling.clampedStatementDay} · after cutoff rolls to next month)`
                      : `อยู่ในรอบบิลเดือน ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} (สรุปยอดวันที่ ${selectedCardBilling.clampedStatementDay} · เลยวันตัดรอบจะยกไปเดือนหน้า)`}
                  </span>
                ) : (
                  <span>
                    {isEn
                      ? `Counted in ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} calendar month (auto-rollover off)`
                      : `นับเข้าเดือน ${formatThaiMonthShort(selectedCardBilling.dueMonth, lang)} ตามปฏิทิน (ปิดยกยอดอัตโนมัติสำหรับบัตรนี้)`}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isEn ? 'Note (optional)' : 'หมายเหตุเพิ่มเติม (ไม่บังคับ)'}
                className="flex-1 min-w-[160px] px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />

              <button
                type="button"
                onClick={() => slipInputRef.current?.click()}
                disabled={uploadingSlip}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/12 dark:border-white/12 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {uploadingSlip
                    ? isEn
                      ? 'Processing...'
                      : 'กำลังย่อรูป...'
                    : imageUrl
                    ? isEn
                      ? 'Slip attached'
                      : 'แนบสลิปแล้ว'
                    : isEn
                    ? 'Attach Slip'
                    : 'แนบสลิป'}
                </span>
              </button>

              <input
                ref={slipInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleSlipChange(e)}
                className="hidden"
              />
            </div>

            {error && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEn ? 'Save Expense' : 'บันทึกรายจ่าย'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
