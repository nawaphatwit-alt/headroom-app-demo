import { ChangeEvent, FormEvent, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ImagePlus,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { AppLanguage, GoalItem } from '../types/debt';
import {
  addMonths,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  monthDiff,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { compressImageFile } from '../utils/imageUpload';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface GoalsTabProps {
  goals: GoalItem[];
  lang: AppLanguage;
  activeMonth: string;
  monthlyHeadroom: number;
  onSaveGoal: (goal: GoalItem) => void;
  onDeleteGoal: (goalId: string) => void;
}

export function GoalsTab({
  goals,
  lang,
  activeMonth,
  monthlyHeadroom,
  onSaveGoal,
  onDeleteGoal,
}: GoalsTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);
  const [name, setName] = useState('');
  const [targetRaw, setTargetRaw] = useState('');
  const [savedRaw, setSavedRaw] = useState('0');
  const [targetDate, setTargetDate] = useState<string | undefined>(undefined);
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const openAdd = () => {
    setEditingGoal(null);
    setName('');
    setTargetRaw('');
    setSavedRaw('0');
    setTargetDate(undefined);
    setImageUrl(undefined);
    setNote('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (g: GoalItem) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetRaw(formatCurrencyInputValue(g.targetAmount));
    setSavedRaw(g.savedAmount > 0 ? formatCurrencyInputValue(g.savedAmount) : '');
    setTargetDate(g.targetDate);
    setImageUrl(g.imageUrl);
    setNote(g.note ?? '');
    setError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetAmount = parseCurrencyInput(targetRaw);
    const savedAmount = parseCurrencyInput(savedRaw);
    if (!name.trim()) {
      setError(lang === 'en' ? 'Please enter a goal name.' : 'กรุณากรอกชื่อสิ่งที่อยากได้');
      return;
    }
    if (targetAmount <= 0) {
      setError(lang === 'en' ? 'Target amount must be greater than 0.' : 'กรุณากรอกราคาเป้าหมาย');
      return;
    }

    const id =
      editingGoal?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `goal-${Date.now()}`);

    onSaveGoal({
      id,
      name: name.trim(),
      targetAmount,
      savedAmount: roundCurrency(Math.min(targetAmount * 2, savedAmount)),
      targetDate,
      imageUrl,
      note: note.trim() || undefined,
    });
    setModalOpen(false);
  };

  const handleQuickAddSaving = (goal: GoalItem, delta: number) => {
    onSaveGoal({
      ...goal,
      savedAmount: roundCurrency(Math.min(goal.targetAmount, goal.savedAmount + delta)),
    });
  };

  const positiveHeadroom = Math.max(0, monthlyHeadroom);

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Header Banner */}
      <section className="glass-panel rounded-[26px] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            {lang === 'en' ? 'Wishlist & Savings Goals' : 'เป้าหมายสิ่งที่อยากได้'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 mt-0.5">
            {lang === 'en'
              ? `Calculated from your current Headroom (${formatTHB(positiveHeadroom)}/mo) to guide how much to save each month.`
              : `วางแผนเก็บเงินซื้อสดจากพื้นที่เหลือจริงตอนนี้ (${formatTHB(positiveHeadroom)}/เดือน) พร้อมแนวทางเก็บแต่ละเดือน`}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {lang === 'en' ? 'New Goal' : 'เพิ่มเป้าหมาย'}
        </button>
      </section>

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <section className="glass-panel rounded-[28px] p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-sky-500/12 dark:bg-[#FAF8EC]/15 text-sky-700 dark:text-[#FAF8EC] mx-auto flex items-center justify-center">
            <Target className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-base font-medium text-slate-900 dark:text-white">
            {lang === 'en' ? 'No savings goals yet' : 'ยังไม่มีเป้าหมายสิ่งที่อยากได้'}
          </p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 max-w-md mx-auto leading-relaxed">
            {lang === 'en'
              ? 'Add an item you want to buy, attach its photo, and get an instant monthly savings plan based on your real Headroom.'
              : 'เพิ่มของที่อยากได้พร้อมอัปรูปประกอบ ระบบจะช่วยคำนวณทันทีว่าควรเก็บเงินเดือนละเท่าไหร่และกี่เดือนจึงจะได้'}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {lang === 'en' ? 'Create First Goal' : 'สร้างเป้าหมายแรก'}
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {goals.map((goal, index) => {
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
                : 0;
            const isComplete = remaining <= 0;

            // Target date calculation
            let monthsToTargetDate: number | null = null;
            let requiredPerMonthForDate: number | null = null;
            if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate) && !isComplete) {
              const targetMk = goal.targetDate.slice(0, 7);
              const diff = Math.max(1, monthDiff(activeMonth, targetMk));
              monthsToTargetDate = diff;
              requiredPerMonthForDate = roundCurrency(remaining / diff);
            }

            // 3 Savings Pace Recommendations from live Headroom
            const plans =
              positiveHeadroom > 0 && !isComplete
                ? [
                    {
                      label: lang === 'en' ? 'Relaxed (25%)' : 'สบายๆ (25%)',
                      monthly: Math.max(500, Math.round(positiveHeadroom * 0.25)),
                    },
                    {
                      label: lang === 'en' ? 'Balanced (50%)' : 'พอดีๆ (50%)',
                      monthly: Math.max(500, Math.round(positiveHeadroom * 0.5)),
                    },
                    {
                      label: lang === 'en' ? 'Fast (75%)' : 'เร่งเก็บ (75%)',
                      monthly: Math.max(500, Math.round(positiveHeadroom * 0.75)),
                    },
                  ].map((p) => {
                    const months = Math.max(1, Math.ceil(remaining / p.monthly));
                    return {
                      ...p,
                      months,
                      readyMonth: addMonths(activeMonth, months),
                    };
                  })
                : [];

            const isIvory = index === 0;

            return (
              <article
                key={goal.id}
                className={`rounded-[28px] overflow-hidden flex flex-col justify-between card-lift ${
                  isIvory ? 'ivory-card' : 'glass-panel text-slate-900 dark:text-white'
                }`}
              >
                <div className="p-6 space-y-5">
                  {/* Top: Image + Title + Actions */}
                  <div className="flex items-start gap-4">
                    {goal.imageUrl ? (
                      <img
                        src={goal.imageUrl}
                        alt={goal.name}
                        className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-black/10"
                      />
                    ) : (
                      <div
                        className={`w-20 h-20 rounded-2xl flex items-center justify-center shrink-0 ${
                          isIvory
                            ? 'bg-[#181816]/10 text-[#181816]'
                            : 'bg-slate-900/[0.07] dark:bg-white/10 text-sky-700 dark:text-[#FAF8EC]'
                        }`}
                      >
                        <Target className="w-7 h-7" aria-hidden="true" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h2
                          className={`text-lg font-semibold truncate ${
                            isIvory ? 'text-[#181816]' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {goal.name}
                        </h2>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEdit(goal)}
                            aria-label={`Edit ${goal.name}`}
                            className={`p-2 rounded-full transition-colors cursor-pointer ${
                              isIvory
                                ? 'text-[#57564F] hover:text-[#181816] hover:bg-[#181816]/10'
                                : 'text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGoal(goal.id)}
                            aria-label={`Delete ${goal.name}`}
                            className={`p-2 rounded-full transition-colors cursor-pointer ${
                              isIvory
                                ? 'text-[#57564F] hover:text-rose-700 hover:bg-rose-500/10'
                                : 'text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/15'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                        <span
                          className={`font-mono tabular-nums text-2xl font-semibold ${
                            isIvory ? 'text-[#181816]' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {formatNumber(goal.targetAmount)}
                          <sup className="text-xs font-normal opacity-70 ml-0.5">฿</sup>
                        </span>
                        {goal.targetDate && (
                          <span
                            className={`inline-flex items-center gap-1 text-xs ${
                              isIvory ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                            }`}
                          >
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            {formatDateDisplay(goal.targetDate, lang)}
                          </span>
                        )}
                      </div>

                      {goal.note && (
                        <p
                          className={`mt-1 text-xs truncate ${
                            isIvory ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                          }`}
                        >
                          {goal.note}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className={isIvory ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/65'}>
                        {lang === 'en' ? 'Saved' : 'เก็บแล้ว'}{' '}
                        <strong className="font-mono tabular-nums">
                          {formatTHB(goal.savedAmount)}
                        </strong>
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        {Math.round(pct)}%
                      </span>
                    </div>
                    <div
                      className={`h-2 w-full rounded-full overflow-hidden ${
                        isIvory ? 'bg-[#181816]/12' : 'bg-slate-900/[0.08] dark:bg-white/12'
                      }`}
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          isComplete
                            ? 'bg-emerald-500'
                            : isIvory
                            ? 'bg-[#181816]'
                            : 'bg-sky-600 dark:bg-[#FAF8EC]'
                        }`}
                      />
                    </div>
                    <div
                      className={`mt-1.5 flex items-center justify-between text-[11px] ${
                        isIvory ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      <span>
                        {isComplete ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {lang === 'en' ? 'Goal reached!' : 'เก็บครบเป้าหมายแล้ว!'}
                          </span>
                        ) : (
                          <>
                            {lang === 'en' ? 'Remaining' : 'ขาดอีก'}{' '}
                            <span className="font-mono tabular-nums">
                              {formatTHB(remaining)}
                            </span>
                          </>
                        )}
                      </span>

                      {!isComplete && (
                        <div className="flex items-center gap-1">
                          {[1000, 3000].map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => handleQuickAddSaving(goal, step)}
                              className={`px-2 py-0.5 rounded-full font-mono text-[10px] border transition-colors cursor-pointer ${
                                isIvory
                                  ? 'border-[#181816]/20 hover:bg-[#181816] hover:text-[#FAF8EC]'
                                  : 'border-slate-900/15 dark:border-white/20 text-slate-800 dark:text-white/85 hover:bg-slate-900 hover:text-white dark:hover:bg-[#FAF8EC] dark:hover:text-[#181816]'
                              }`}
                            >
                              +{step.toLocaleString()}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Savings Plan Guidance */}
                  {!isComplete && (
                    <div
                      className={`rounded-2xl p-4 space-y-3 ${
                        isIvory
                          ? 'bg-[#181816]/[0.06]'
                          : 'bg-white/65 dark:bg-black/25 border border-slate-900/[0.08] dark:border-white/[0.08]'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          isIvory ? 'text-[#181816]' : 'text-sky-700 dark:text-[#FAF8EC]'
                        }`}
                      >
                        {lang === 'en' ? 'Recommended Savings Plan' : 'แนวทางเก็บเงินให้ถึงเป้าหมาย'}
                      </div>

                      {requiredPerMonthForDate !== null && monthsToTargetDate !== null && (
                        <div
                          className={`text-xs pb-2.5 border-b ${
                            isIvory ? 'border-[#181816]/12' : 'border-slate-900/10 dark:border-white/10'
                          }`}
                        >
                          <span>
                            {lang === 'en'
                              ? `To hit target date (${monthsToTargetDate} mo): save `
                              : `ถ้าจะให้ทันกำหนด (${monthsToTargetDate} เดือน) ต้องเก็บ `}
                          </span>
                          <strong className="font-mono tabular-nums">
                            {formatTHB(requiredPerMonthForDate)}/{lang === 'en' ? 'mo' : 'ด.'}
                          </strong>
                          {positiveHeadroom > 0 && (
                            <span
                              className={`ml-1.5 font-medium ${
                                requiredPerMonthForDate <= positiveHeadroom
                                  ? isIvory
                                    ? 'text-emerald-700'
                                    : 'text-emerald-700 dark:text-emerald-300'
                                  : isIvory
                                  ? 'text-rose-700'
                                  : 'text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              (
                              {requiredPerMonthForDate <= positiveHeadroom
                                ? lang === 'en'
                                  ? 'Fits Headroom'
                                  : 'ไหวตาม Headroom'
                                : lang === 'en'
                                ? 'Exceeds Headroom'
                                : 'เกิน Headroom ปัจจุบัน'}
                              )
                            </span>
                          )}
                        </div>
                      )}

                      {plans.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {plans.map((p) => (
                            <div
                              key={p.label}
                              className={`rounded-xl p-2.5 text-center ${
                                isIvory ? 'bg-white/75' : 'bg-slate-900/[0.05] dark:bg-white/[0.06]'
                              }`}
                            >
                              <div
                                className={`text-[10px] ${
                                  isIvory ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                                }`}
                              >
                                {p.label}
                              </div>
                              <div className="mt-0.5 font-mono tabular-nums text-xs font-semibold">
                                {formatTHB(p.monthly)}/ด.
                              </div>
                              <div
                                className={`mt-0.5 text-[10px] ${
                                  isIvory ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                                }`}
                              >
                                {p.months} {lang === 'en' ? 'mo' : 'เดือน'} ({formatThaiMonthShort(p.readyMonth, lang)})
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p
                          className={`text-xs ${
                            isIvory ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                          }`}
                        >
                          {lang === 'en'
                            ? 'Add monthly income in Overview to see tailored monthly savings plans.'
                            : 'กรอกรายได้และงบกินอยู่ให้มี Headroom คงเหลือ เพื่อดูตารางแนะนำจำนวนเดือนที่เก็บครบ'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Goal Modal */}
      {modalOpen && (
        <ModalPortal onClose={() => setModalOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={() => setModalOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full sm:max-w-md glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {editingGoal
                    ? lang === 'en'
                      ? 'Edit Goal'
                      : 'แก้ไขเป้าหมาย'
                    : lang === 'en'
                    ? 'Add Wishlist Goal'
                    : 'เพิ่มเป้าหมายสิ่งที่อยากได้'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {lang === 'en' ? 'What do you want?' : 'สิ่งที่อยากได้'}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={lang === 'en' ? 'e.g. Sony Camera, Japan Trip' : 'เช่น กล้อง Sony, ทริปญี่ปุ่น, MacBook'}
                  autoFocus
                  className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {lang === 'en' ? 'Target Price (THB)' : 'ราคาเป้าหมาย (บาท)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={targetRaw}
                    onChange={(e) => {
                      setTargetRaw(sanitizeDecimalInput(e.target.value));
                      if (error) setError('');
                    }}
                    placeholder="35000.00"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {lang === 'en' ? 'Saved So Far (THB)' : 'เก็บไว้แล้ว (บาท)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={savedRaw}
                    onChange={(e) => setSavedRaw(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>
              </div>

              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {lang === 'en' ? 'Target Date (Optional)' : 'วันที่อยากได้ (เลือกจากปฏิทิน)'}
                </span>
                <ThaiDatePicker value={targetDate} onChange={setTargetDate} lang={lang} />
              </div>

              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {lang === 'en' ? 'Product Photo (Optional)' : 'อัปรูปสิ่งที่อยากได้ (ไม่บังคับ)'}
                </span>
                {imageUrl ? (
                  <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12">
                    <img
                      src={imageUrl}
                      alt={name || 'Goal preview'}
                      className="w-14 h-14 rounded-xl object-cover shrink-0"
                    />
                    <span className="flex-1 text-xs text-slate-700 dark:text-white/70">
                      {lang === 'en' ? 'Photo uploaded' : 'อัปรูปเรียบร้อยแล้ว'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setImageUrl(undefined)}
                      className="p-2 text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-dashed border-slate-900/15 dark:border-white/20 hover:border-slate-900/30 dark:hover:border-white/40 bg-white/60 dark:bg-black/20 text-xs text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer">
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Upload product photo' : 'เลือกอัปโหลดรูปภาพ'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {lang === 'en' ? 'Note (Optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={lang === 'en' ? 'Model, shop, or plan' : 'เช่น รุ่นที่อยากได้ หรือรอโปรลดราคา'}
                  className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              {error && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
                >
                  {lang === 'en' ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
                >
                  {editingGoal
                    ? lang === 'en'
                      ? 'Save'
                      : 'บันทึก'
                    : lang === 'en'
                    ? 'Add Goal'
                    : 'เพิ่มเป้าหมาย'}
                </button>
              </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
