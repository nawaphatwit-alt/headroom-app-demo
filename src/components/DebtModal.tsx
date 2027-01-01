import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { CreditCard, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import {
  AppLanguage,
  CreditCardItem,
  DebtCategory,
  DebtItem,
  InstallmentLoanLine,
  InterestType,
} from '../types/debt';
import {
  calculateLoan,
  formatCurrencyInputValue,
  formatTHB,
  formatThaiMonthShort,
  getCardTypeLabel,
  getCategoryLabel,
  getTodayDateKey,
  parseCurrencyInput,
  parseMonthKey,
  resolveCardTransactionBilling,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { compressImageFile } from '../utils/imageUpload';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface DebtModalProps {
  isOpen: boolean;
  lang: AppLanguage;
  activeMonth: string;
  creditCards: CreditCardItem[];
  loanLines?: InstallmentLoanLine[];
  hasCashAccounts?: boolean;
  spendableCash?: number;
  initialCategory?: DebtCategory;
  initialCardId?: string;
  editingItem?: DebtItem | null;
  onClose: () => void;
  onSave: (item: DebtItem) => void;
  onOpenCardManager?: () => void;
}

const CATEGORIES: DebtCategory[] = ['fixed', 'installment', 'oneoff'];

const INTEREST_OPTIONS: { value: InterestType; th: string; en: string }[] = [
  { value: 'zero', th: '0%', en: '0%' },
  { value: 'flat', th: 'คงที่ (Flat)', en: 'Flat Rate' },
  { value: 'effective', th: 'ลดต้นลดดอก', en: 'Reducing' },
];

function buildClampedDateForDay(monthKey: string, dueDay: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const maxDays = new Date(year, month, 0).getDate();
  const safeDay = Math.min(maxDays, Math.max(1, Math.round(dueDay)));
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export function DebtModal({
  isOpen,
  lang,
  activeMonth,
  creditCards,
  loanLines = [],
  hasCashAccounts = false,
  spendableCash = 0,
  initialCategory = 'fixed',
  initialCardId,
  editingItem,
  onClose,
  onSave,
  onOpenCardManager,
}: DebtModalProps) {
  const [category, setCategory] = useState<DebtCategory>(initialCategory);
  const [name, setName] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [principalRaw, setPrincipalRaw] = useState('');
  const [interestType, setInterestType] = useState<InterestType>('zero');
  const [interestRateRaw, setInterestRateRaw] = useState('0');
  const [installInputMode, setInstallInputMode] = useState<'principal' | 'monthly'>('principal');
  const [totalInstallmentsRaw, setTotalInstallmentsRaw] = useState('10');
  const [alreadyPaidRaw, setAlreadyPaidRaw] = useState('0');
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [cardId, setCardId] = useState<string>('');
  const [loanLineId, setLoanLineId] = useState<string>('');
  const [manualKeepStartMonth, setManualKeepStartMonth] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingItem) {
      setCategory(editingItem.category);
      setName(editingItem.name);
      setAmountRaw(formatCurrencyInputValue(editingItem.amount));
      setInterestType(editingItem.interestType ?? 'zero');
      setInterestRateRaw(String(editingItem.interestRate ?? 0));
      setTotalInstallmentsRaw(String(editingItem.totalInstallments ?? 10));
      setAlreadyPaidRaw(String(editingItem.initialPaidInstallments ?? 0));
      if (editingItem.principal && editingItem.principal > 0) {
        setPrincipalRaw(formatCurrencyInputValue(editingItem.principal));
        setInstallInputMode('principal');
      } else {
        setPrincipalRaw('');
        setInstallInputMode('monthly');
      }
      let resolvedEditDate: string | undefined;
      if (editingItem.startDate) {
        resolvedEditDate = editingItem.startDate;
      } else if (editingItem.dueDay) {
        resolvedEditDate = buildClampedDateForDay(editingItem.startMonth, editingItem.dueDay);
      }
      setSelectedDate(resolvedEditDate);
      setCardId(editingItem.cardId ?? '');
      setLoanLineId(editingItem.loanLineId ?? '');
      // Preserve existing startMonth if user previously kept it in the same month despite rollover
      const editCard = editingItem.cardId
        ? creditCards.find((c) => c.id === editingItem.cardId)
        : undefined;
      if (editCard && resolvedEditDate && /^\d{4}-\d{2}-\d{2}$/.test(resolvedEditDate)) {
        const info = resolveCardTransactionBilling(editCard, resolvedEditDate);
        setManualKeepStartMonth(
          info.rolledOver && editingItem.startMonth === resolvedEditDate.slice(0, 7)
        );
      } else {
        setManualKeepStartMonth(false);
      }
      setImageUrl(editingItem.imageUrl);
      setNote(editingItem.note ?? '');
    } else {
      setCategory(initialCategory);
      setName('');
      setAmountRaw('');
      setPrincipalRaw('');
      setInterestType('zero');
      setInterestRateRaw('0');
      setInstallInputMode('principal');
      setTotalInstallmentsRaw('10');
      setAlreadyPaidRaw('0');
      const matchedCard = initialCardId
        ? creditCards.find((c) => c.id === initialCardId)
        : undefined;
      setCardId(matchedCard ? matchedCard.id : '');
      setLoanLineId('');
      setSelectedDate(
        buildClampedDateForDay(activeMonth, Number(getTodayDateKey().slice(-2)) || 1)
      );
      setManualKeepStartMonth(false);
      setImageUrl(undefined);
      setNote('');
    }
  }, [isOpen, editingItem, initialCategory, initialCardId, activeMonth, creditCards]);

  if (!isOpen) return null;

  const totalInstallments = Math.max(1, Math.round(Number(totalInstallmentsRaw) || 1));
  const alreadyPaid = Math.min(
    Math.max(0, totalInstallments - 1),
    Math.max(0, Math.round(Number(alreadyPaidRaw) || 0))
  );
  const annualRate = Math.max(0, Number(interestRateRaw) || 0);
  const principalNum = parseCurrencyInput(principalRaw);
  const directAmountNum = parseCurrencyInput(amountRaw);

  const loanCalc =
    category === 'installment' && installInputMode === 'principal'
      ? calculateLoan(principalNum, annualRate, totalInstallments, interestType)
      : null;

  const effectiveMonthlyAmount = roundCurrency(
    category === 'installment' && installInputMode === 'principal'
      ? loanCalc?.monthlyPayment ?? 0
      : directAmountNum
  );

  const selectedCard = cardId ? creditCards.find((c) => c.id === cardId) : undefined;
  const hasValidDate = Boolean(selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate));
  const cardBilling =
    selectedCard && hasValidDate && selectedDate
      ? resolveCardTransactionBilling(selectedCard, selectedDate)
      : null;

  const isAutoRolledOver = Boolean(cardBilling?.rolledOver && !manualKeepStartMonth);
  const baseMonthFromDate =
    hasValidDate && selectedDate
      ? selectedDate.slice(0, 7)
      : editingItem?.startMonth ?? activeMonth;

  const startMonthDerived =
    isAutoRolledOver && cardBilling ? cardBilling.statementMonth : baseMonthFromDate;

  const dueDayDerived =
    isAutoRolledOver && selectedCard
      ? selectedCard.dueDay
      : hasValidDate && selectedDate
      ? Number(selectedDate.slice(8, 10))
      : undefined;

  const previewRemaining = roundCurrency(
    Math.max(0, totalInstallments - alreadyPaid) * effectiveMonthlyAmount
  );

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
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
    if (!name.trim()) {
      setError(lang === 'en' ? 'Please enter an item name.' : 'กรุณากรอกชื่อรายการ');
      return;
    }
    if (effectiveMonthlyAmount <= 0) {
      setError(
        lang === 'en'
          ? 'Please enter an amount greater than 0.'
          : 'กรุณากรอกยอดเงินที่มากกว่า 0'
      );
      return;
    }

    const id =
      editingItem?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `debt-${Date.now()}`);

    const saved: DebtItem = {
      id,
      name: name.trim(),
      category,
      amount: effectiveMonthlyAmount,
      startMonth: startMonthDerived,
      startDate: selectedDate,
      loanDate: category === 'installment' ? editingItem?.loanDate : undefined,
      dueDay: dueDayDerived,
      cardId: cardId || undefined,
      loanLineId: category === 'installment' ? loanLineId || undefined : undefined,
      imageUrl,
      paidMonths: editingItem?.paidMonths ?? [],
      paidCashRecords: editingItem?.paidCashRecords,
      note: note.trim() || undefined,
      ...(category === 'installment'
        ? {
            totalInstallments,
            initialPaidInstallments: alreadyPaid,
            interestType: installInputMode === 'principal' ? interestType : editingItem?.interestType ?? 'zero',
            interestRate:
              installInputMode === 'principal'
                ? interestType !== 'zero'
                  ? annualRate
                  : 0
                : editingItem?.interestRate ?? 0,
            principal:
              installInputMode === 'principal' && principalNum > 0
                ? principalNum
                : editingItem?.principal,
            customMonthlyPayment:
              installInputMode === 'monthly'
                ? true
                : editingItem?.customMonthlyPayment &&
                  Math.abs(effectiveMonthlyAmount - (editingItem.amount ?? 0)) < 0.01
                ? true
                : undefined,
            extraPrepayments: editingItem?.extraPrepayments,
            earlyPayoff: editingItem?.earlyPayoff,
          }
        : {}),
    };

    onSave(saved);
    onClose();
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 dark:bg-black/65 backdrop-blur-sm overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="debt-modal-title"
      >
      <div
        className="w-full max-w-lg glass-window rounded-[28px] overflow-hidden text-slate-900 dark:text-white my-auto max-h-[92vh] flex flex-col animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
          <h2 id="debt-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
            {editingItem
              ? lang === 'en'
                ? 'Edit Debt Item'
                : 'แก้ไขรายการหนี้'
              : lang === 'en'
              ? 'Add Debt Item'
              : 'เพิ่มรายการหนี้'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Category Segmented Picker */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-white/80 dark:bg-black/30 border border-slate-900/10 dark:border-white/10 rounded-full">
            {CATEGORIES.map((c) => {
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-2 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {getCategoryLabel(c, lang)}
                </button>
              );
            })}
          </div>

          <label className="block">
            <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
              {lang === 'en' ? 'Item Name' : 'ชื่อรายการ'}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                category === 'fixed'
                  ? lang === 'en'
                    ? 'e.g. AI Subscription, Internet'
                    : 'เช่น AI, YouTube Premium, ค่าเน็ต'
                  : category === 'installment'
                  ? lang === 'en'
                    ? 'e.g. MacBook, Car Loan'
                    : 'เช่น ผ่อนโทรศัพท์, ผ่อนรถ, สินเชื่อ'
                  : lang === 'en'
                  ? 'e.g. Car Insurance'
                  : 'เช่น ค่าประกันรถรอบนี้'
              }
              autoFocus
              className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
            />
          </label>

          {/* Installment Interest & Principal Calculator */}
          {category === 'installment' ? (
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-700 dark:text-white/70">
                  {lang === 'en' ? 'Calculation Mode' : 'วิธีกรอกยอดผ่อน'}
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 bg-white/80 dark:bg-black/30 border border-slate-900/10 dark:border-white/10 rounded-full text-[11px]">
                  <button
                    type="button"
                    onClick={() => setInstallInputMode('principal')}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      installInputMode === 'principal'
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] font-medium'
                        : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'Principal + Interest' : 'คิดจากยอดต้น + ดอกเบี้ย'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstallInputMode('monthly')}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      installInputMode === 'monthly'
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] font-medium'
                        : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'Direct Monthly' : 'กรอกค่างวดตรงๆ'}
                  </button>
                </div>
              </div>

              {installInputMode === 'principal' ? (
                <>
                  {/* Interest Type Selector */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {INTEREST_OPTIONS.map((opt) => {
                      const active = interestType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setInterestType(opt.value)}
                          className={`px-2.5 py-2 text-xs rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC] font-medium'
                              : 'bg-white/60 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12 hover:bg-slate-900/10 dark:hover:bg-white/[0.1]'
                          }`}
                        >
                          {lang === 'en' ? opt.en : opt.th}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                        {lang === 'en' ? 'Principal / Price (THB)' : 'ยอดเงินต้น / ราคาเต็ม'}
                      </span>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                          ฿
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={principalRaw}
                          onChange={(e) => {
                            setPrincipalRaw(sanitizeDecimalInput(e.target.value));
                            if (error) setError('');
                          }}
                          placeholder="30000.00"
                          className="w-full pl-8 pr-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                        {lang === 'en' ? 'Interest Rate (% / yr)' : 'ดอกเบี้ย (% ต่อปี)'}
                      </span>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          disabled={interestType === 'zero'}
                          value={interestType === 'zero' ? '0' : interestRateRaw}
                          onChange={(e) => setInterestRateRaw(e.target.value)}
                          placeholder="0"
                          className="w-full pl-3.5 pr-8 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 disabled:opacity-40"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-white/45 pointer-events-none">
                          %
                        </span>
                      </div>
                    </label>
                  </div>
                </>
              ) : (
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {lang === 'en' ? 'Monthly Installment (THB)' : 'ยอดผ่อนต่อเดือน (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={amountRaw}
                      onChange={(e) => {
                        setAmountRaw(sanitizeDecimalInput(e.target.value));
                        if (error) setError('');
                      }}
                      placeholder="0.00"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {lang === 'en' ? 'Total Months' : 'จำนวนงวดทั้งหมด'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={totalInstallmentsRaw}
                    onChange={(e) =>
                      setTotalInstallmentsRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {lang === 'en'
                      ? `Paid before ${formatThaiMonthShort(startMonthDerived, lang)}`
                      : `ผ่อนไปแล้วก่อน ${formatThaiMonthShort(startMonthDerived, lang)}`}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={alreadyPaidRaw}
                    onChange={(e) =>
                      setAlreadyPaidRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>
              </div>

              {effectiveMonthlyAmount > 0 && (
                <div className="text-xs text-slate-700 dark:text-white/75 tabular-nums bg-white/65 dark:bg-black/25 border border-slate-900/10 dark:border-white/10 rounded-2xl px-4 py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span>{lang === 'en' ? 'Monthly payment' : 'ค่างวดต่อเดือน'}</span>
                    <span className="font-mono font-semibold text-sky-700 dark:text-[#FAF8EC]">
                      {formatTHB(effectiveMonthlyAmount)} / {lang === 'en' ? 'mo' : 'เดือน'}
                    </span>
                  </div>
                  {loanCalc && loanCalc.totalInterest > 0 && (
                    <div className="flex items-center justify-between text-amber-200/90">
                      <span>{lang === 'en' ? 'Total interest' : 'ดอกเบี้ยรวมตลอดสัญญา'}</span>
                      <span className="font-mono">{formatTHB(loanCalc.totalInterest)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-500 dark:text-white/55">
                    <span>{lang === 'en' ? 'Remaining balance' : 'ยอดคงเหลือที่นำมาคิด'}</span>
                    <span className="font-mono">
                      {formatTHB(previewRemaining)} ({Math.max(0, totalInstallments - alreadyPaid)}{' '}
                      {lang === 'en' ? 'mo' : 'งวด'})
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <label className="block">
              <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                {lang === 'en' ? 'Amount (THB)' : 'ยอดเงิน (บาท)'}
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                  ฿
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(sanitizeDecimalInput(e.target.value));
                    if (error) setError('');
                  }}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </div>
            </label>
          )}

          {/* Calendar Date Picker */}
          <div>
            <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
              {lang === 'en' ? 'Transaction / Start Date (Calendar)' : 'วันที่ทำรายการ / เริ่มผ่อน (ปฏิทิน)'}
            </span>
            <ThaiDatePicker
              value={selectedDate}
              onChange={(nextDate) => {
                setSelectedDate(nextDate);
                setManualKeepStartMonth(false);
              }}
              lang={lang}
            />
          </div>

          {/* Credit Card / Credit Line Selector */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs text-slate-700 dark:text-white/70">
                {lang === 'en'
                  ? 'Credit Card / Cash Card (Optional)'
                  : 'ผูกกับบัตรเครดิต / บัตรกดเงินสด (ไม่บังคับ)'}
              </span>
              {onOpenCardManager && creditCards.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenCardManager}
                  className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
                >
                  {lang === 'en' ? '+ Manage Cards' : '+ จัดการบัตร'}
                </button>
              )}
            </div>

            {creditCards.length > 0 ? (
              <select
                value={cardId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setCardId(nextId);
                  if (nextId) setLoanLineId('');
                  setManualKeepStartMonth(false);
                  if (!selectedDate && nextId) {
                    setSelectedDate(
                      buildClampedDateForDay(activeMonth, Number(getTodayDateKey().slice(-2)) || 1)
                    );
                  }
                }}
                className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              >
                <option value="" className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                  {lang === 'en' ? 'None / Cash / Bank' : 'ไม่ระบุ (เงินสด / บัญชีธนาคาร)'}
                </option>
                {creditCards.map((card) => (
                  <option key={card.id} value={card.id} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                    {card.name}
                    {card.last4 ? ` ••${card.last4}` : ''} ·{' '}
                    {getCardTypeLabel(card.cardType, lang)} (
                    {lang === 'en' ? `Cut ${card.statementDay}` : `ตัดรอบ ${card.statementDay}`})
                  </option>
                ))}
              </select>
            ) : (
              onOpenCardManager && (
                <button
                  type="button"
                  onClick={onOpenCardManager}
                  className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-dashed border-slate-900/15 dark:border-white/20 hover:border-slate-900/30 dark:hover:border-white/40 bg-white/60 dark:bg-black/20 text-xs text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'No cards yet — add a credit card or cash card'
                        : 'ยังไม่มีบัตร — กดเพื่อเพิ่มบัตรเครดิต / บัตรกดเงินสด'}
                    </span>
                  </span>
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )
            )}

            {/* Statement-date rollover live preview for linked cards */}
            {selectedCard && cardBilling && (
              <div
                className={`mt-2.5 rounded-2xl px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border ${
                  cardBilling.rolledOver
                    ? manualKeepStartMonth
                      ? 'bg-slate-900/[0.04] dark:bg-white/[0.05] border-slate-900/12 dark:border-white/12 text-slate-700 dark:text-white/75'
                      : 'bg-amber-500/12 dark:bg-amber-400/12 border-amber-600/25 dark:border-amber-300/25 text-amber-950 dark:text-amber-100'
                    : 'bg-sky-500/[0.07] dark:bg-white/[0.04] border-sky-600/15 dark:border-white/10 text-slate-700 dark:text-white/70'
                }`}
              >
                <div className="min-w-0 leading-relaxed">
                  {cardBilling.rolledOver ? (
                    manualKeepStartMonth ? (
                      <span>
                        {lang === 'en'
                          ? `Manual override: starts in ${formatThaiMonthShort(startMonthDerived, lang)} (past statement day ${cardBilling.clampedStatementDay}).`
                          : `ตั้งค่าเริ่มเดือน ${formatThaiMonthShort(startMonthDerived, lang)} ด้วยตนเอง (เลยวันสรุปยอดวันที่ ${cardBilling.clampedStatementDay})`}
                      </span>
                    ) : (
                      <span>
                        <strong className="font-semibold">
                          {lang === 'en'
                            ? `Past statement day ${cardBilling.clampedStatementDay} → Rolls to ${formatThaiMonthShort(startMonthDerived, lang)}`
                            : `เลยวันสรุปยอดวันที่ ${cardBilling.clampedStatementDay} → ยกงวดแรกไปเดือน ${formatThaiMonthShort(startMonthDerived, lang)} อัตโนมัติ`}
                        </strong>
                        <span className="opacity-80 ml-1">
                          {lang === 'en'
                            ? `(Due day ${selectedCard.dueDay})`
                            : `(ครบกำหนดจ่ายวันที่ ${selectedCard.dueDay})`}
                        </span>
                      </span>
                    )
                  ) : cardBilling.rolloverEnabled ? (
                    <span>
                      {lang === 'en'
                        ? `Within ${formatThaiMonthShort(startMonthDerived, lang)} cycle (closes day ${cardBilling.clampedStatementDay}; dates after ${cardBilling.clampedStatementDay} roll to next month).`
                        : `อยู่ในรอบบิลเดือน ${formatThaiMonthShort(startMonthDerived, lang)} (สรุปยอดวันที่ ${cardBilling.clampedStatementDay} · หากเลยวันที่ ${cardBilling.clampedStatementDay} จะยกไปเดือนหน้าอัตโนมัติ)`}
                    </span>
                  ) : (
                    <span>
                      {lang === 'en'
                        ? `Auto-rollover is off for this card — starts in ${formatThaiMonthShort(startMonthDerived, lang)} by calendar month.`
                        : `บัตรนี้ปิดการยกยอดอัตโนมัติ — เริ่มนับเดือน ${formatThaiMonthShort(startMonthDerived, lang)} ตามเดือนปฏิทิน`}
                    </span>
                  )}
                </div>

                {cardBilling.rolledOver && (
                  <button
                    type="button"
                    onClick={() => setManualKeepStartMonth((prev) => !prev)}
                    className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/20 text-slate-800 dark:text-white hover:bg-white dark:hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    {manualKeepStartMonth
                      ? lang === 'en'
                        ? 'Auto-roll to next month'
                        : 'ยกไปเดือนหน้าตามตัดรอบ'
                      : lang === 'en'
                      ? 'Keep this month'
                      : 'บังคับเริ่มเดือนนี้'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Optional Installment Loan Line Selector */}
          {category === 'installment' && loanLines.length > 0 && (
            <div>
              <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                {lang === 'en'
                  ? 'Installment Loan Line (Optional)'
                  : 'ผูกกับวงเงินสินเชื่อผ่อน (ไม่บังคับ)'}
              </span>
              <select
                value={loanLineId}
                onChange={(e) => {
                  const nextLoanId = e.target.value;
                  setLoanLineId(nextLoanId);
                  if (nextLoanId) setCardId('');
                }}
                className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              >
                <option value="" className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                  {lang === 'en' ? 'None (standalone installment)' : 'ไม่ผูกวงเงินสินเชื่อ'}
                </option>
                {loanLines.map((line) => (
                  <option
                    key={line.id}
                    value={line.id}
                    className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white"
                  >
                    {line.name}
                    {line.last4 ? ` ••${line.last4}` : ''} ·{' '}
                    {lang === 'en' ? `Due day ${line.dueDay}` : `จ่ายทุกวันที่ ${line.dueDay}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Image / Slip Upload */}
          <div>
            <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
              {lang === 'en' ? 'Photo or Payment Slip (Optional)' : 'อัปรูปสินค้า / สลิป (ไม่บังคับ)'}
            </span>
            {imageUrl ? (
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12">
                <img
                  src={imageUrl}
                  alt={name || 'Debt attachment'}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-900/10 dark:border-white/10"
                />
                <div className="flex-1 min-w-0 text-xs text-slate-700 dark:text-white/70">
                  {lang === 'en' ? 'Image attached' : 'แนบรูปเรียบร้อยแล้ว'}
                </div>
                <button
                  type="button"
                  onClick={() => setImageUrl(undefined)}
                  className="p-2 text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Remove image"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-dashed border-slate-900/15 dark:border-white/20 hover:border-slate-900/30 dark:hover:border-white/40 bg-white/60 dark:bg-black/20 text-xs text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer">
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'en' ? 'Upload image' : 'เลือกอัปโหลดรูปภาพ'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageChange(e)}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <label className="block">
            <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
              {lang === 'en' ? 'Note (Optional)' : 'หมายเหตุสั้นๆ (ไม่บังคับ)'}
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'en' ? 'Short note' : 'เช่น เลขที่สัญญา หรือเงื่อนไขพิเศษ'}
              className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
            />
          </label>

          {/* Live Net-After-All-Obligations Impact Preview */}
          {!editingItem && hasCashAccounts && effectiveMonthlyAmount > 0 && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 text-xs font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
              {startMonthDerived === activeMonth ? (
                <>
                  <span className="font-sans text-slate-600 dark:text-white/65">
                    {lang === 'en'
                      ? 'Net after all debts (bank cash untouched until paid)'
                      : 'เหลือสุทธิหลังหักทุกอย่าง (เงินสดในบัญชีลดเมื่อกดจ่าย)'}
                  </span>
                  <span
                    className={
                      roundCurrency(spendableCash - effectiveMonthlyAmount) < 0
                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                        : 'text-sky-700 dark:text-[#FAF8EC] font-semibold'
                    }
                  >
                    {spendableCash < 0 ? '-' : ''}
                    {formatTHB(Math.abs(spendableCash))} →{' '}
                    {roundCurrency(spendableCash - effectiveMonthlyAmount) < 0 ? '-' : ''}
                    {formatTHB(Math.abs(roundCurrency(spendableCash - effectiveMonthlyAmount)))}
                    {roundCurrency(spendableCash - effectiveMonthlyAmount) < 0
                      ? lang === 'en'
                        ? ' · Shortfall'
                        : ' · ยังขาดอีก'
                      : ''}
                  </span>
                </>
              ) : (
                <span className="font-sans text-slate-600 dark:text-white/65">
                  {lang === 'en'
                    ? `Starts billing in ${formatThaiMonthShort(startMonthDerived, lang)} · Bank cash stays unchanged until you pay`
                    : `เริ่มเรียกเก็บเดือน ${formatThaiMonthShort(startMonthDerived, lang)} · เงินสดในบัญชีจะลดลงเมื่อกดจ่ายจริง`}
                </span>
              )}
            </div>
          )}

          {error && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer active:scale-[0.98]"
            >
              {editingItem
                ? lang === 'en'
                  ? 'Save Changes'
                  : 'บันทึกการแก้ไข'
                : lang === 'en'
                ? 'Add Item'
                : 'เพิ่มรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}
