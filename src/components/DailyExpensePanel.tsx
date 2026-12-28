import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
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
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  CreditCardItem,
  DailyExpenseItem,
  ExpenseCategory,
  ExpensePreset,
} from '../types/debt';
import {
  buildMonthlyExpenseAnalytics,
  EXPENSE_CATEGORY_ORDER,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getExpenseCategoryLabel,
  getTodayDateKey,
  parseMonthKey,
} from '../utils/debtMath';
import { compressImageFile } from '../utils/imageUpload';
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';
import { ThaiDatePicker } from './ThaiDatePicker';

interface DailyExpensePanelProps {
  lang: AppLanguage;
  activeMonth: string;
  livingExpense: number;
  expenses: DailyExpenseItem[];
  creditCards: CreditCardItem[];
  expensePresets: ExpensePreset[];
  defaultDate?: string;
  onSaveExpense: (expense: DailyExpenseItem) => void;
  onDeleteExpense: (expenseId: string) => void;
  onAddPreset: (preset: ExpensePreset) => void;
  onDeletePreset: (presetId: string) => void;
  onUpdateLivingBudget?: (nextBudget: number) => void;
}

const CATEGORY_META: Record<
  ExpenseCategory,
  { Icon: typeof Coffee; barClass: string; textClass: string }
> = {
  food: { Icon: Coffee, barClass: 'bg-[#FAF8EC]', textClass: 'text-[#FAF8EC]' },
  transport: { Icon: Car, barClass: 'bg-sky-300', textClass: 'text-sky-300' },
  shopping: { Icon: ShoppingBag, barClass: 'bg-amber-300', textClass: 'text-amber-300' },
  health: { Icon: HeartPulse, barClass: 'bg-emerald-300', textClass: 'text-emerald-300' },
  entertainment: { Icon: Film, barClass: 'bg-violet-300', textClass: 'text-violet-300' },
  other: { Icon: MoreHorizontal, barClass: 'bg-white/45', textClass: 'text-white/75' },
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
  expensePresets,
  defaultDate,
  onSaveExpense,
  onDeleteExpense,
  onAddPreset,
  onDeletePreset,
  onUpdateLivingBudget,
}: DailyExpensePanelProps) {
  const isEn = lang === 'en';
  const slipInputRef = useRef<HTMLInputElement | null>(null);
  const [amountRaw, setAmountRaw] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState<string>(() => defaultDateForMonth(activeMonth, defaultDate));
  const [cardId, setCardId] = useState('');
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [formError, setFormError] = useState('');
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(
    livingExpense > 0 ? String(livingExpense) : ''
  );

  // Offline 1-tap Quick Presets state
  const [managingPresets, setManagingPresets] = useState(false);
  const [presetTitle, setPresetTitle] = useState('');
  const [presetAmountRaw, setPresetAmountRaw] = useState('');
  const [presetCategory, setPresetCategory] = useState<ExpenseCategory>('food');
  const [presetFlash, setPresetFlash] = useState<string | null>(null);

  // Local Slip Lightbox
  const [previewSlip, setPreviewSlip] = useState<{
    url: string;
    title: string;
    amount: number;
    date: string;
  } | null>(null);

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

  const cardNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of creditCards) map.set(c.id, c.name);
    return map;
  }, [creditCards]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'all') return analytics.monthExpenses;
    return analytics.monthExpenses.filter((e) => e.category === categoryFilter);
  }, [analytics.monthExpenses, categoryFilter]);

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setTitle('');
    setNote('');
    setCardId('');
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
    });
    setPresetFlash(
      isEn
        ? `Logged "${preset.title}" (${formatTHB(preset.amount)})`
        : `บันทึก “${preset.title}” ${formatTHB(preset.amount)} แล้ว`
    );
    window.setTimeout(() => {
      setPresetFlash((prev) => (prev && prev.includes(preset.title) ? null : prev));
    }, 2600);
  };

  const handleCreatePreset = (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number(presetAmountRaw.replace(/,/g, '')) || 0);
    const trimmed = presetTitle.trim();
    if (!trimmed || amount <= 0) return;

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
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(amountRaw.replace(/,/g, '')) || 0;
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
      cardId: cardId || undefined,
      note: note.trim() || undefined,
      imageUrl: imageUrl || undefined,
    });

    resetForm();
  };

  const handleStartEdit = (item: DailyExpenseItem) => {
    setEditingId(item.id);
    setAmountRaw(String(item.amount));
    setTitle(item.title);
    setCategory(item.category);
    setDate(item.date);
    setCardId(item.cardId ?? '');
    setNote(item.note ?? '');
    setImageUrl(item.imageUrl ?? '');
    setShowDetails(true);
    setFormError('');
  };

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    if (!onUpdateLivingBudget) return;
    const val = Math.max(0, Number(budgetDraft.replace(/,/g, '')) || 0);
    onUpdateLivingBudget(val);
    setEditingBudget(false);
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
            <div className="text-xs text-white/55">
              {isEn
                ? `Actual Spending vs Living Budget · ${formatThaiMonthShort(activeMonth, lang)}`
                : `รายจ่ายจริงเทียบงบกินอยู่ · ${formatThaiMonthShort(activeMonth, lang)}`}
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-white sensitive-value">
                <AnimatedNumber value={analytics.totalSpent} />
                <sup className="text-sm font-normal text-white/65 ml-0.5">฿</sup>
              </span>
              {analytics.budget > 0 && (
                <span className="text-sm text-white/55 font-mono tabular-nums sensitive-value">
                  / {formatTHB(analytics.budget)} ({Math.round(analytics.usedPercent)}%)
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="text-right">
              <div className="text-white/50">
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
                    ? 'text-rose-300'
                    : isNearBudget
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }`}
              >
                {analytics.budget > 0
                  ? isOverBudget
                    ? `-${formatTHB(analytics.overBudgetAmount)}`
                    : formatTHB(analytics.remainingBudget)
                  : '—'}
              </div>
            </div>

            <div className="h-7 w-px bg-white/12 hidden sm:block" aria-hidden="true" />

            <div className="text-right">
              <div className="text-white/50">
                {isEn
                  ? `Safe Daily (${analytics.daysRemaining}d left)`
                  : `ใช้ได้เฉลี่ย/วัน (เหลือ ${analytics.daysRemaining} วัน)`}
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-[#FAF8EC] sensitive-value">
                {analytics.budget > 0 && analytics.daysRemaining > 0
                  ? `${formatTHB(analytics.safeDailySpend)}/${isEn ? 'd' : 'วัน'}`
                  : '—'}
              </div>
            </div>

            {onUpdateLivingBudget && (
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft(livingExpense > 0 ? String(livingExpense) : '');
                  setEditingBudget((v) => !v);
                }}
                className="px-3.5 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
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
              <span className="block text-xs text-white/65 mb-1">
                {isEn ? 'Monthly Living Budget (THB)' : 'งบกินอยู่รายเดือน (บาท)'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={budgetDraft ? Number(budgetDraft).toLocaleString('th-TH') : ''}
                onChange={(e) => setBudgetDraft(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="12,000"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-white bg-black/35 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Save' : 'บันทึก'}
            </button>
            <button
              type="button"
              onClick={() => setEditingBudget(false)}
              className="px-3 py-2 text-xs text-white/65 hover:text-white cursor-pointer"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
          </form>
        )}

        {/* Budget Progress Track */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              style={{ width: `${barWidthPct}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                isOverBudget
                  ? 'bg-rose-400'
                  : isNearBudget
                  ? 'bg-amber-300'
                  : 'bg-[#FAF8EC]'
              }`}
            />
          </div>
          {isOverBudget && (
            <div className="inline-flex items-center gap-1.5 text-xs text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? `You exceeded your living budget by ${formatTHB(analytics.overBudgetAmount)} this month.`
                  : `เดือนนี้ใช้จ่ายจริงเกินงบกินอยู่ไปแล้ว ${formatTHB(analytics.overBudgetAmount)}`}
              </span>
            </div>
          )}
          {analytics.budget === 0 && (
            <p className="text-xs text-white/55">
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
          <div className="pb-4 border-b border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
                <Zap className="w-3.5 h-3.5 text-[#FAF8EC]" aria-hidden="true" />
                <span>{isEn ? '1-Tap Quick Presets' : 'ปุ่มลัดจดไว (คลิกเดียว)'}</span>
                {presetFlash && (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-normal ml-1.5 animate-panel-enter">
                    <Check className="w-3 h-3" aria-hidden="true" />
                    {presetFlash}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setManagingPresets((v) => !v)}
                className="text-xs text-white/60 hover:text-[#FAF8EC] transition-colors cursor-pointer whitespace-nowrap"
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
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 text-xs rounded-full bg-white/[0.08] border border-white/15 text-white"
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${textClass}`} aria-hidden="true" />
                    <span>{preset.title}</span>
                    <span className="font-mono tabular-nums text-white/65 sensitive-value">
                      ฿{formatNumber(preset.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      aria-label={isEn ? `Delete ${preset.title}` : `ลบปุ่มลัด ${preset.title}`}
                      className="w-5 h-5 rounded-full hover:bg-rose-500/25 text-white/65 hover:text-rose-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleTapPreset(preset)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-white/[0.06] hover:bg-[#FAF8EC] text-white/85 hover:text-[#181816] border border-white/12 hover:border-[#FAF8EC] transition-colors cursor-pointer active:scale-[0.97] group whitespace-nowrap"
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${textClass} group-hover:text-[#181816] transition-colors`}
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
                <span className="text-xs text-white/45">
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
                  onChange={(e) => setPresetTitle(e.target.value)}
                  placeholder={isEn ? 'Preset label (e.g. Iced Latte)' : 'ชื่อปุ่มลัด เช่น กาแฟ, BTS'}
                  className="sm:col-span-4 px-3 py-2 text-xs text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
                <div className="sm:col-span-3 relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45 pointer-events-none">
                    ฿
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={presetAmountRaw ? Number(presetAmountRaw).toLocaleString('th-TH') : ''}
                    onChange={(e) => setPresetAmountRaw(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="65"
                    className="w-full pl-7 pr-3 py-2 text-xs font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60"
                  />
                </div>
                <select
                  value={presetCategory}
                  onChange={(e) => setPresetCategory(e.target.value as ExpenseCategory)}
                  className="sm:col-span-3 px-3 py-2 text-xs text-white bg-[#1B1A18] border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60"
                >
                  {EXPENSE_CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {getExpenseCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? 'Add' : 'เพิ่ม'}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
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
                className="inline-flex items-center gap-1 text-xs text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? 'Cancel edit' : 'ยกเลิกแก้ไข'}
              </button>
            )}
            <button
              type="button"
              onClick={() => slipInputRef.current?.click()}
              disabled={uploadingSlip}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 hover:text-[#FAF8EC] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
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
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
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
                      ? 'bg-[#FAF8EC] text-[#181816] shadow-xs'
                      : 'bg-white/[0.06] text-white/75 border border-white/10 hover:bg-white/[0.12] hover:text-white'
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
            <div className="sm:col-span-4 relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-white/45 pointer-events-none">
                ฿
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={amountRaw ? Number(amountRaw).toLocaleString('th-TH') : ''}
                onChange={(e) => {
                  setAmountRaw(e.target.value.replace(/[^\d]/g, ''));
                  if (formError) setFormError('');
                }}
                placeholder={isEn ? 'Amount (e.g. 120)' : 'ยอดจ่าย (เช่น 120)'}
                className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
              />
            </div>

            <div className="sm:col-span-5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'Note / item name (optional)'
                    : 'ชื่อรายการ เช่น กาแฟ ข้าวมันไก่ BTS (ไม่บังคับ)'
                }
                className="w-full px-4 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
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

          {/* Expandable Details (Calendar Date, Card Link, Note, Local Slip Photo) */}
          {showDetails && (
            <div className="space-y-3 pt-2 border-t border-white/10 animate-panel-enter">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <span className="block text-xs text-white/65 mb-1">
                    {isEn ? 'Date' : 'วันที่ใช้จ่าย'}
                  </span>
                  <ThaiDatePicker
                    value={effectiveDate}
                    onChange={(d) => d && setDate(d)}
                    lang={lang}
                  />
                </div>

                <label className="block">
                  <span className="block text-xs text-white/65 mb-1">
                    {isEn ? 'Payment Method' : 'ช่องทางชำระ'}
                  </span>
                  <select
                    value={cardId}
                    onChange={(e) => setCardId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-white bg-[#1B1A18] border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                  >
                    <option value="">
                      {isEn ? 'Cash / PromptPay / Bank' : 'เงินสด / โอน / พร้อมเพย์'}
                    </option>
                    {creditCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.last4 ? ` ••${c.last4}` : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs text-white/65 mb-1">
                    {isEn ? 'Extra Note' : 'หมายเหตุเพิ่มเติม'}
                  </span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={isEn ? 'Optional note' : 'บันทึกเพิ่มเติม'}
                    className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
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
                      className="w-11 h-11 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">
                        {isEn ? 'Slip / receipt photo ready (saved locally)' : 'แนบรูปสลิปแล้ว (เก็บในเครื่อง 100%)'}
                      </div>
                      <div className="text-[11px] text-white/50">
                        {isEn ? 'Compressed automatically in your browser' : 'ย่อขนาดอัตโนมัติในเบราว์เซอร์ ไม่ส่งออกนอกเครื่อง'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => slipInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs text-white/75 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] rounded-full cursor-pointer"
                    >
                      {isEn ? 'Replace' : 'เปลี่ยนรูป'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      aria-label={isEn ? 'Remove slip photo' : 'ลบรูปสลิป'}
                      className="w-7 h-7 rounded-full text-white/55 hover:text-rose-300 hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {formError && <p className="text-xs text-rose-300 font-medium">{formError}</p>}
        </form>
      </section>

      {/* Row 3: Category Breakdown (5 cols) + Daily Expense List (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Category Breakdown */}
        <section className="lg:col-span-5 glass-panel rounded-[28px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              {isEn ? 'Spending by Category' : 'สัดส่วนรายจ่ายแยกหมวด'}
            </h3>
            <span className="text-xs text-white/50 font-mono tabular-nums">
              {analytics.monthExpenses.length} {isEn ? 'entries' : 'รายการ'}
            </span>
          </div>

          {analytics.totalSpent === 0 ? (
            <p className="text-xs text-white/55 py-6 text-center">
              {isEn
                ? 'Log your first daily expense above to see category distribution.'
                : 'เริ่มจดรายจ่ายรายการแรกด้านบน เพื่อดูสัดส่วนแยกหมวดหมู่'}
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.byCategory
                .filter((row) => row.amount > 0)
                .map((row) => {
                  const meta = CATEGORY_META[row.category];
                  const Icon = meta.Icon;
                  const active = categoryFilter === row.category;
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
                        active ? 'bg-white/[0.09]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-2 text-white/85 font-medium truncate">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${meta.textClass}`} aria-hidden="true" />
                          <span className="truncate">
                            {getExpenseCategoryLabel(row.category, lang)}
                          </span>
                          <span className="text-white/45 font-mono">({row.count})</span>
                        </span>
                        <span className="font-mono tabular-nums text-white shrink-0 sensitive-value">
                          {formatTHB(row.amount)}{' '}
                          <span className="text-white/50">({Math.round(row.sharePercent)}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, row.sharePercent)}%` }}
                          className={`h-full rounded-full ${meta.barClass} transition-all duration-200`}
                        />
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </section>

        {/* Daily Expense Ledger */}
        <section className="lg:col-span-7 glass-panel rounded-[28px] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">
              {isEn ? 'Expense History' : 'รายการรายจ่ายประจำเดือน'}
            </h3>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
              >
                {isEn ? 'Show all categories' : 'แสดงทุกหมวด'}
              </button>
            )}
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-white/55">
              {isEn
                ? 'No daily expenses recorded for this month yet.'
                : 'ยังไม่มีรายการรายจ่ายในเดือนนี้ — ลองจดรายการแรกด้านบนได้เลย'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {filteredExpenses.map((exp) => {
                const meta = CATEGORY_META[exp.category];
                const Icon = meta.Icon;
                const linkedCard = exp.cardId ? cardNameMap.get(exp.cardId) : undefined;
                return (
                  <div
                    key={exp.id}
                    className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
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
                          className="w-9 h-9 rounded-xl overflow-hidden border border-white/20 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={exp.imageUrl}
                            alt={exp.title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-white/[0.08] flex items-center justify-center shrink-0">
                          <Icon className={`w-4 h-4 ${meta.textClass}`} aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{exp.title}</div>
                        <div className="text-xs text-white/55 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{formatDateDisplay(exp.date, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getExpenseCategoryLabel(exp.category, lang)}</span>
                          {linkedCard && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#FAF8EC]/85">
                                <CreditCard className="w-3 h-3" aria-hidden="true" />
                                {linkedCard}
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
                      <span className="font-mono tabular-nums text-sm font-semibold text-white sensitive-value mr-0.5">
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
                          className="w-8 h-8 rounded-full text-white/55 hover:text-[#FAF8EC] hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(exp)}
                        aria-label={isEn ? 'Edit expense' : 'แก้ไขรายจ่าย'}
                        className="w-8 h-8 rounded-full text-white/55 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={isEn ? 'Delete expense' : 'ลบรายจ่าย'}
                        className="w-8 h-8 rounded-full text-white/55 hover:text-rose-300 hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={() => setPreviewSlip(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md glass-window rounded-[28px] overflow-hidden animate-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{previewSlip.title}</div>
                <div className="text-xs text-white/55 flex items-center gap-2">
                  <span>{formatDateDisplay(previewSlip.date, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#FAF8EC] sensitive-value">
                    {formatTHB(previewSlip.amount)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSlip(null)}
                aria-label={isEn ? 'Close preview' : 'ปิดรูปสลิป'}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-black/40 flex items-center justify-center max-h-[72vh] overflow-auto">
              <img
                src={previewSlip.url}
                alt={previewSlip.title}
                className="max-w-full max-h-[65vh] rounded-2xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
