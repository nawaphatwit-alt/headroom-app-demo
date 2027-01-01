import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Banknote, Landmark, Layers, X } from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CardTone,
  DebtItem,
  InstallmentLoanLine,
  InstallmentLoanType,
  InterestType,
} from '../../types/debt';
import {
  addMonths,
  calculateLoan,
  formatCurrencyInputValue,
  formatTHB,
  formatThaiMonthShort,
  getTodayDateKey,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../../utils/debtMath';
import { ModalPortal } from '../ModalPortal';

export type LoanFormModalState =
  | { kind: 'create'; initialMode?: 'single' | 'revolving' }
  | { kind: 'edit-line'; line: InstallmentLoanLine; linkedDrawdown?: DebtItem }
  | {
      kind: 'drawdown';
      line: InstallmentLoanLine;
      editingItem?: DebtItem;
      prefillPrincipal?: number;
      convertInitialUsed?: boolean;
    };

interface LoanFormModalProps {
  modalState: LoanFormModalState | null;
  lang: AppLanguage;
  activeMonth: string;
  cashAccounts: AssetItem[];
  defaultCashAssetId?: string;
  hasCashAccounts: boolean;
  spendableCash: number;
  onClose: () => void;
  onSaveLoanLine: (
    line: InstallmentLoanLine,
    initialDrawdown?: DebtItem,
    depositToAssetId?: string
  ) => void;
  onSaveDrawdown: (item: DebtItem, depositToAssetId?: string) => void;
}

const SINGLE_LOAN_TYPES: { value: InstallmentLoanType; th: string; en: string }[] = [
  { value: 'personal', th: 'สินเชื่อเงินสด', en: 'Personal Loan' },
  { value: 'asset', th: 'ผ่อนรถ / บ้าน', en: 'Auto / Home' },
  { value: 'goods', th: 'ผ่อนสินค้า / อื่นๆ', en: 'Goods / Other' },
];

const INTEREST_OPTIONS: { value: InterestType; th: string; en: string }[] = [
  { value: 'effective', th: 'ลดต้นลดดอก', en: 'Reducing' },
  { value: 'flat', th: 'ดอกเบี้ยคงที่', en: 'Flat Rate' },
  { value: 'zero', th: '0%', en: '0%' },
];

const TONE_OPTIONS: { value: CardTone; th: string; en: string; swatch: string }[] = [
  { value: 'charcoal', th: 'ดำถ่าน', en: 'Charcoal', swatch: 'bg-[#1D1C1A]' },
  { value: 'slate', th: 'สเลต', en: 'Slate', swatch: 'bg-[#263244]' },
  { value: 'forest', th: 'เขียวเข้ม', en: 'Forest', swatch: 'bg-[#1B332A]' },
  { value: 'ivory', th: 'ครีม', en: 'Ivory', swatch: 'bg-[#FAF8EC] border border-slate-300' },
];

function buildDateInMonth(monthKey: string, day: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || 1;
  const maxDays = new Date(y, m, 0).getDate();
  const safeDay = Math.min(maxDays, Math.max(1, Math.round(day) || 1));
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export function LoanFormModal({
  modalState,
  lang,
  activeMonth,
  cashAccounts,
  defaultCashAssetId,
  hasCashAccounts,
  spendableCash,
  onClose,
  onSaveLoanLine,
  onSaveDrawdown,
}: LoanFormModalProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();

  const [loanMode, setLoanMode] = useState<'single' | 'revolving'>('single');
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [singleType, setSingleType] = useState<InstallmentLoanType>('personal');
  const [tone, setTone] = useState<CardTone>('charcoal');
  const [creditLimitRaw, setCreditLimitRaw] = useState('');
  const [initialUsedRaw, setInitialUsedRaw] = useState('');
  const [dueDayRaw, setDueDayRaw] = useState('25');

  // Installment calculation fields
  const [includeFirstDrawdown, setIncludeFirstDrawdown] = useState(true);
  const [drawdownName, setDrawdownName] = useState('');
  const [principalRaw, setPrincipalRaw] = useState('');
  const [interestType, setInterestType] = useState<InterestType>('effective');
  const [interestRateRaw, setInterestRateRaw] = useState('15');
  const [termRaw, setTermRaw] = useState('12');
  const [alreadyPaidRaw, setAlreadyPaidRaw] = useState('0');
  const [startMonth, setStartMonth] = useState(activeMonth);
  const [useCustomMonthly, setUseCustomMonthly] = useState(false);
  const [customMonthlyRaw, setCustomMonthlyRaw] = useState('');

  // Optional proceeds deposit into regular cash account (default OFF)
  const [depositEnabled, setDepositEnabled] = useState(false);
  const [depositAssetId, setDepositAssetId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const preferredCashId = useMemo(() => {
    if (defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)) {
      return defaultCashAssetId;
    }
    return cashAccounts[0]?.id ?? '';
  }, [cashAccounts, defaultCashAssetId]);

  const monthChoices = useMemo(() => {
    const list: string[] = [];
    for (let offset = -2; offset <= 4; offset++) {
      list.push(addMonths(activeMonth, offset));
    }
    return list;
  }, [activeMonth]);

  useEffect(() => {
    if (!modalState) return;
    setError('');
    setDepositEnabled(false);
    setDepositAssetId(preferredCashId);

    if (modalState.kind === 'create') {
      const mode = modalState.initialMode ?? 'single';
      setLoanMode(mode);
      setName('');
      setLender('');
      setSingleType('personal');
      setTone('charcoal');
      setCreditLimitRaw('');
      setInitialUsedRaw('');
      setDueDayRaw('25');
      setIncludeFirstDrawdown(mode === 'single');
      setDrawdownName('');
      setPrincipalRaw('');
      setInterestType('effective');
      setInterestRateRaw(mode === 'revolving' ? '25' : '15');
      setTermRaw('12');
      setAlreadyPaidRaw('0');
      setStartMonth(activeMonth);
      setUseCustomMonthly(false);
      setCustomMonthlyRaw('');
      setNote('');
      return;
    }

    if (modalState.kind === 'edit-line') {
      const { line, linkedDrawdown } = modalState;
      const isRev = line.loanType === 'revolving';
      setLoanMode(isRev ? 'revolving' : 'single');
      setName(line.name);
      setLender(line.lender ?? '');
      setSingleType(isRev ? 'personal' : line.loanType ?? 'personal');
      setTone(line.tone ?? 'charcoal');
      setCreditLimitRaw(line.creditLimit > 0 ? formatCurrencyInputValue(line.creditLimit) : '');
      setInitialUsedRaw(
        line.initialUsedBalance && line.initialUsedBalance > 0
          ? formatCurrencyInputValue(line.initialUsedBalance)
          : ''
      );
      setDueDayRaw(String(line.dueDay || 25));
      setInterestType(linkedDrawdown?.interestType ?? line.defaultInterestType ?? 'effective');
      setInterestRateRaw(
        String(linkedDrawdown?.interestRate ?? line.defaultInterestRate ?? 0)
      );
      setNote(line.note ?? '');
      if (linkedDrawdown && !isRev) {
        setIncludeFirstDrawdown(true);
        setPrincipalRaw(
          linkedDrawdown.principal && linkedDrawdown.principal > 0
            ? formatCurrencyInputValue(linkedDrawdown.principal)
            : ''
        );
        setTermRaw(String(linkedDrawdown.totalInstallments ?? 12));
        setAlreadyPaidRaw(String(linkedDrawdown.initialPaidInstallments ?? 0));
        setStartMonth(linkedDrawdown.startMonth || activeMonth);
        setUseCustomMonthly(Boolean(linkedDrawdown.customMonthlyPayment));
        setCustomMonthlyRaw(
          linkedDrawdown.customMonthlyPayment
            ? formatCurrencyInputValue(linkedDrawdown.amount)
            : ''
        );
      } else {
        setIncludeFirstDrawdown(false);
        setPrincipalRaw('');
        setTermRaw('12');
        setAlreadyPaidRaw('0');
        setStartMonth(activeMonth);
        setUseCustomMonthly(false);
        setCustomMonthlyRaw('');
      }
      return;
    }

    // kind === 'drawdown'
    const { line, editingItem, prefillPrincipal } = modalState;
    setLoanMode('revolving');
    setName(line.name);
    setDueDayRaw(String(editingItem?.dueDay ?? line.dueDay ?? 25));
    setIncludeFirstDrawdown(true);
    if (editingItem) {
      setDrawdownName(editingItem.name);
      setPrincipalRaw(
        editingItem.principal && editingItem.principal > 0
          ? formatCurrencyInputValue(editingItem.principal)
          : ''
      );
      setInterestType(editingItem.interestType ?? line.defaultInterestType ?? 'effective');
      setInterestRateRaw(String(editingItem.interestRate ?? line.defaultInterestRate ?? 0));
      setTermRaw(String(editingItem.totalInstallments ?? 12));
      setAlreadyPaidRaw(String(editingItem.initialPaidInstallments ?? 0));
      setStartMonth(editingItem.startMonth || activeMonth);
      setUseCustomMonthly(Boolean(editingItem.customMonthlyPayment));
      setCustomMonthlyRaw(
        editingItem.customMonthlyPayment ? formatCurrencyInputValue(editingItem.amount) : ''
      );
      setNote(editingItem.note ?? '');
    } else {
      setDrawdownName(
        modalState.convertInitialUsed
          ? isEn
            ? `${line.name} · Existing Balance`
            : `${line.name} · ยอดค้างเดิม`
          : ''
      );
      setPrincipalRaw(
        prefillPrincipal && prefillPrincipal > 0 ? formatCurrencyInputValue(prefillPrincipal) : ''
      );
      setInterestType(line.defaultInterestType ?? 'effective');
      setInterestRateRaw(String(line.defaultInterestRate ?? 0));
      setTermRaw('12');
      setAlreadyPaidRaw('0');
      setStartMonth(activeMonth);
      setUseCustomMonthly(false);
      setCustomMonthlyRaw('');
      setNote('');
    }
  }, [modalState, activeMonth, preferredCashId, isEn]);

  if (!modalState) return null;

  const isDrawdownOnly = modalState.kind === 'drawdown';
  const isEditing =
    modalState.kind === 'edit-line' ||
    (modalState.kind === 'drawdown' && Boolean(modalState.editingItem));

  const showInstallmentFields =
    isDrawdownOnly ||
    (modalState.kind === 'create' && (loanMode === 'single' || includeFirstDrawdown)) ||
    (modalState.kind === 'edit-line' && loanMode === 'single' && Boolean(modalState.linkedDrawdown));

  const principalNum = parseCurrencyInput(principalRaw);
  const annualRate = interestType === 'zero' ? 0 : Math.max(0, Number(interestRateRaw) || 0);
  const totalMonths = Math.max(1, Math.min(480, Math.round(Number(termRaw) || 1)));
  const alreadyPaid = Math.min(
    Math.max(0, totalMonths - 1),
    Math.max(0, Math.round(Number(alreadyPaidRaw) || 0))
  );
  const dueDay = Math.min(31, Math.max(1, Math.round(Number(dueDayRaw) || 25)));

  const autoCalc = calculateLoan(principalNum, annualRate, totalMonths, interestType);
  const customMonthlyNum = parseCurrencyInput(customMonthlyRaw);
  const effectiveMonthly = roundCurrency(
    useCustomMonthly && customMonthlyNum > 0 ? customMonthlyNum : autoCalc.monthlyPayment
  );
  const remainingMonths = Math.max(1, totalMonths - alreadyPaid);
  const payoffMonth = addMonths(startMonth, remainingMonths - 1);

  const canOfferDeposit =
    !isEditing &&
    !(isDrawdownOnly && modalState.convertInitialUsed) &&
    showInstallmentFields &&
    cashAccounts.length > 0 &&
    principalNum > 0;

  const netCashDeltaThisMonth = (() => {
    if (isEditing || !hasCashAccounts || !showInstallmentFields || effectiveMonthly <= 0) return null;
    const depositAdd = canOfferDeposit && depositEnabled && depositAssetId ? principalNum : 0;
    const billReserve = startMonth === activeMonth ? effectiveMonthly : 0;
    return roundCurrency(depositAdd - billReserve);
  })();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (isDrawdownOnly) {
      const targetName = drawdownName.trim() || modalState.line.name;
      if (principalNum <= 0 && effectiveMonthly <= 0) {
        setError(isEn ? 'Enter loan amount or monthly payment.' : 'กรุณากรอกยอดเบิกหรือค่างวดต่อเดือน');
        return;
      }
      const existing = modalState.editingItem;
      const itemId =
        existing?.id ??
        (typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `debt-loan-${Date.now()}`);

      const savedDrawdown: DebtItem = {
        id: itemId,
        name: targetName,
        category: 'installment',
        amount: effectiveMonthly,
        startMonth,
        startDate: buildDateInMonth(startMonth, dueDay),
        loanDate: existing?.loanDate ?? todayKey,
        dueDay,
        totalInstallments: totalMonths,
        initialPaidInstallments: alreadyPaid,
        interestType,
        interestRate: annualRate,
        principal: principalNum > 0 ? principalNum : undefined,
        loanLineId: modalState.line.id,
        customMonthlyPayment: useCustomMonthly && customMonthlyNum > 0 ? true : undefined,
        extraPrepayments: existing?.extraPrepayments,
        earlyPayoff: existing?.earlyPayoff,
        paidMonths: existing?.paidMonths ?? [],
        paidCashRecords: existing?.paidCashRecords,
        note: note.trim() || undefined,
      };

      if (modalState.convertInitialUsed) {
        const nextInit = roundCurrency(
          Math.max(0, (modalState.line.initialUsedBalance ?? 0) - principalNum)
        );
        onSaveLoanLine(
          {
            ...modalState.line,
            initialUsedBalance: nextInit > 0 ? nextInit : undefined,
          },
          savedDrawdown
        );
      } else {
        onSaveDrawdown(
          savedDrawdown,
          canOfferDeposit && depositEnabled && depositAssetId ? depositAssetId : undefined
        );
      }
      onClose();
      return;
    }

    // Create or Edit Loan Line
    if (!name.trim()) {
      setError(isEn ? 'Please enter a loan name.' : 'กรุณากรอกชื่อสินเชื่อ');
      return;
    }

    const creditLimitInput = parseCurrencyInput(creditLimitRaw);
    const initialUsedInput = parseCurrencyInput(initialUsedRaw);

    if (loanMode === 'single') {
      if (showInstallmentFields && principalNum <= 0 && effectiveMonthly <= 0) {
        setError(
          isEn
            ? 'Please enter loan amount or monthly payment.'
            : 'กรุณากรอกยอดกู้หรือค่างวดต่อเดือน'
        );
        return;
      }
    } else if (creditLimitInput <= 0) {
      setError(isEn ? 'Please enter total credit limit.' : 'กรุณากรอกวงเงินอนุมัติรวม');
      return;
    }

    const existingLine = modalState.kind === 'edit-line' ? modalState.line : undefined;
    const lineId =
      existingLine?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `loan-${Date.now()}`);

    const resolvedLimit =
      loanMode === 'single'
        ? Math.max(principalNum, creditLimitInput, effectiveMonthly * totalMonths)
        : creditLimitInput;

    const savedLine: InstallmentLoanLine = {
      id: lineId,
      name: name.trim(),
      lender: lender.trim() || undefined,
      loanType: loanMode === 'revolving' ? 'revolving' : singleType,
      creditLimit: roundCurrency(resolvedLimit),
      initialUsedBalance:
        loanMode === 'revolving' && initialUsedInput > 0
          ? roundCurrency(initialUsedInput)
          : modalState.kind === 'edit-line' && loanMode === 'single' && !modalState.linkedDrawdown
          ? modalState.line.initialUsedBalance
          : undefined,
      defaultInterestType: interestType,
      defaultInterestRate: annualRate,
      dueDay,
      rolloverAfterStatement: false,
      tone,
      note: note.trim() || undefined,
    };

    if (modalState.kind === 'edit-line') {
      onSaveLoanLine(savedLine);
      if (loanMode === 'single' && modalState.linkedDrawdown && effectiveMonthly > 0) {
        const d = modalState.linkedDrawdown;
        onSaveDrawdown({
          ...d,
          name: name.trim(),
          amount: effectiveMonthly,
          startMonth,
          startDate: buildDateInMonth(startMonth, dueDay),
          dueDay,
          totalInstallments: totalMonths,
          initialPaidInstallments: alreadyPaid,
          interestType,
          interestRate: annualRate,
          principal: principalNum > 0 ? principalNum : d.principal,
          customMonthlyPayment: useCustomMonthly && customMonthlyNum > 0 ? true : undefined,
          note: note.trim() || undefined,
        });
      }
      onClose();
      return;
    }

    // Create mode
    let initialDrawdown: DebtItem | undefined;
    if (showInstallmentFields && effectiveMonthly > 0) {
      const ddId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `debt-loan-${Date.now()}`;
      initialDrawdown = {
        id: ddId,
        name:
          loanMode === 'revolving'
            ? drawdownName.trim() || `${name.trim()} #1`
            : name.trim(),
        category: 'installment',
        amount: effectiveMonthly,
        startMonth,
        startDate: buildDateInMonth(startMonth, dueDay),
        loanDate: todayKey,
        dueDay,
        totalInstallments: totalMonths,
        initialPaidInstallments: alreadyPaid,
        interestType,
        interestRate: annualRate,
        principal: principalNum > 0 ? principalNum : undefined,
        loanLineId: lineId,
        customMonthlyPayment: useCustomMonthly && customMonthlyNum > 0 ? true : undefined,
        paidMonths: [],
        note: note.trim() || undefined,
      };
    }

    onSaveLoanLine(
      savedLine,
      initialDrawdown,
      canOfferDeposit && depositEnabled && depositAssetId ? depositAssetId : undefined
    );
    onClose();
  };

  const modalTitle = isDrawdownOnly
    ? modalState.editingItem
      ? isEn
        ? 'Edit Loan Installment'
        : 'แก้ไขรายการผ่อนสินเชื่อ'
      : modalState.convertInitialUsed
      ? isEn
        ? 'Convert Existing Balance to Schedule'
        : 'แปลงยอดค้างเดิมเป็นตารางผ่อน'
      : isEn
      ? `New Drawdown · ${modalState.line.name}`
      : `เบิกผ่อนเพิ่ม · ${modalState.line.name}`
    : modalState.kind === 'edit-line'
    ? isEn
      ? 'Edit Loan'
      : 'แก้ไขข้อมูลสินเชื่อ'
    : isEn
    ? 'Add Installment Loan'
    : 'เพิ่มสินเชื่อผ่อนใหม่';

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="loan-studio-form-title"
      >
        <div
          className="w-full sm:max-w-lg glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
            <h2 id="loan-studio-form-title" className="text-base font-semibold">
              {modalTitle}
            </h2>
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
            {/* Mode Switcher on Create */}
            {modalState.kind === 'create' && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setLoanMode('single');
                    setIncludeFirstDrawdown(true);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    loanMode === 'single'
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Single Term Loan' : 'สินเชื่อก้อนเดียว'}</span>
                  </div>
                  <p className="text-[11px] opacity-75 mt-0.5 truncate">
                    {isEn ? 'Car, home, personal, goods' : 'รถ บ้าน กู้เงินสด ผ่อนของ'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoanMode('revolving');
                    setIncludeFirstDrawdown(false);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    loanMode === 'revolving'
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Revolving Line' : 'วงเงินหมุนเวียน'}</span>
                  </div>
                  <p className="text-[11px] opacity-75 mt-0.5 truncate">
                    {isEn ? 'SEasyCash, Line BK, multi-draw' : 'SEasyCash, Line BK เบิกหลายก้อน'}
                  </p>
                </button>
              </div>
            )}

            {/* Loan Line Identity Fields */}
            {!isDrawdownOnly && (
              <>
                {loanMode === 'single' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {SINGLE_LOAN_TYPES.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSingleType(opt.value)}
                        className={`px-2.5 py-2 text-xs rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                          singleType === opt.value
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-slate-900 dark:border-[#FAF8EC] font-medium'
                            : 'bg-white/60 dark:bg-white/[0.04] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12 hover:bg-slate-900/10 dark:hover:bg-white/10'
                        }`}
                      >
                        {isEn ? opt.en : opt.th}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Loan Name' : 'ชื่อสินเชื่อ'}
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError('');
                      }}
                      autoFocus
                      placeholder={
                        loanMode === 'revolving'
                          ? 'เช่น SEasyCash, Line BK'
                          : 'เช่น ผ่อนรถ, สินเชื่อบ้าน, กู้กสิกร'
                      }
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Bank / Lender (Optional)' : 'ธนาคาร / ผู้ให้บริการ'}
                    </span>
                    <input
                      type="text"
                      value={lender}
                      onChange={(e) => setLender(e.target.value)}
                      placeholder="เช่น KBank, SCB, ttb, Shopee"
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>
                </div>

                {loanMode === 'revolving' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                        {isEn ? 'Approved Credit Limit (THB)' : 'วงเงินอนุมัติรวม (บาท)'}
                      </span>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                          ฿
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={creditLimitRaw}
                          onChange={(e) => {
                            setCreditLimitRaw(sanitizeDecimalInput(e.target.value));
                            if (error) setError('');
                          }}
                          placeholder="50000"
                          className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                      </div>
                    </label>
                    <label className="block">
                      <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                        {isEn ? 'Existing Unscheduled Balance' : 'ยอดค้างเดิม (ถ้ายังไม่มีตาราง)'}
                      </span>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                          ฿
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={initialUsedRaw}
                          onChange={(e) => setInitialUsedRaw(sanitizeDecimalInput(e.target.value))}
                          placeholder="0"
                          className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                      </div>
                    </label>
                  </div>
                )}

                {modalState.kind === 'create' && loanMode === 'revolving' && (
                  <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeFirstDrawdown}
                      onChange={(e) => setIncludeFirstDrawdown(e.target.checked)}
                      className="rounded accent-sky-600 dark:accent-[#FAF8EC]"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-white/85">
                      {isEn
                        ? 'Also record first installment drawdown right now'
                        : 'สร้างรายการเบิกผ่อนก้อนแรกพร้อมกันเลย'}
                    </span>
                  </label>
                )}
              </>
            )}

            {/* Drawdown Name when revolving drawdown */}
            {(isDrawdownOnly || (loanMode === 'revolving' && includeFirstDrawdown)) && (
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Drawdown / Installment Name' : 'ชื่อรายการเบิกผ่อน'}
                </span>
                <input
                  type="text"
                  value={drawdownName}
                  onChange={(e) => setDrawdownName(e.target.value)}
                  autoFocus={isDrawdownOnly}
                  placeholder={isEn ? 'e.g. Cash draw #1, Laptop' : 'เช่น เบิกเงินสดก้อน 1, ผ่อนโน้ตบุ๊ก'}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>
            )}

            {/* Interest & Principal Calculator */}
            {showInstallmentFields ? (
              <div className="space-y-3.5 pt-1">
                <div className="grid grid-cols-3 gap-1.5">
                  {INTEREST_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setInterestType(opt.value)}
                      className={`px-2.5 py-2 text-xs rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                        interestType === opt.value
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-slate-900 dark:border-[#FAF8EC] font-medium'
                          : 'bg-white/60 dark:bg-white/[0.04] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12 hover:bg-slate-900/10 dark:hover:bg-white/10'
                      }`}
                    >
                      {isEn ? opt.en : opt.th}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Loan Amount / Principal' : 'ยอดกู้ / เงินต้น (บาท)'}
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
                        placeholder="50000"
                        className="w-full pl-8 pr-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Interest (% / yr)' : 'ดอกเบี้ย (% ต่อปี)'}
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
                        className="w-full pl-3.5 pr-8 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 disabled:opacity-40"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-white/45 pointer-events-none">
                        %
                      </span>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Total Months' : 'จำนวนงวด'}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={termRaw}
                      onChange={(e) => setTermRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Already Paid' : 'จ่ายไปแล้ว'}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={alreadyPaidRaw}
                      onChange={(e) =>
                        setAlreadyPaidRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                      }
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Due Day' : 'จ่ายวันที่'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={dueDayRaw}
                      onChange={(e) => setDueDayRaw(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>
                </div>

                {/* Start Month Selector */}
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'First Monthly Bill Appears In' : 'เริ่มแสดงในบิลรายเดือนตั้งแต่'}
                  </span>
                  <select
                    value={startMonth}
                    onChange={(e) => setStartMonth(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                  >
                    {!monthChoices.includes(startMonth) && (
                      <option value={startMonth} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                        {formatThaiMonthShort(startMonth, lang)}
                      </option>
                    )}
                    {monthChoices.map((mk) => (
                      <option
                        key={mk}
                        value={mk}
                        className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white"
                      >
                        {formatThaiMonthShort(mk, lang)}
                        {mk === activeMonth
                          ? isEn
                            ? ' (This month · Default)'
                            : ' (เดือนนี้ · ค่าเริ่มต้น)'
                          : ''}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Always-visible Live Auto-Calculated Installment Box + Override */}
                <div className="p-4 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-slate-600 dark:text-white/65">
                      {useCustomMonthly
                        ? isEn
                          ? 'Custom Monthly Bill'
                          : 'ค่างวดรายเดือน (ปรับเองให้ตรงบิล)'
                        : isEn
                        ? 'Auto-Calculated Monthly Payment'
                        : 'ค่างวดรายเดือนคำนวณอัตโนมัติ'}
                    </span>
                    <span className="font-mono tabular-nums text-lg font-semibold text-sky-700 dark:text-[#FAF8EC]">
                      {formatTHB(effectiveMonthly)}
                      <span className="text-[11px] font-normal text-slate-500 dark:text-white/50">
                        {isEn ? '/mo' : '/เดือน'}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-white/55 font-mono tabular-nums">
                    <span>
                      {isEn
                        ? `Est. interest ${formatTHB(autoCalc.totalInterest)} · Ends ${formatThaiMonthShort(payoffMonth, lang)}`
                        : `ดอกเบี้ยรวม ~${formatTHB(autoCalc.totalInterest)} · หมดหนี้ ${formatThaiMonthShort(payoffMonth, lang)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomMonthly((prev) => {
                          const next = !prev;
                          if (next && !customMonthlyRaw && autoCalc.monthlyPayment > 0) {
                            setCustomMonthlyRaw(formatCurrencyInputValue(autoCalc.monthlyPayment));
                          }
                          return next;
                        });
                      }}
                      className="font-sans font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
                    >
                      {useCustomMonthly
                        ? isEn
                          ? 'Use auto-calc'
                          : 'ใช้ยอดคำนวณอัตโนมัติ'
                        : isEn
                        ? 'Adjust to match bill'
                        : 'ปรับค่างวดให้ตรงบิลจริง'}
                    </button>
                  </div>

                  {useCustomMonthly && (
                    <div className="relative pt-1">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                        ฿
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={customMonthlyRaw}
                        onChange={(e) => setCustomMonthlyRaw(sanitizeDecimalInput(e.target.value))}
                        placeholder="0.00"
                        className="w-full pl-8 pr-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/90 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                      />
                    </div>
                  )}
                </div>

                {/* Optional Loan Proceeds Deposit into Cash Account */}
                {canOfferDeposit && (
                  <div className="p-3.5 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-900/10 dark:border-white/10 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-white/85">
                        <Banknote className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        <span>
                          {isEn
                            ? 'Deposit loan proceeds into cash account'
                            : 'รับเงินกู้เข้าบัญชีเงินสดด้วย'}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={depositEnabled}
                        onChange={(e) => setDepositEnabled(e.target.checked)}
                        className="rounded accent-emerald-600 dark:accent-emerald-400"
                      />
                    </label>

                    {depositEnabled && (
                      <div className="space-y-1.5">
                        <select
                          value={depositAssetId}
                          onChange={(e) => setDepositAssetId(e.target.value)}
                          className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none"
                        >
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
                        <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          {isEn
                            ? `+${formatTHB(principalNum)} will be added to selected bank account`
                            : `จะบวกเงินสดเข้าบัญชีทันที +${formatTHB(principalNum)}`}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Revolving line default rate + due day when no first drawdown */
              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Default Interest' : 'ดอกเบี้ยเริ่มต้น'}
                  </span>
                  <select
                    value={interestType}
                    onChange={(e) => setInterestType(e.target.value as InterestType)}
                    className="w-full px-2.5 py-2.5 text-xs text-slate-900 dark:text-white bg-white/95 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-2xl"
                  >
                    {INTEREST_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white"
                      >
                        {isEn ? opt.en : opt.th}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'APR (% / yr)' : 'ดอกเบี้ย (%/ปี)'}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    disabled={interestType === 'zero'}
                    value={interestType === 'zero' ? '0' : interestRateRaw}
                    onChange={(e) => setInterestRateRaw(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl disabled:opacity-40"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Due Day' : 'จ่ายวันที่'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={dueDayRaw}
                    onChange={(e) => setDueDayRaw(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl"
                  />
                </label>
              </div>
            )}

            {/* Tone & Note */}
            {!isDrawdownOnly && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-600 dark:text-white/65">
                  {isEn ? 'Card Accent' : 'โทนสีการ์ด'}
                </span>
                <div className="flex items-center gap-2">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTone(opt.value)}
                      title={isEn ? opt.en : opt.th}
                      aria-label={isEn ? opt.en : opt.th}
                      className={`w-6 h-6 rounded-full ${opt.swatch} cursor-pointer transition-transform ${
                        tone === opt.value
                          ? 'ring-2 ring-offset-2 ring-sky-600 dark:ring-[#FAF8EC] dark:ring-offset-[#151513] scale-110'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <label className="block">
              <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                {isEn ? 'Note (Optional)' : 'หมายเหตุ (ไม่บังคับ)'}
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isEn ? 'Contract no. or short reminder' : 'เช่น เลขสัญญา หรือเงื่อนไขพิเศษ'}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
            </label>

            {/* Live Net-After-All-Obligations Impact Preview */}
            {netCashDeltaThisMonth !== null && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 text-xs font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
                {startMonth === activeMonth || netCashDeltaThisMonth !== 0 ? (
                  <>
                    <span className="font-sans text-slate-600 dark:text-white/65">
                      {isEn
                        ? 'Net after all debts (bank cash drops when paid)'
                        : 'เหลือสุทธิหลังหักทุกอย่าง (เงินสดในบัญชีลดเมื่อจ่าย)'}
                    </span>
                    <span
                      className={
                        roundCurrency(spendableCash + netCashDeltaThisMonth) < 0
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-sky-700 dark:text-[#FAF8EC] font-semibold'
                      }
                    >
                      {spendableCash < 0 ? '-' : ''}
                      {formatTHB(Math.abs(spendableCash))} →{' '}
                      {roundCurrency(spendableCash + netCashDeltaThisMonth) < 0 ? '-' : ''}
                      {formatTHB(Math.abs(roundCurrency(spendableCash + netCashDeltaThisMonth)))}
                    </span>
                  </>
                ) : (
                  <span className="font-sans text-slate-600 dark:text-white/65">
                    {isEn
                      ? `Starts in ${formatThaiMonthShort(startMonth, lang)} · Bank cash stays unchanged until paid`
                      : `เริ่มผ่อนเดือน ${formatThaiMonthShort(startMonth, lang)} · เงินสดในบัญชีจะลดเมื่อกดจ่ายจริง`}
                  </span>
                )}
              </div>
            )}

            {error && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>}

            {/* Submit Actions */}
            <div className="pt-2 flex items-center justify-end gap-2">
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
                {isEditing
                  ? isEn
                    ? 'Save Changes'
                    : 'บันทึกการแก้ไข'
                  : isDrawdownOnly
                  ? isEn
                    ? 'Add Installment'
                    : 'บันทึกรายการผ่อน'
                  : isEn
                  ? 'Save Loan'
                  : 'บันทึกสินเชื่อ'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
