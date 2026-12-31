import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  CreditCard,
  Film,
  HeartPulse,
  Image as ImageIcon,
  MoreHorizontal,
  Pencil,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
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
  buildMonthlyExpenseAnalytics,
  EXPENSE_CATEGORY_ORDER,
  formatCurrencyInputValue,
  formatDateDisplay,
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
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface DailyExpensePanelProps {
  lang: AppLanguage;
  activeMonth: string;
  livingExpense: number;
  expenses: DailyExpenseItem[];
  creditCards: CreditCardItem[];
  assets?: AssetItem[];
  defaultCashAssetId?: string;
  categoryBudgets?: Partial<Record<ExpenseCategory, number>>;
  expensePresets: ExpensePreset[];
  defaultDate?: string;
  onSaveExpense: (expense: DailyExpenseItem) => void;
  onDeleteExpense: (expenseId: string) => void;
  onAddPreset: (preset: ExpensePreset) => void;
  onDeletePreset: (presetId: string) => void;
  onUpdateLivingBudget?: (nextBudget: number) => void;
  onUpdateCategoryBudget?: (category: ExpenseCategory, budget: number) => void;
}

const CATEGORY_META: Record<
  ExpenseCategory,
  { Icon: typeof Coffee; barClass: string; textClass: string }
> = {
  food: { Icon: Coffee, barClass: 'bg-sky-600 dark:bg-[#FAF8EC]', textClass: 'text-sky-700 dark:text-[#FAF8EC]' },
  transport: { Icon: Car, barClass: 'bg-sky-300', textClass: 'text-sky-700 dark:text-sky-300' },
  shopping: { Icon: ShoppingBag, barClass: 'bg-amber-300', textClass: 'text-amber-700 dark:text-amber-300' },
  health: { Icon: HeartPulse, barClass: 'bg-emerald-300', textClass: 'text-emerald-700 dark:text-emerald-300' },
  entertainment: { Icon: Film, barClass: 'bg-violet-300', textClass: 'text-violet-300' },
  other: { Icon: MoreHorizontal, barClass: 'bg-white/45', textClass: 'text-slate-700 dark:text-white/75' },
};

function defaultDateForMonth(monthKey: string, override?: string): string {
  if (override && override.startsWith(monthKey)) return override;
  const today = getTodayDateKey();
  if (today.startsWith(monthKey)) return today;
  const { year, month } = parseMonthKey(monthKey);
  const maxDays = new Date(year, month, 0).getDate();
  const day = Math.min(maxDays, Number(today.slice(8, 10)) || 1);
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}

export function DailyExpensePanel({
  lang,
  activeMonth,
  livingExpense,
  expenses,
  creditCards,
  assets = [],
  defaultCashAssetId,
  categoryBudgets = {},
  expensePresets,
  defaultDate,
  onSaveExpense,
  onDeleteExpense,
  onAddPreset,
  onDeletePreset,
  onUpdateLivingBudget,
  onUpdateCategoryBudget,
}: DailyExpensePanelProps) {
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
    if (defaultCashAssetId && cashAssets.some((a) => a.id === defaultCashAssetId)) {
      return `asset:${defaultCashAssetId}`;
    }
    if (cashAssets.length > 0) return `asset:${cashAssets[0].id}`;
    return 'cash-unlinked';
  };

  const [amountRaw, setAmountRaw] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState<string>(() => defaultDateForMonth(activeMonth, defaultDate));
  const [paymentSource, setPaymentSource] = useState<string>(() => resolveDefaultPaymentSource());
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [formError, setFormError] = useState('');
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(
    livingExpense > 0 ? formatCurrencyInputValue(livingExpense) : ''
  );

  // Per-Category Budget Editor State
  const [editingCatBudgets, setEditingCatBudgets] = useState(false);
  const [catBudgetDrafts, setCatBudgetDrafts] = useState<Record<ExpenseCategory, string>>({
    food: '',
    transport: '',
    shopping: '',
    health: '',
    entertainment: '',
    other: '',
  });

  // Offline 1-tap Quick Presets state
  const [managingPresets, setManagingPresets] = useState(false);
  const [presetTitle, setPresetTitle] = useState('');
  const [presetAmountRaw, setPresetAmountRaw] = useState('');
  const [presetCategory, setPresetCategory] = useState<ExpenseCategory>('food');
  const [presetError, setPresetError] = useState('');
  const [presetFlash, setPresetFlash] = useState<string | null>(null);

  // Local Slip Lightbox
  const [previewSlip, setPreviewSlip] = useState<{
    url: string;
    title: string;
    amount: number;
    date: string;
  } | null>(null);

  // Keep paymentSource valid if defaultCashAssetId changes and user is not editing
  useEffect(() => {
    if (editingId) return;
    if (paymentSource.startsWith('asset:')) {
      const id = paymentSource.slice(6);
      if (!cashAssets.some((a) => a.id === id)) {
        setPaymentSource(resolveDefaultPaymentSource());
      }
    } else if (paymentSource === 'cash-unlinked' && defaultCashAssetId) {
      if (cashAssets.some((a) => a.id === defaultCashAssetId)) {
        setPaymentSource(`asset:${defaultCashAssetId}`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cashAssets, defaultCashAssetId, editingId]);

  // Sync date when user jumps here from the Bill Calendar for a specific day
  useEffect(() => {
    if (defaultDate && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate) && !editingId) {
      setDate(defaultDate);
    }
  }, [defaultDate, editingId]);

  // Keep form date synced when month changes and not editing an existing item
  const effectiveDate = useMemo(() => {
    if (editingId) return date;
    if (date.startsWith(activeMonth)) return date;
    return defaultDateForMonth(activeMonth, defaultDate);
  }, [date, activeMonth, defaultDate, editingId]);

  const analytics = useMemo(
    () => buildMonthlyExpenseAnalytics(expenses, activeMonth, livingExpense),
    [expenses, activeMonth, livingExpense]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, CreditCardItem>();
    for (const c of creditCards) map.set(c.id, c);
    return map;
  }, [creditCards]);

  const cardNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of creditCards) map.set(c.id, c.name);
    return map;
  }, [creditCards]);

  const assetNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assets) map.set(a.id, a.name);
    return map;
  }, [assets]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'all') return analytics.monthExpenses;
    return analytics.monthExpenses.filter((e) => e.category === categoryFilter);
  }, [analytics.monthExpenses, categoryFilter]);

  const selectedCardId = paymentSource.startsWith('card:') ? paymentSource.slice(5) : undefined;
  const selectedCard = selectedCardId ? cardMap.get(selectedCardId) : undefined;
  const selectedCardBilling = selectedCard
    ? resolveCardTransactionBilling(selectedCard, effectiveDate)
    : null;
  const selectedAssetId = paymentSource.startsWith('asset:') ? paymentSource.slice(6) : undefined;

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setTitle('');
    setNote('');
    setPaymentSource(resolveDefaultPaymentSource());
    setImageUrl('');
    setFormError('');
  };

  const handleSlipUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlip(true);
    setFormError('');
    try {
      const compressed = await compressImageFile(file, 640, 0.72);
      setImageUrl(compressed);
      setShowDetails(true);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
          ? 'Could not process image file.'
          : 'ไม่สามารถประมวลผลรูปสลิปได้'
      );
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleTapPreset = (preset: ExpensePreset) => {
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `exp-${Date.now()}`;
    onSaveExpense({
      id,
      title: preset.title,
      category: preset.category,
      amount: preset.amount,
      date: effectiveDate,
      cardId: selectedCardId,
      assetId: selectedCardId ? undefined : selectedAssetId,
    });
    const sourceName = selectedCardId
      ? cardNameMap.get(selectedCardId)
      : selectedAssetId
      ? assetNameMap.get(selectedAssetId)
      : undefined;
    setPresetFlash(
      isEn
        ? `Logged "${preset.title}" (${formatTHB(preset.amount)})${sourceName ? ` · ${sourceName}` : ''}`
        : `บันทึก “${preset.title}” ${formatTHB(preset.amount)}${sourceName ? ` · ตัดจาก ${sourceName}` : ''} แล้ว`
    );
    window.setTimeout(() => {
      setPresetFlash((prev) => (prev && prev.includes(preset.title) ? null : prev));
    }, 2800);
  };

  const handleCreatePreset = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(presetAmountRaw);
    const trimmed = presetTitle.trim();
    if (!trimmed) {
      setPresetError(isEn ? 'Please enter a preset name.' : 'กรุณากรอกชื่อปุ่มลัด');
      return;
    }
    if (amount <= 0) {
      setPresetError(isEn ? 'Please enter an amount greater than 0.' : 'กรุณากรอกจำนวนเงินมากกว่า 0');
      return;
    }

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `preset-${Date.now()}`;

    onAddPreset({
      id,
      title: trimmed,
      category: presetCategory,
      amount,
    });
    setPresetTitle('');
    setPresetAmountRaw('');
    setPresetError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(amountRaw);
    if (amount <= 0) {
      setFormError(isEn ? 'Enter an amount greater than 0.' : 'กรุณากรอกจำนวนเงินที่มากกว่า 0');
      return;
    }

    const finalTitle = title.trim() || getExpenseCategoryLabel(category, lang);
    const id =
      editingId ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `exp-${Date.now()}`);

    onSaveExpense({
      id,
      title: finalTitle,
      category,
      amount,
      date: effectiveDate,
      cardId: selectedCardId,
      assetId: selectedCardId ? undefined : selectedAssetId,
      note: note.trim() || undefined,
      imageUrl: imageUrl || undefined,
    });

    resetForm();
  };

  const handleStartEdit = (item: DailyExpenseItem) => {
    setEditingId(item.id);
    setAmountRaw(formatCurrencyInputValue(item.amount));
    setTitle(item.title);
    setCategory(item.category);
    setDate(item.date);
    if (item.cardId) {
      setPaymentSource(`card:${item.cardId}`);
    } else if (item.assetId && cashAssets.some((a) => a.id === item.assetId)) {
      setPaymentSource(`asset:${item.assetId}`);
    } else {
      setPaymentSource('cash-unlinked');
    }
    setNote(item.note ?? '');
    setImageUrl(item.imageUrl ?? '');
    setShowDetails(true);
    setFormError('');
  };

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    if (!onUpdateLivingBudget) return;
    const val = parseCurrencyInput(budgetDraft);
    onUpdateLivingBudget(val);
    setEditingBudget(false);
  };

  const openCatBudgetEditor = () => {
    const nextDrafts = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORY_ORDER) {
      const cap = categoryBudgets[cat] ?? 0;
      nextDrafts[cat] = cap > 0 ? formatCurrencyInputValue(cap) : '';
    }
    setCatBudgetDrafts(nextDrafts);
    setEditingCatBudgets(true);
  };

  const handleSaveCatBudgets = (e: FormEvent) => {
    e.preventDefault();
    if (!onUpdateCategoryBudget) return;
    for (const cat of EXPENSE_CATEGORY_ORDER) {
      onUpdateCategoryBudget(cat, parseCurrencyInput(catBudgetDrafts[cat] ?? ''));
    }
    setEditingCatBudgets(false);
  };

  const isOverBudget = analytics.budget > 0 && analytics.overBudgetAmount > 0;
  const isNearBudget = analytics.budget > 0 && analytics.usedPercent >= 80 && !isOverBudget;
  const barWidthPct = Math.min(100, Math.max(0, analytics.usedPercent));

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Row 1: Living Budget vs Actual Spent Summary */}
      <SpotlightPanel className="rounded-[28px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-white/55">
              {isEn
                ? `Actual Spending vs Living Budget · ${formatThaiMonthShort(activeMonth, lang)}`
                : `รายจ่ายจริงเทียบงบกินอยู่ · ${formatThaiMonthShort(activeMonth, lang)}`}
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white sensitive-value">
                <AnimatedNumber value={analytics.totalSpent} />
                <sup className="text-sm font-normal text-slate-600 dark:text-white/65 ml-0.5">฿</sup>
              </span>
              {analytics.budget > 0 && (
                <span className="text-sm text-slate-500 dark:text-white/55 font-mono tabular-nums sensitive-value">
                  / {formatTHB(analytics.budget)} ({Math.round(analytics.usedPercent)}%)
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="text-right">
              <div className="text-slate-500 dark:text-white/50">
                {isOverBudget
                  ? isEn
                    ? 'Over Budget'
                    : 'เกินงบกินอยู่'
                  : isEn
                  ? 'Remaining Budget'
                  : 'งบคงเหลือเดือนนี้'}
              </div>
              <div
                className={`mt-0.5 font-mono tabular-nums text-base font-semibold sensitive-value ${
                  isOverBudget
                    ? 'text-rose-700 dark:text-rose-300'
                    : isNearBudget
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {analytics.budget > 0
                  ? isOverBudget
                    ? `-${formatTHB(analytics.overBudgetAmount)}`
                    : formatTHB(analytics.remainingBudget)
                  : '—'}
              </div>
            </div>

            <div className="h-7 w-px bg-slate-900/[0.08] dark:bg-white/12 hidden sm:block" aria-hidden="true" />

            <div className="text-right">
              <div className="text-slate-500 dark:text-white/50">
                {isEn
                  ? `Safe Daily (${analytics.daysRemaining}d left)`
                  : `ใช้ได้เฉลี่ย/วัน (เหลือ ${analytics.daysRemaining} วัน)`}
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                {analytics.budget > 0 && analytics.daysRemaining > 0
                  ? `${formatTHB(analytics.safeDailySpend)}/${isEn ? 'd' : 'วัน'}`
                  : '—'}
              </div>
            </div>

            {onUpdateLivingBudget && (
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft(livingExpense > 0 ? formatCurrencyInputValue(livingExpense) : '');
                  setEditingBudget((v) => !v);
                }}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/12 dark:border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Edit Budget' : 'ปรับงบกินอยู่'}
              </button>
            )}
          </div>
        </div>

        {/* Inline Living Budget Quick Editor */}
        {editingBudget && onUpdateLivingBudget && (
          <form
            onSubmit={handleSaveBudget}
            className="glass-subpanel rounded-2xl p-4 flex flex-wrap items-end gap-3 animate-panel-enter"
          >
            <label className="flex-1 min-w-[180px]">
              <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                {isEn ? 'Monthly Living Budget (THB)' : 'งบกินอยู่รายเดือน (บาท)'}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(sanitizeDecimalInput(e.target.value))}
                placeholder="12000.00"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Save' : 'บันทึก'}
            </button>
            <button
              type="button"
              onClick={() => setEditingBudget(false)}
              className="px-3 py-2 text-xs text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
          </form>
        )}

        {/* Budget Progress Track */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
            <div
              style={{ width: `${barWidthPct}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                isOverBudget
                  ? 'bg-rose-400'
                  : isNearBudget
                  ? 'bg-amber-300'
                  : 'bg-sky-600 dark:bg-[#FAF8EC]'
              }`}
            />
          </div>
          {isOverBudget && (
            <div className="inline-flex items-center gap-1.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? `You exceeded your living budget by ${formatTHB(analytics.overBudgetAmount)} this month.`
                  : `เดือนนี้ใช้จ่ายจริงเกินงบกินอยู่ไปแล้ว ${formatTHB(analytics.overBudgetAmount)}`}
              </span>
            </div>
          )}
          {analytics.budget === 0 && (
            <p className="text-xs text-slate-500 dark:text-white/55">
              {isEn
                ? 'Set a monthly living budget above to track remaining daily spending allowance.'
                : 'ระบุงบกินอยู่รายเดือนด้านบนเพื่อดูยอดงบคงเหลือและงบปลอดภัยต่อวัน'}
            </p>
          )}
        </div>
      </SpotlightPanel>

      {/* Row 2: 1-Tap Offline Quick Presets + Fast Manual Entry + Local Slip Photo */}
      <section className="glass-panel rounded-[28px] p-5 sm:p-6 space-y-4">
        {/* 1-Tap Quick Presets Strip (100% offline, customizable) */}
        {!editingId && (
          <div className="pb-4 border-b border-slate-900/10 dark:border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-white/75">
                <Zap className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                <span>{isEn ? '1-Tap Quick Presets' : 'ปุ่มลัดจดไว (คลิกเดียว)'}</span>
                {presetFlash && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-normal ml-1.5 animate-panel-enter">
                    <Check className="w-3 h-3" aria-hidden="true" />
                    {presetFlash}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setManagingPresets((v) => !v)}
                className="text-xs text-slate-600 dark:text-white/60 hover:text-sky-700 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer whitespace-nowrap"
              >
                {managingPresets
                  ? isEn
                    ? 'Done editing'
                    : 'เสร็จสิ้น'
                  : isEn
                  ? 'Manage presets'
                  : 'จัดการปุ่มลัด'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {expensePresets.map((preset) => {
                const { Icon, textClass } = CATEGORY_META[preset.category];
                return managingPresets ? (
                  <div
                    key={preset.id}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 text-xs rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/15 dark:border-white/15 text-slate-900 dark:text-white"
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${textClass}`} aria-hidden="true" />
                    <span>{preset.title}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-white/65 sensitive-value">
                      ฿{formatNumber(preset.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      aria-label={isEn ? `Delete ${preset.title}` : `ลบปุ่มลัด ${preset.title}`}
                      className="w-5 h-5 rounded-full hover:bg-rose-500/25 text-slate-600 dark:text-white/65 hover:text-rose-800 dark:hover:text-rose-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleTapPreset(preset)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] hover:bg-slate-900 hover:text-white dark:hover:bg-[#FAF8EC] dark:hover:text-[#181816] text-slate-800 dark:text-white/85 border border-slate-900/12 dark:border-white/12 hover:border-slate-900 dark:hover:border-[#FAF8EC] transition-colors cursor-pointer active:scale-[0.97] group whitespace-nowrap"
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${textClass} group-hover:text-white dark:group-hover:text-[#181816] transition-colors`}
                      aria-hidden="true"
                    />
                    <span>{preset.title}</span>
                    <span className="font-mono tabular-nums opacity-75 sensitive-value">
                      ฿{formatNumber(preset.amount)}
                    </span>
                  </button>
                );
              })}
              {expensePresets.length === 0 && !managingPresets && (
                <span className="text-xs text-slate-500 dark:text-white/45">
                  {isEn
                    ? 'No quick presets yet — click "Manage presets" to add frequent items.'
                    : 'ยังไม่มีปุ่มลัด — กด “จัดการปุ่มลัด” เพื่อเพิ่มรายการที่ใช้จ่ายบ่อย'}
                </span>
              )}
            </div>

            {managingPresets && (
              <form
                onSubmit={handleCreatePreset}
                className="glass-subpanel rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center animate-panel-enter"
              >
                <input
                  type="text"
                  value={presetTitle}
                  onChange={(e) => {
                    setPresetTitle(e.target.value);
                    if (presetError) setPresetError('');
                  }}
                  placeholder={isEn ? 'Preset label (e.g. Iced Latte)' : 'ชื่อปุ่มลัด เช่น กาแฟ, BTS'}
                  className="sm:col-span-4 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
                <div className="sm:col-span-3 relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                    ฿
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={presetAmountRaw}
                    onChange={(e) => {
                      setPresetAmountRaw(sanitizeDecimalInput(e.target.value));
                      if (presetError) setPresetError('');
                    }}
                    placeholder="65.00"
                    className="w-full pl-7 pr-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </div>
                <select
                  value={presetCategory}
                  onChange={(e) => setPresetCategory(e.target.value as ExpenseCategory)}
                  className="sm:col-span-3 px-3 py-2 text-xs text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                >
                  {EXPENSE_CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                      {getExpenseCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? 'Add' : 'เพิ่ม'}
                </button>
                {presetError && (
                  <p className="sm:col-span-12 text-xs text-rose-700 dark:text-rose-300 font-medium">{presetError}</p>
                )}
              </form>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {editingId
              ? isEn
                ? 'Edit Expense Entry'
                : 'แก้ไขรายการรายจ่าย'
              : isEn
              ? 'Quick Log Expense'
              : 'จดรายจ่ายด่วน'}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? 'Cancel edit' : 'ยกเลิกแก้ไข'}
              </button>
            )}
            <button
              type="button"
              onClick={() => slipInputRef.current?.click()}
              disabled={uploadingSlip}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-sky-700 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {uploadingSlip
                  ? isEn
                    ? 'Compressing...'
                    : 'กำลังย่อรูป...'
                  : imageUrl
                  ? isEn
                    ? 'Slip attached'
                    : 'แนบสลิปแล้ว'
                  : isEn
                  ? 'Attach slip'
                  : 'แนบรูปสลิป'}
              </span>
            </button>
            <input
              ref={slipInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleSlipUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <span>
                {showDetails
                  ? isEn
                    ? 'Hide details'
                    : 'ซ่อนรายละเอียดเพิ่ม'
                  : isEn
                  ? 'Date / Card / Note'
                  : 'ระบุวันที่ / บัตร / หมายเหตุ'}
              </span>
              {showDetails ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Category Quick Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPENSE_CATEGORY_ORDER.map((cat) => {
              const active = category === cat;
              const { Icon } = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] shadow-xs'
                      : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border border-slate-900/10 dark:border-white/10 hover:bg-slate-900/10 dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{getExpenseCategoryLabel(cat, lang)}</span>
                </button>
              );
            })}
          </div>

          {/* Primary Amount + Optional Title + Save Button */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-3 relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                ฿
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={amountRaw}
                onChange={(e) => {
                  setAmountRaw(sanitizeDecimalInput(e.target.value));
                  if (formError) setFormError('');
                }}
                placeholder={isEn ? 'Amount (120.50)' : 'ยอดจ่าย (120.50)'}
                className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
            </div>

            <div className="sm:col-span-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'Note / item name'
                    : 'ชื่อรายการ เช่น กาแฟ BTS'
                }
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                aria-label={isEn ? 'Payment Source' : 'จ่ายจากบัญชี / บัตร'}
                value={paymentSource}
                onChange={(e) => setPaymentSource(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
              >
                {cashAssets.length > 0 && (
                  <optgroup
                    label={
                      isEn ? 'Cash / Bank (Auto-Deduct)' : 'บัญชีเงินสด / ธนาคาร (หักอัตโนมัติ)'
                    }
                  >
                    {cashAssets.map((a) => (
                      <option key={a.id} value={`asset:${a.id}`} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                        {a.name} ({formatTHB(a.amount)})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={isEn ? 'Budget Only' : 'ไม่ผูกบัญชี'}>
                  <option value="cash-unlinked" className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                    {isEn ? 'Cash / PromptPay' : 'เงินสดทั่วไป (ไม่หักบัญชี)'}
                  </option>
                </optgroup>
                {creditCards.length > 0 && (
                  <optgroup label={isEn ? 'Credit & Cash Cards' : 'บัตรเครดิต / บัตรกดเงินสด'}>
                    {creditCards.map((c) => (
                      <option key={c.id} value={`card:${c.id}`} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                        {c.name}
                        {c.last4 ? ` ••${c.last4}` : ''} ({isEn ? `Cut ${c.statementDay}` : `ตัดรอบ ${c.statementDay}`})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>
                  {editingId
                    ? isEn
                      ? 'Update'
                      : 'อัปเดต'
                    : isEn
                    ? 'Log Spend'
                    : 'บันทึกรายจ่าย'}
                </span>
              </button>
            </div>
          </div>

          {selectedCard && selectedCardBilling && (
            <div
              className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed border ${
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

          {/* Expandable Details (Calendar Date, Note, Local Slip Photo) */}
          {showDetails && (
            <div className="space-y-3 pt-2 border-t border-slate-900/10 dark:border-white/10 animate-panel-enter">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                    {isEn ? 'Date' : 'วันที่ใช้จ่าย'}
                  </span>
                  <ThaiDatePicker
                    value={effectiveDate}
                    onChange={(d) => d && setDate(d)}
                    lang={lang}
                  />
                </div>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                    {isEn ? 'Extra Note' : 'หมายเหตุเพิ่มเติม'}
                  </span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={isEn ? 'Optional note' : 'บันทึกเพิ่มเติม'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>
              </div>

              {/* Local Slip / Receipt Preview Bar */}
              {imageUrl && (
                <div className="glass-subpanel rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={imageUrl}
                      alt={isEn ? 'Attached slip preview' : 'ตัวอย่างรูปสลิป'}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-900/15 dark:border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {isEn ? 'Slip / receipt photo ready (saved locally)' : 'แนบรูปสลิปแล้ว (เก็บในเครื่อง 100%)'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-white/50">
                        {isEn ? 'Compressed automatically in your browser' : 'ย่อขนาดอัตโนมัติในเบราว์เซอร์ ไม่ส่งออกนอกเครื่อง'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => slipInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full cursor-pointer"
                    >
                      {isEn ? 'Replace' : 'เปลี่ยนรูป'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      aria-label={isEn ? 'Remove slip photo' : 'ลบรูปสลิป'}
                      className="w-7 h-7 rounded-full text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {formError && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{formError}</p>}
        </form>
      </section>

      {/* Row 3: Category Breakdown (5 cols) + Daily Expense List (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Category Breakdown & Per-Category Budgets */}
        <section className="lg:col-span-5 glass-panel rounded-[28px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Category Budgets & Split' : 'งบและสัดส่วนแยกตามหมวด'}
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-white/50 font-mono tabular-nums">
                {analytics.monthExpenses.length} {isEn ? 'entries' : 'รายการ'}
              </span>
            </div>
            {onUpdateCategoryBudget && (
              <button
                type="button"
                onClick={() =>
                  editingCatBudgets ? setEditingCatBudgets(false) : openCatBudgetEditor()
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.13] border border-slate-900/12 dark:border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                {editingCatBudgets
                  ? isEn
                    ? 'Close'
                    : 'ปิด'
                  : isEn
                  ? 'Set Caps'
                  : 'ตั้งงบรายหมวด'}
              </button>
            )}
          </div>

          {editingCatBudgets && onUpdateCategoryBudget && (
            <form
              onSubmit={handleSaveCatBudgets}
              className="glass-subpanel rounded-2xl p-3.5 space-y-2.5 animate-panel-enter"
            >
              <div className="text-[11px] text-slate-600 dark:text-white/60">
                {isEn
                  ? 'Optional monthly spending limit per category (leave blank for no limit).'
                  : 'ตั้งเพดานงบต่อเดือนแยกรายหมวด (เว้นว่างหากไม่จำกัด)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXPENSE_CATEGORY_ORDER.map((cat) => (
                  <label key={cat} className="block">
                    <span className="block text-[11px] text-slate-600 dark:text-white/65 mb-1 truncate">
                      {getExpenseCategoryLabel(cat, lang)}
                    </span>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 dark:text-white/40 pointer-events-none">
                        ฿
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={catBudgetDrafts[cat]}
                        onChange={(e) =>
                          setCatBudgetDrafts((prev) => ({
                            ...prev,
                            [cat]: sanitizeDecimalInput(e.target.value),
                          }))
                        }
                        placeholder="0.00"
                        className="w-full pl-6 pr-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                      />
                    </div>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingCatBudgets(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Save Caps' : 'บันทึกงบรายหมวด'}
                </button>
              </div>
            </form>
          )}

          {analytics.totalSpent === 0 &&
          Object.values(categoryBudgets).every((v) => !v || v <= 0) ? (
            <p className="text-xs text-slate-500 dark:text-white/55 py-6 text-center">
              {isEn
                ? 'Log your first daily expense above or set category caps to track spending.'
                : 'เริ่มจดรายจ่ายด้านบน หรือกดตั้งงบรายหมวดเพื่อคุมค่าใช้จ่ายแต่ละประเภท'}
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.byCategory
                .filter((row) => row.amount > 0 || (categoryBudgets[row.category] ?? 0) > 0)
                .map((row) => {
                  const meta = CATEGORY_META[row.category];
                  const Icon = meta.Icon;
                  const active = categoryFilter === row.category;
                  const cap = categoryBudgets[row.category] ?? 0;
                  const hasCap = cap > 0;
                  const capPct = hasCap ? (row.amount / cap) * 100 : row.sharePercent;
                  const isCatOver = hasCap && row.amount > cap;
                  const isCatNear = hasCap && !isCatOver && capPct >= 80;
                  return (
                    <button
                      key={row.category}
                      type="button"
                      onClick={() =>
                        setCategoryFilter((prev) =>
                          prev === row.category ? 'all' : row.category
                        )
                      }
                      className={`w-full text-left p-2.5 -mx-2.5 rounded-2xl transition-colors cursor-pointer ${
                        active ? 'bg-slate-900/[0.07] dark:bg-white/[0.09]' : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-2 text-slate-800 dark:text-white/85 font-medium truncate">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${meta.textClass}`} aria-hidden="true" />
                          <span className="truncate">
                            {getExpenseCategoryLabel(row.category, lang)}
                          </span>
                          <span className="text-slate-500 dark:text-white/45 font-mono">({row.count})</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-white shrink-0 sensitive-value">
                          {formatTHB(row.amount)}
                          {hasCap ? (
                            <span
                              className={`ml-1 ${
                                isCatOver
                                  ? 'text-rose-700 dark:text-rose-300'
                                  : isCatNear
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-slate-500 dark:text-white/50'
                              }`}
                            >
                              / {formatTHB(cap)}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-white/50 ml-1">
                              ({Math.round(row.sharePercent)}%)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/10 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(row.amount > 0 ? 4 : 0, capPct))}%` }}
                          className={`h-full rounded-full transition-all duration-200 ${
                            isCatOver
                              ? 'bg-rose-400'
                              : isCatNear
                              ? 'bg-amber-300'
                              : meta.barClass
                          }`}
                        />
                      </div>
                      {hasCap && (isCatOver || isCatNear) && (
                        <div
                          className={`mt-1 text-[11px] ${
                            isCatOver ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isCatOver
                            ? isEn
                              ? `Over cap by ${formatTHB(row.amount - cap)}`
                              : `เกินงบหมวดนี้แล้ว ${formatTHB(row.amount - cap)}`
                            : isEn
                            ? `${Math.round(capPct)}% of cap used`
                            : `ใช้ไปแล้ว ${Math.round(capPct)}% ของงบหมวด`}
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          )}
        </section>

        {/* Daily Expense Ledger */}
        <section className="lg:col-span-7 glass-panel rounded-[28px] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Expense History' : 'รายการรายจ่ายประจำเดือน'}
            </h3>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
              >
                {isEn ? 'Show all categories' : 'แสดงทุกหมวด'}
              </button>
            )}
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-white/55">
              {isEn
                ? 'No daily expenses recorded for this month yet.'
                : 'ยังไม่มีรายการรายจ่ายในเดือนนี้ — ลองจดรายการแรกด้านบนได้เลย'}
            </div>
          ) : (
            <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
              {filteredExpenses.map((exp) => {
                const meta = CATEGORY_META[exp.category];
                const Icon = meta.Icon;
                const cardObj = exp.cardId ? cardMap.get(exp.cardId) : undefined;
                const linkedCard = exp.cardId ? cardNameMap.get(exp.cardId) : undefined;
                const expCardBilling = cardObj
                  ? resolveCardTransactionBilling(cardObj, exp.date)
                  : null;
                const linkedAsset = !linkedCard && exp.assetId ? assetNameMap.get(exp.assetId) : undefined;
                return (
                  <div
                    key={exp.id}
                    className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-white/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {exp.imageUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSlip({
                              url: exp.imageUrl!,
                              title: exp.title,
                              amount: exp.amount,
                              date: exp.date,
                            })
                          }
                          title={isEn ? 'View slip photo' : 'ดูรูปสลิปแนบ'}
                          className="w-9 h-9 rounded-xl overflow-hidden border border-slate-900/15 dark:border-white/20 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={exp.imageUrl}
                            alt={exp.title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] flex items-center justify-center shrink-0">
                          <Icon className={`w-4 h-4 ${meta.textClass}`} aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{exp.title}</div>
                        <div className="text-xs text-slate-500 dark:text-white/55 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{formatDateDisplay(exp.date, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getExpenseCategoryLabel(exp.category, lang)}</span>
                          {linkedCard && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-[#FAF8EC]/85">
                                <CreditCard className="w-3 h-3" aria-hidden="true" />
                                {linkedCard}
                              </span>
                            </>
                          )}
                          {expCardBilling?.rolledOver && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                {isEn
                                  ? `Bills ${formatThaiMonthShort(expCardBilling.dueMonth, lang)}`
                                  : `ยกไปบิล ${formatThaiMonthShort(expCardBilling.dueMonth, lang)}`}
                              </span>
                            </>
                          )}
                          {linkedAsset && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300/90">
                                <Wallet className="w-3 h-3" aria-hidden="true" />
                                {linkedAsset}
                              </span>
                            </>
                          )}
                          {exp.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[160px]">{exp.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white sensitive-value mr-0.5">
                        -{formatNumber(exp.amount)}฿
                      </span>
                      {exp.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSlip({
                              url: exp.imageUrl!,
                              title: exp.title,
                              amount: exp.amount,
                              date: exp.date,
                            })
                          }
                          aria-label={isEn ? 'View slip photo' : 'ดูรูปสลิป'}
                          className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(exp)}
                        aria-label={isEn ? 'Edit expense' : 'แก้ไขรายจ่าย'}
                        className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={isEn ? 'Delete expense' : 'ลบรายจ่าย'}
                        className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Offline Slip / Receipt Lightbox Modal */}
      {previewSlip && (
        <ModalPortal onClose={() => setPreviewSlip(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 dark:bg-black/80 backdrop-blur-md p-4"
            onClick={() => setPreviewSlip(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-md glass-window rounded-[28px] overflow-hidden animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{previewSlip.title}</div>
                  <div className="text-xs text-slate-500 dark:text-white/55 flex items-center gap-2">
                    <span>{formatDateDisplay(previewSlip.date, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                      {formatTHB(previewSlip.amount)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(null)}
                  aria-label={isEn ? 'Close preview' : 'ปิดรูปสลิป'}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-4 bg-white/80 dark:bg-black/40 flex items-center justify-center max-h-[72vh] overflow-auto">
                <img
                  src={previewSlip.url}
                  alt={previewSlip.title}
                  className="max-w-full max-h-[65vh] rounded-2xl object-contain"
                />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
