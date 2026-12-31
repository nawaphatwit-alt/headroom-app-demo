import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Landmark,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  TrendingDown,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CardTone,
  DebtItem,
  InstallmentLoanLine,
  InstallmentLoanType,
  InterestType,
  LoanExtraPrepayment,
  LoanPaymentRecord,
} from '../types/debt';
import {
  addMonths,
  buildCombinedLoanSchedule,
  buildInstallmentAmortization,
  calculateLoan,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  formatThaiMonthFull,
  formatThaiMonthShort,
  getLoanLineUsage,
  getLoanTypeLabel,
  getTodayDateKey,
  isLoanRolloverEnabled,
  monthDiff,
  parseCurrencyInput,
  resolveLoanDrawdownBilling,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { getInterestRateLabel } from './InstallmentAmortizationPanel';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

export interface LoanInstallmentPaymentOptions {
  markDrawdownsPaid?: boolean;
  overpayTargetItemId?: string;
  overpayAmount?: number;
}

interface InstallmentLoansPanelProps {
  lang: AppLanguage;
  activeMonth: string;
  loanLines: InstallmentLoanLine[];
  items: DebtItem[];
  loanPayments: LoanPaymentRecord[];
  assets: AssetItem[];
  defaultCashAssetId?: string;
  onSaveLoanLine: (
    line: InstallmentLoanLine,
    initialDrawdown?: DebtItem,
    depositToAssetId?: string
  ) => void;
  onDeleteLoanLine: (loanLineId: string, deleteLinkedDebts: boolean) => void;
  onSaveDrawdown: (item: DebtItem, depositToAssetId?: string) => void;
  onDeleteDrawdown: (itemId: string) => void;
  onAddExtraPrepayment: (itemId: string, prepayment: LoanExtraPrepayment) => void;
  onDeleteExtraPrepayment: (itemId: string, prepaymentId: string) => void;
  onPayLoanInstallments: (
    payment: LoanPaymentRecord,
    options?: LoanInstallmentPaymentOptions
  ) => void;
  onOpenEarlyPayoff: (item: DebtItem) => void;
  openAddTrigger?: number;
}

const LOAN_TYPES: InstallmentLoanType[] = ['personal', 'revolving', 'asset', 'goods'];

const LOAN_TONES: { value: CardTone; labelTh: string; labelEn: string; className: string }[] = [
  {
    value: 'charcoal',
    labelTh: 'ดำถ่าน',
    labelEn: 'Charcoal',
    className: 'bg-[#1D1C1A] text-white border-white/12',
  },
  {
    value: 'ivory',
    labelTh: 'ครีมอ่อน',
    labelEn: 'Ivory',
    className: 'bg-[#FAF8EC] text-[#181816] border-[#FAF8EC]',
  },
  {
    value: 'forest',
    labelTh: 'เขียวเข้ม',
    labelEn: 'Forest',
    className: 'bg-[#192822] text-white border-emerald-400/20',
  },
  {
    value: 'slate',
    labelTh: 'เทาสเลต',
    labelEn: 'Slate',
    className: 'bg-[#20242B] text-white border-sky-300/20',
  },
];

const INTEREST_OPTIONS: { value: InterestType; labelTh: string; labelEn: string }[] = [
  { value: 'effective', labelTh: 'ลดต้นลดดอก', labelEn: 'Reducing (Effective)' },
  { value: 'flat', labelTh: 'ดอกเบี้ยคงที่', labelEn: 'Flat Rate' },
  { value: 'zero', labelTh: 'ปลอดดอกเบี้ย 0%', labelEn: '0% Interest' },
];

const MONTH_OPTIONS_TH = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const MONTH_OPTIONS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function computeEndMonthFromStartAndTerm(
  firstPaymentMonth: string,
  totalInstallments: number,
  initialPaid = 0
): string {
  const remaining = Math.max(1, totalInstallments - Math.max(0, initialPaid));
  return addMonths(firstPaymentMonth, remaining - 1);
}

function computeTotalTermFromStartAndEnd(
  firstPaymentMonth: string,
  endMonth: string,
  initialPaid = 0
): number {
  const remaining = Math.max(1, monthDiff(firstPaymentMonth, endMonth) + 1);
  return Math.max(1, remaining + Math.max(0, initialPaid));
}

function buildYearChoices(baseMonth: string): number[] {
  const baseYear = Number(baseMonth.slice(0, 4)) || new Date().getFullYear();
  const years: number[] = [];
  for (let y = baseYear - 1; y <= baseYear + 25; y++) {
    years.push(y);
  }
  return years;
}

export function InstallmentLoansPanel({
  lang,
  activeMonth,
  loanLines,
  items,
  loanPayments,
  assets,
  defaultCashAssetId,
  onSaveLoanLine,
  onDeleteLoanLine,
  onSaveDrawdown,
  onDeleteDrawdown,
  onAddExtraPrepayment,
  onDeleteExtraPrepayment,
  onPayLoanInstallments,
  onOpenEarlyPayoff,
  openAddTrigger = 0,
}: InstallmentLoansPanelProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();

  const cashAccounts = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  // Per-line usage summaries
  const lineSummaries = useMemo(
    () =>
      loanLines.map((line) => getLoanLineUsage(line, items, activeMonth, loanPayments)),
    [loanLines, items, activeMonth, loanPayments]
  );

  const portfolioSummary = useMemo(() => {
    let totalLimit = 0;
    let totalUsed = 0;
    let totalThisMonthDue = 0;
    let totalInterestSaved = 0;
    for (const s of lineSummaries) {
      totalLimit = roundCurrency(totalLimit + s.line.creditLimit);
      totalUsed = roundCurrency(totalUsed + s.usedPrincipal);
      totalThisMonthDue = roundCurrency(totalThisMonthDue + s.thisMonthDue);
      totalInterestSaved = roundCurrency(totalInterestSaved + s.totalInterestSaved);
    }
    const totalAvailable = roundCurrency(Math.max(0, totalLimit - totalUsed));
    const utilizationPct = totalLimit > 0 ? Math.min(100, (totalUsed / totalLimit) * 100) : 0;
    return { totalLimit, totalUsed, totalAvailable, totalThisMonthDue, totalInterestSaved, utilizationPct };
  }, [lineSummaries]);

  // Loan Type Filter & Selected Loan Line for Amortization Table panel
  const [loanTypeFilter, setLoanTypeFilter] = useState<'all' | InstallmentLoanType>('all');
  const [selectedLineId, setSelectedLineId] = useState<string>(() => loanLines[0]?.id ?? '');
  const [selectedScheduleMode, setSelectedScheduleMode] = useState<string>('combined');
  const [tableFilter, setTableFilter] = useState<'all' | 'remaining'>('all');
  const [simExtraRaw, setSimExtraRaw] = useState<string>('');

  const filteredLineSummaries = useMemo(() => {
    if (loanTypeFilter === 'all') return lineSummaries;
    return lineSummaries.filter((s) => (s.line.loanType ?? 'personal') === loanTypeFilter);
  }, [lineSummaries, loanTypeFilter]);

  useEffect(() => {
    if (filteredLineSummaries.length === 0) {
      if (loanLines.length === 0 && selectedLineId) setSelectedLineId('');
      return;
    }
    if (!filteredLineSummaries.some((s) => s.line.id === selectedLineId)) {
      setSelectedLineId(filteredLineSummaries[0].line.id);
    }
  }, [filteredLineSummaries, loanLines.length, selectedLineId]);

  const selectedLineSummary = useMemo(
    () =>
      filteredLineSummaries.find((s) => s.line.id === selectedLineId) ??
      filteredLineSummaries[0] ??
      lineSummaries[0] ??
      null,
    [filteredLineSummaries, lineSummaries, selectedLineId]
  );

  useEffect(() => {
    if (!selectedLineSummary) return;
    if (selectedLineSummary.drawdowns.length === 1) {
      setSelectedScheduleMode(selectedLineSummary.drawdowns[0].id);
    } else if (
      selectedScheduleMode !== 'combined' &&
      !selectedLineSummary.drawdowns.some((d) => d.id === selectedScheduleMode)
    ) {
      setSelectedScheduleMode(
        selectedLineSummary.drawdowns.length > 1
          ? 'combined'
          : selectedLineSummary.drawdowns[0]?.id ?? 'combined'
      );
    }
  }, [selectedLineSummary, selectedScheduleMode]);

  const simulatedExtraMonthly = useMemo(
    () => roundCurrency(Math.max(0, parseCurrencyInput(simExtraRaw))),
    [simExtraRaw]
  );

  // ---------------- Modal 1: Add / Edit Loan Line (with optional instant first drawdown) ----------------
  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<InstallmentLoanLine | null>(null);
  const [lineType, setLineType] = useState<InstallmentLoanType>('personal');
  const [lineName, setLineName] = useState('');
  const [lineLender, setLineLender] = useState('');
  const [lineLast4, setLineLast4] = useState('');
  const [lineLimit, setLineLimit] = useState('');
  const [lineInitialUsed, setLineInitialUsed] = useState('');
  const [lineInterestType, setLineInterestType] = useState<InterestType>('effective');
  const [lineInterestRate, setLineInterestRate] = useState('18');
  const [lineStatementDay, setLineStatementDay] = useState('15');
  const [lineDueDay, setLineDueDay] = useState('25');
  const [lineRolloverAfterStatement, setLineRolloverAfterStatement] = useState(false);
  const [lineTone, setLineTone] = useState<CardTone>('slate');
  const [lineNote, setLineNote] = useState('');

  // Optional first drawdown inside Add Loan Line modal
  const [createInitialDrawdown, setCreateInitialDrawdown] = useState(true);
  const [initTitle, setInitTitle] = useState('');
  const [initPrincipal, setInitPrincipal] = useState('');
  const [initPrincipalTouched, setInitPrincipalTouched] = useState(false);
  const [initLoanDate, setInitLoanDate] = useState(todayKey);
  const [initFirstPayDate, setInitFirstPayDate] = useState(() => `${activeMonth}-25`);
  const [initTotalMonths, setInitTotalMonths] = useState('24');
  const [initEndMonth, setInitEndMonth] = useState(() => addMonths(activeMonth, 23));
  const [initAlreadyPaid, setInitAlreadyPaid] = useState('0');
  const [initCustomMonthly, setInitCustomMonthly] = useState(false);
  const [initMonthlyRaw, setInitMonthlyRaw] = useState('');
  const [initDepositToCash, setInitDepositToCash] = useState(false);
  const [initDepositAssetId, setInitDepositAssetId] = useState('');
  const [lineError, setLineError] = useState('');

  // ---------------- Modal 2: Add / Edit Drawdown inside a Loan Line ----------------
  const [drawdownLine, setDrawdownLine] = useState<InstallmentLoanLine | null>(null);
  const [editingDrawdown, setEditingDrawdown] = useState<DebtItem | null>(null);
  const [ddTitle, setDdTitle] = useState('');
  const [ddPrincipal, setDdPrincipal] = useState('');
  const [ddInterestType, setDdInterestType] = useState<InterestType>('effective');
  const [ddInterestRate, setDdInterestRate] = useState('18');
  const [ddLoanDate, setDdLoanDate] = useState(todayKey);
  const [ddFirstPayDate, setDdFirstPayDate] = useState(`${activeMonth}-25`);
  const [ddTotalMonths, setDdTotalMonths] = useState('12');
  const [ddEndMonth, setDdEndMonth] = useState(() => addMonths(activeMonth, 11));
  const [ddAlreadyPaid, setDdAlreadyPaid] = useState('0');
  const [ddCustomMonthly, setDdCustomMonthly] = useState(false);
  const [ddMonthlyRaw, setDdMonthlyRaw] = useState('');
  const [ddNote, setDdNote] = useState('');
  const [ddClearInitialUsed, setDdClearInitialUsed] = useState(false);
  const [ddDepositToCash, setDdDepositToCash] = useState(false);
  const [ddDepositAssetId, setDdDepositAssetId] = useState('');
  const [ddError, setDdError] = useState('');

  // ---------------- Modal 3: Record Real Extra Prepayment ("+ โปะเพิ่ม") ----------------
  const [prepayItem, setPrepayItem] = useState<DebtItem | null>(null);
  const [prepayAmount, setPrepayAmount] = useState('');
  const [prepayDate, setPrepayDate] = useState(todayKey);
  const [prepayAssetId, setPrepayAssetId] = useState('');
  const [prepayNote, setPrepayNote] = useState('');
  const [prepayError, setPrepayError] = useState('');

  // ---------------- Modal 4: Flexible Pay Loan Bill ("ชำระบิล") ----------------
  const [payLineTarget, setPayLineTarget] = useState<InstallmentLoanLine | null>(null);
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [payOverpayTargetId, setPayOverpayTargetId] = useState('');
  const [payDate, setPayDate] = useState(todayKey);
  const [payAssetId, setPayAssetId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  // ---------------- Modal 5: Delete Loan Line Confirmation ----------------
  const [deletingLine, setDeletingLine] = useState<InstallmentLoanLine | null>(null);

  const openAddLineModal = () => {
    setEditingLine(null);
    setLineType('personal');
    setLineName('');
    setLineLender('');
    setLineLast4('');
    setLineLimit('');
    setLineInitialUsed('');
    setLineInterestType('effective');
    setLineInterestRate('18');
    setLineStatementDay('15');
    setLineDueDay('25');
    setLineRolloverAfterStatement(false);
    setLineTone('slate');
    setLineNote('');
    setCreateInitialDrawdown(true);
    setInitTitle('');
    setInitPrincipal('');
    setInitPrincipalTouched(false);
    setInitLoanDate(todayKey);
    const billing = resolveLoanDrawdownBilling(
      { statementDay: 15, dueDay: 25, rolloverAfterStatement: false },
      todayKey
    );
    setInitFirstPayDate(billing.firstPaymentDate);
    setInitTotalMonths('24');
    setInitAlreadyPaid('0');
    setInitEndMonth(computeEndMonthFromStartAndTerm(billing.dueMonth, 24, 0));
    setInitCustomMonthly(false);
    setInitMonthlyRaw('');
    setInitDepositToCash(false);
    setInitDepositAssetId(
      defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAccounts[0]?.id ?? ''
    );
    setLineError('');
    setLineModalOpen(true);
  };

  useEffect(() => {
    if (openAddTrigger > 0) {
      openAddLineModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddTrigger]);

  const openEditLineModal = (line: InstallmentLoanLine) => {
    setEditingLine(line);
    setLineType(line.loanType ?? 'personal');
    setLineName(line.name);
    setLineLender(line.lender ?? '');
    setLineLast4(line.last4 ?? '');
    setLineLimit(formatCurrencyInputValue(line.creditLimit));
    setLineInitialUsed(
      line.initialUsedBalance ? formatCurrencyInputValue(line.initialUsedBalance) : ''
    );
    setLineInterestType(line.defaultInterestType);
    setLineInterestRate(String(line.defaultInterestRate));
    setLineStatementDay(line.statementDay ? String(line.statementDay) : '');
    setLineDueDay(String(line.dueDay));
    setLineRolloverAfterStatement(line.rolloverAfterStatement === true);
    setLineTone(line.tone);
    setLineNote(line.note ?? '');
    setCreateInitialDrawdown(false);
    setInitPrincipalTouched(false);
    setLineError('');
    setLineModalOpen(true);
  };

  const syncInitBillingDates = (
    stmtStr: string,
    dueStr: string,
    rollover: boolean,
    loanDateStr: string,
    termStr: string,
    paidStr: string
  ) => {
    const stmtNum = Number(stmtStr);
    const dueNum = Math.min(31, Math.max(1, Math.round(Number(dueStr) || 25)));
    const billing = resolveLoanDrawdownBilling(
      {
        statementDay:
          stmtStr.trim() !== '' && Number.isFinite(stmtNum) && stmtNum >= 1 && stmtNum <= 31
            ? Math.round(stmtNum)
            : undefined,
        dueDay: dueNum,
        rolloverAfterStatement: rollover,
      },
      loanDateStr || todayKey
    );
    setInitFirstPayDate(billing.firstPaymentDate);
    const term = Math.max(1, Math.round(Number(termStr) || 12));
    const paid = Math.max(0, Math.round(Number(paidStr) || 0));
    setInitEndMonth(computeEndMonthFromStartAndTerm(billing.dueMonth, term, paid));
  };

  const openAddDrawdownModal = (
    line: InstallmentLoanLine,
    prefill?: { title?: string; principal?: number; clearInitialUsed?: boolean }
  ) => {
    setDrawdownLine(line);
    setEditingDrawdown(null);
    const billing = resolveLoanDrawdownBilling(line, todayKey);
    setDdTitle(prefill?.title ?? '');
    setDdPrincipal(
      prefill?.principal && prefill.principal > 0
        ? formatCurrencyInputValue(prefill.principal)
        : ''
    );
    setDdInterestType(line.defaultInterestType);
    setDdInterestRate(String(line.defaultInterestRate));
    setDdLoanDate(todayKey);
    setDdFirstPayDate(billing.firstPaymentDate);
    setDdTotalMonths('12');
    setDdAlreadyPaid('0');
    setDdEndMonth(computeEndMonthFromStartAndTerm(billing.dueMonth, 12, 0));
    setDdCustomMonthly(false);
    setDdMonthlyRaw('');
    setDdNote('');
    setDdClearInitialUsed(Boolean(prefill?.clearInitialUsed));
    setDdDepositToCash(false);
    setDdDepositAssetId(
      defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAccounts[0]?.id ?? ''
    );
    setDdError('');
  };

  const openEditDrawdownModal = (line: InstallmentLoanLine, item: DebtItem) => {
    setDrawdownLine(line);
    setEditingDrawdown(item);
    const safeDay = String(
      Math.min(28, Math.max(1, item.dueDay ?? line.dueDay))
    ).padStart(2, '0');
    const firstPay = item.startDate ?? `${item.startMonth}-${safeDay}`;
    const total = Math.max(1, item.totalInstallments ?? 12);
    const paid = Math.max(0, item.initialPaidInstallments ?? 0);
    const principalVal = item.principal ?? roundCurrency(item.amount * total);
    const iType = item.interestType ?? line.defaultInterestType;
    const iRate = item.interestRate ?? line.defaultInterestRate;
    const autoCalc = calculateLoan(principalVal, iType === 'zero' ? 0 : iRate, total, iType);
    const isCustom =
      Boolean(item.customMonthlyPayment) ||
      Math.abs(roundCurrency(item.amount) - roundCurrency(autoCalc.monthlyPayment)) > 0.05;

    setDdTitle(item.name);
    setDdPrincipal(formatCurrencyInputValue(principalVal));
    setDdInterestType(iType);
    setDdInterestRate(String(iRate));
    setDdLoanDate(item.loanDate ?? firstPay);
    setDdFirstPayDate(firstPay);
    setDdTotalMonths(String(total));
    setDdAlreadyPaid(String(paid));
    setDdEndMonth(computeEndMonthFromStartAndTerm(item.startMonth, total, paid));
    setDdCustomMonthly(isCustom);
    setDdMonthlyRaw(formatCurrencyInputValue(item.amount));
    setDdNote(item.note ?? '');
    setDdClearInitialUsed(false);
    setDdDepositToCash(false);
    setDdDepositAssetId('');
    setDdError('');
  };

  const openPrepayModal = (item: DebtItem) => {
    setPrepayItem(item);
    setPrepayAmount('');
    setPrepayDate(todayKey);
    setPrepayAssetId(
      defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAccounts[0]?.id ?? ''
    );
    setPrepayNote('');
    setPrepayError('');
  };

  const openPayLineModal = (line: InstallmentLoanLine) => {
    const summary = lineSummaries.find((s) => s.line.id === line.id);
    const suggested = summary
      ? summary.thisMonthDue > 0
        ? summary.thisMonthDue
        : summary.initialUsed > 0
        ? summary.initialUsed
        : summary.usedPrincipal
      : 0;
    const highestRateDrawdown = summary?.activeDrawdowns
      .slice()
      .sort((a, b) => (b.interestRate ?? 0) - (a.interestRate ?? 0) || b.amount - a.amount)[0];

    setPayLineTarget(line);
    setPayAmountRaw(suggested > 0 ? formatCurrencyInputValue(suggested) : '');
    setPayOverpayTargetId(highestRateDrawdown?.id ?? '');
    setPayDate(todayKey);
    setPayAssetId(
      defaultCashAssetId && cashAccounts.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAccounts[0]?.id ?? ''
    );
    setPayNote('');
    setPayError('');
  };

  // Rollover info for Add Loan Line (initial drawdown)
  const initBillingInfo = useMemo(() => {
    const stmtNum = Number(lineStatementDay);
    const dueNum = Math.min(31, Math.max(1, Math.round(Number(lineDueDay) || 25)));
    return resolveLoanDrawdownBilling(
      {
        statementDay: stmtNum >= 1 && stmtNum <= 31 ? Math.round(stmtNum) : undefined,
        dueDay: dueNum,
        rolloverAfterStatement: lineRolloverAfterStatement,
      },
      initLoanDate || todayKey
    );
  }, [lineStatementDay, lineDueDay, lineRolloverAfterStatement, initLoanDate, todayKey]);

  // Live previews for Add Line (initial drawdown) — auto-calculates from principal or prior balance
  const initPreview = useMemo(() => {
    const explicitP = parseCurrencyInput(initPrincipal);
    const fallbackPriorP = parseCurrencyInput(lineInitialUsed);
    const p = explicitP > 0 ? explicitP : fallbackPriorP;
    const rate = lineInterestType === 'zero' ? 0 : Math.max(0, Number(lineInterestRate) || 0);
    const months = Math.max(1, Math.round(Number(initTotalMonths) || 1));
    if (p <= 0) return null;
    const autoCalc = calculateLoan(p, rate, months, lineInterestType);
    const customAmt = parseCurrencyInput(initMonthlyRaw);
    const effectiveMonthly =
      initCustomMonthly && customAmt > 0 ? roundCurrency(customAmt) : autoCalc.monthlyPayment;
    const minEffectiveMonthly =
      lineInterestType === 'effective' && rate > 0
        ? roundCurrency(p * (rate / 100 / 12) + 1)
        : 1;
    const previewSched = buildInstallmentAmortization({
      id: 'preview-init',
      name: 'preview',
      category: 'installment',
      amount: effectiveMonthly,
      principal: p,
      interestType: lineInterestType,
      interestRate: rate,
      totalInstallments: months,
      initialPaidInstallments: Math.max(0, Math.round(Number(initAlreadyPaid) || 0)),
      startMonth: (initFirstPayDate || todayKey).slice(0, 7),
      startDate: initFirstPayDate || todayKey,
      customMonthlyPayment: initCustomMonthly,
      paidMonths: [],
    });
    return {
      effectivePrincipal: p,
      usingPriorBalanceFallback: explicitP <= 0 && fallbackPriorP > 0,
      autoMonthlyPayment: autoCalc.monthlyPayment,
      monthlyPayment: effectiveMonthly,
      totalInterest: previewSched.totalInterest,
      totalPayment: previewSched.totalPayable,
      payoffMonth: previewSched.payoffMonthKey,
      minEffectiveMonthly,
      tooLowForInterest:
        lineInterestType === 'effective' && rate > 0 && effectiveMonthly < minEffectiveMonthly,
    };
  }, [
    initPrincipal,
    lineInitialUsed,
    lineInterestType,
    lineInterestRate,
    initTotalMonths,
    initCustomMonthly,
    initMonthlyRaw,
    initAlreadyPaid,
    initFirstPayDate,
    todayKey,
  ]);

  // Rollover info for Modal 2 (Add/Edit Drawdown)
  const ddBillingInfo = useMemo(() => {
    if (!drawdownLine) return null;
    return resolveLoanDrawdownBilling(drawdownLine, ddLoanDate || todayKey);
  }, [drawdownLine, ddLoanDate, todayKey]);

  // Live preview for Add / Edit Drawdown — supports auto + custom monthly payment override
  const ddPreview = useMemo(() => {
    const p = parseCurrencyInput(ddPrincipal);
    const rate = ddInterestType === 'zero' ? 0 : Math.max(0, Number(ddInterestRate) || 0);
    const months = Math.max(1, Math.round(Number(ddTotalMonths) || 1));
    if (p <= 0) return null;
    const autoCalc = calculateLoan(p, rate, months, ddInterestType);
    const customAmt = parseCurrencyInput(ddMonthlyRaw);
    const effectiveMonthly =
      ddCustomMonthly && customAmt > 0 ? roundCurrency(customAmt) : autoCalc.monthlyPayment;
    const minEffectiveMonthly =
      ddInterestType === 'effective' && rate > 0
        ? roundCurrency(p * (rate / 100 / 12) + 1)
        : 1;
    const previewSched = buildInstallmentAmortization({
      id: 'preview-dd',
      name: 'preview',
      category: 'installment',
      amount: effectiveMonthly,
      principal: p,
      interestType: ddInterestType,
      interestRate: rate,
      totalInstallments: months,
      initialPaidInstallments: Math.max(0, Math.round(Number(ddAlreadyPaid) || 0)),
      startMonth: (ddFirstPayDate || todayKey).slice(0, 7),
      startDate: ddFirstPayDate || todayKey,
      customMonthlyPayment: ddCustomMonthly,
      paidMonths: [],
    });
    return {
      autoMonthlyPayment: autoCalc.monthlyPayment,
      monthlyPayment: effectiveMonthly,
      totalInterest: previewSched.totalInterest,
      totalPayment: previewSched.totalPayable,
      payoffMonth: previewSched.payoffMonthKey,
      minEffectiveMonthly,
      tooLowForInterest:
        ddInterestType === 'effective' && rate > 0 && effectiveMonthly < minEffectiveMonthly,
    };
  }, [
    ddPrincipal,
    ddInterestType,
    ddInterestRate,
    ddTotalMonths,
    ddCustomMonthly,
    ddMonthlyRaw,
    ddAlreadyPaid,
    ddFirstPayDate,
    todayKey,
  ]);

  // Live impact preview for Extra Prepayment Modal
  const prepayBaseSchedule = useMemo(
    () => (prepayItem ? buildInstallmentAmortization(prepayItem, activeMonth, 0) : null),
    [prepayItem, activeMonth]
  );

  const prepayImpactPreview = useMemo(() => {
    if (!prepayItem || !prepayBaseSchedule) return null;
    const amt = parseCurrencyInput(prepayAmount);
    if (amt <= 0) return null;
    const dateKey = prepayDate || todayKey;
    const nextItem: DebtItem = {
      ...prepayItem,
      extraPrepayments: [
        ...(prepayItem.extraPrepayments ?? []),
        {
          id: 'preview',
          date: dateKey,
          monthKey: dateKey.slice(0, 7),
          amount: amt,
        },
      ],
    };
    const nextSched = buildInstallmentAmortization(nextItem, activeMonth, 0);
    return {
      monthsShorter: Math.max(
        0,
        prepayBaseSchedule.totalInstallments - nextSched.totalInstallments
      ),
      interestSavedDelta: roundCurrency(
        Math.max(0, prepayBaseSchedule.totalInterest - nextSched.totalInterest)
      ),
      newPayoffMonth: nextSched.payoffMonthKey,
      newPayoffDate: nextSched.payoffDate,
      newRemainingPrincipal: nextSched.remainingPrincipal,
    };
  }, [prepayItem, prepayBaseSchedule, prepayAmount, prepayDate, todayKey, activeMonth]);

  // Submit: Save Loan Line (+ optional initial drawdown)
  const handleSaveLineSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = lineName.trim();
    const limitVal = parseCurrencyInput(lineLimit);
    const dueVal = Math.min(31, Math.max(1, Math.round(Number(lineDueDay) || 25)));
    const stmtRaw = Number(lineStatementDay);
    const stmtVal =
      lineStatementDay.trim() !== '' && Number.isFinite(stmtRaw) && stmtRaw >= 1 && stmtRaw <= 31
        ? Math.round(stmtRaw)
        : undefined;
    const rateVal = lineInterestType === 'zero' ? 0 : Math.max(0, Number(lineInterestRate) || 0);
    const initUsedVal = parseCurrencyInput(lineInitialUsed);
    const cleanLast4 = lineLast4.replace(/\D/g, '').slice(-4);

    if (!trimmedName) {
      setLineError(isEn ? 'Please enter a loan line name.' : 'กรุณาระบุชื่อวงเงินสินเชื่อ');
      return;
    }
    if (limitVal <= 0) {
      setLineError(isEn ? 'Credit limit must be greater than 0.' : 'วงเงินสินเชื่อต้องมากกว่า 0 บาท');
      return;
    }

    const newLineId = editingLine?.id ?? `loanline-${Date.now()}`;
    const linePayload: InstallmentLoanLine = {
      id: newLineId,
      name: trimmedName,
      lender: lineLender.trim() || undefined,
      loanType: lineType,
      last4: cleanLast4 || undefined,
      creditLimit: roundCurrency(limitVal),
      initialUsedBalance: initUsedVal > 0 ? roundCurrency(initUsedVal) : undefined,
      defaultInterestType: lineInterestType,
      defaultInterestRate: rateVal,
      statementDay: stmtVal,
      dueDay: dueVal,
      rolloverAfterStatement: lineRolloverAfterStatement,
      tone: lineTone,
      note: lineNote.trim() || undefined,
    };

    let initialDrawdown: DebtItem | undefined;
    if (!editingLine && createInitialDrawdown) {
      const explicitPrincipal = parseCurrencyInput(initPrincipal);
      const pVal = explicitPrincipal > 0 ? explicitPrincipal : initUsedVal;
      if (pVal > 0) {
        const months = Math.max(1, Math.round(Number(initTotalMonths) || 12));
        const alreadyPaid = Math.min(months - 1, Math.max(0, Math.round(Number(initAlreadyPaid) || 0)));
        const firstPay = initFirstPayDate || `${activeMonth}-${String(Math.min(28, dueVal)).padStart(2, '0')}`;
        const firstPayMonth = firstPay.slice(0, 7);
        const firstPayDay = Number(firstPay.slice(8, 10)) || dueVal;
        const calc = calculateLoan(pVal, rateVal, months, lineInterestType);
        const customVal = parseCurrencyInput(initMonthlyRaw);
        const finalMonthly =
          initCustomMonthly && customVal > 0 ? roundCurrency(customVal) : calc.monthlyPayment;

        if (
          lineInterestType === 'effective' &&
          rateVal > 0 &&
          finalMonthly <= roundCurrency(pVal * (rateVal / 100 / 12))
        ) {
          setLineError(
            isEn
              ? `Monthly payment must exceed first-month interest (${formatTHB(pVal * (rateVal / 100 / 12))}).`
              : `ค่างวดต่อเดือนต้องมากกว่าดอกเบี้ยเดือนแรก (${formatTHB(pVal * (rateVal / 100 / 12))})`
          );
          return;
        }

        // Prevent double-counting when prior balance was auto-converted into the initial recurring drawdown
        if (explicitPrincipal <= 0 && initUsedVal > 0) {
          linePayload.initialUsedBalance = undefined;
        }

        initialDrawdown = {
          id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: initTitle.trim() || trimmedName,
          category: 'installment',
          amount: finalMonthly,
          customMonthlyPayment: initCustomMonthly && customVal > 0 ? true : undefined,
          startMonth: firstPayMonth,
          startDate: firstPay,
          loanDate: initLoanDate || todayKey,
          dueDay: firstPayDay,
          totalInstallments: months,
          initialPaidInstallments: alreadyPaid,
          interestType: lineInterestType,
          interestRate: rateVal,
          principal: roundCurrency(pVal),
          loanLineId: newLineId,
          paidMonths: [],
          note: lineNote.trim() || undefined,
        };
      }
    }

    const depositAssetTarget =
      !editingLine && initialDrawdown && initDepositToCash && initDepositAssetId
        ? initDepositAssetId
        : undefined;
    onSaveLoanLine(linePayload, initialDrawdown, depositAssetTarget);
    setSelectedLineId(newLineId);
    setLineModalOpen(false);
  };

  // Submit: Save Drawdown
  const handleSaveDrawdownSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!drawdownLine) return;
    const trimmed = ddTitle.trim();
    const pVal = parseCurrencyInput(ddPrincipal);
    const months = Math.max(1, Math.round(Number(ddTotalMonths) || 12));
    const alreadyPaid = Math.min(months - 1, Math.max(0, Math.round(Number(ddAlreadyPaid) || 0)));
    const rateVal = ddInterestType === 'zero' ? 0 : Math.max(0, Number(ddInterestRate) || 0);

    if (!trimmed) {
      setDdError(isEn ? 'Please enter a drawdown name.' : 'กรุณาระบุชื่อรายการเบิกผ่อน');
      return;
    }
    if (pVal <= 0) {
      setDdError(isEn ? 'Principal amount must be greater than 0.' : 'ยอดเงินต้นที่เบิกต้องมากกว่า 0 บาท');
      return;
    }

    const firstPay =
      ddFirstPayDate ||
      `${activeMonth}-${String(Math.min(28, Math.max(1, drawdownLine.dueDay))).padStart(2, '0')}`;
    const firstPayMonth = firstPay.slice(0, 7);
    const firstPayDay = Number(firstPay.slice(8, 10)) || drawdownLine.dueDay;
    const calc = calculateLoan(pVal, rateVal, months, ddInterestType);
    const customVal = parseCurrencyInput(ddMonthlyRaw);
    const finalMonthly =
      ddCustomMonthly && customVal > 0 ? roundCurrency(customVal) : calc.monthlyPayment;

    if (
      ddInterestType === 'effective' &&
      rateVal > 0 &&
      finalMonthly <= roundCurrency(pVal * (rateVal / 100 / 12))
    ) {
      setDdError(
        isEn
          ? `Monthly payment must exceed first-month interest (${formatTHB(pVal * (rateVal / 100 / 12))}).`
          : `ค่างวดต่อเดือนต้องมากกว่าดอกเบี้ยเดือนแรก (${formatTHB(pVal * (rateVal / 100 / 12))})`
      );
      return;
    }

    const payload: DebtItem = {
      id: editingDrawdown?.id ?? `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      category: 'installment',
      amount: finalMonthly,
      customMonthlyPayment: ddCustomMonthly && customVal > 0 ? true : undefined,
      startMonth: firstPayMonth,
      startDate: firstPay,
      loanDate: ddLoanDate || todayKey,
      dueDay: firstPayDay,
      totalInstallments: months,
      initialPaidInstallments: alreadyPaid,
      interestType: ddInterestType,
      interestRate: rateVal,
      principal: roundCurrency(pVal),
      loanLineId: drawdownLine.id,
      extraPrepayments: editingDrawdown?.extraPrepayments,
      earlyPayoff: editingDrawdown?.earlyPayoff,
      paidMonths: editingDrawdown?.paidMonths ?? [],
      paidCashRecords: editingDrawdown?.paidCashRecords,
      note: ddNote.trim() || undefined,
    };

    if (
      ddClearInitialUsed &&
      !editingDrawdown &&
      drawdownLine.initialUsedBalance &&
      drawdownLine.initialUsedBalance > 0
    ) {
      const remainingPrior = roundCurrency(
        Math.max(0, drawdownLine.initialUsedBalance - pVal)
      );
      onSaveLoanLine({
        ...drawdownLine,
        initialUsedBalance: remainingPrior > 0 ? remainingPrior : undefined,
      });
    }

    const depositAssetTarget =
      !editingDrawdown && !ddClearInitialUsed && ddDepositToCash && ddDepositAssetId
        ? ddDepositAssetId
        : undefined;
    onSaveDrawdown(payload, depositAssetTarget);
    setSelectedLineId(drawdownLine.id);
    setSelectedScheduleMode(payload.id);
    setDrawdownLine(null);
    setEditingDrawdown(null);
    setDdClearInitialUsed(false);
    setDdDepositToCash(false);
  };

  // Submit: Extra Prepayment
  const handlePrepaySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!prepayItem) return;
    const amt = parseCurrencyInput(prepayAmount);
    if (amt <= 0) {
      setPrepayError(isEn ? 'Enter a prepayment amount > 0.' : 'กรุณาระบุยอดโปะเพิ่มมากกว่า 0 บาท');
      return;
    }
    const dateKey = prepayDate || todayKey;
    onAddExtraPrepayment(prepayItem.id, {
      id: `prepay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: dateKey,
      monthKey: dateKey.slice(0, 7),
      amount: roundCurrency(amt),
      assetId: prepayAssetId || undefined,
      note: prepayNote.trim() || undefined,
    });
    setPrepayItem(null);
  };

  // Submit: Flexible Pay Loan Bill (Full / Partial / Overpay-to-Principal)
  const payLineSummary = useMemo(
    () =>
      payLineTarget
        ? lineSummaries.find((s) => s.line.id === payLineTarget.id) ?? null
        : null,
    [payLineTarget, lineSummaries]
  );

  const payBreakdown = useMemo(() => {
    if (!payLineSummary) return null;
    const entered = roundCurrency(Math.max(0, parseCurrencyInput(payAmountRaw)));
    const due = payLineSummary.thisMonthDue;
    const hasDrawdownsDue = due > 0 && payLineSummary.unpaidDrawdownsThisMonth.length > 0;
    if (hasDrawdownsDue) {
      const installmentPart = roundCurrency(Math.min(entered, due));
      const overpayAmount = roundCurrency(Math.max(0, entered - due));
      const isFull = entered + 0.01 >= due;
      return {
        entered,
        due,
        installmentPart,
        overpayAmount,
        remainingAfterPay: roundCurrency(Math.max(0, due - entered)),
        isFull,
        mode: overpayAmount > 0 ? ('overpay' as const) : isFull ? ('full' as const) : ('partial' as const),
      };
    }
    // No scheduled drawdowns due this month (either already paid or initial balance only)
    const canPrepayActive = payLineSummary.activeDrawdowns.length > 0 && payLineSummary.initialUsed <= 0;
    return {
      entered,
      due: 0,
      installmentPart: canPrepayActive ? 0 : entered,
      overpayAmount: canPrepayActive ? entered : 0,
      remainingAfterPay: 0,
      isFull: true,
      mode: canPrepayActive ? ('overpay' as const) : ('full' as const),
    };
  }, [payLineSummary, payAmountRaw]);

  const handlePayLineSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!payLineTarget || !payLineSummary || !payBreakdown) return;
    if (payBreakdown.entered <= 0) {
      setPayError(isEn ? 'Enter a payment amount > 0.' : 'กรุณาระบุจำนวนเงินที่ชำระมากกว่า 0 บาท');
      return;
    }

    const dueIds = payLineSummary.unpaidDrawdownsThisMonth.map((d) => d.id);
    const fallbackTargetId =
      payOverpayTargetId ||
      payLineSummary.activeDrawdowns[0]?.id ||
      payLineSummary.unpaidDrawdownsThisMonth[0]?.id;

    onPayLoanInstallments(
      {
        id: `lpay-${Date.now()}`,
        loanLineId: payLineTarget.id,
        debtItemIds: payBreakdown.installmentPart > 0 ? dueIds : [],
        monthKey: activeMonth,
        amount: payBreakdown.installmentPart > 0 ? payBreakdown.installmentPart : payBreakdown.entered,
        date: payDate || todayKey,
        assetId: payAssetId || undefined,
        kind: payBreakdown.installmentPart > 0 ? 'installment' : 'prepayment',
        note: payNote.trim() || undefined,
      },
      {
        markDrawdownsPaid: payBreakdown.isFull && dueIds.length > 0,
        overpayTargetItemId: payBreakdown.overpayAmount > 0 ? fallbackTargetId : undefined,
        overpayAmount: payBreakdown.overpayAmount > 0 ? payBreakdown.overpayAmount : 0,
      }
    );
    setPayLineTarget(null);
  };

  // Amortization Panel Computed Data
  const selectedDrawdownItem = useMemo(() => {
    if (!selectedLineSummary || selectedScheduleMode === 'combined') return null;
    return (
      selectedLineSummary.drawdowns.find((d) => d.id === selectedScheduleMode) ??
      selectedLineSummary.drawdowns[0] ??
      null
    );
  }, [selectedLineSummary, selectedScheduleMode]);

  const activeSingleBaseline = useMemo(
    () =>
      selectedDrawdownItem
        ? buildInstallmentAmortization(selectedDrawdownItem, activeMonth, 0)
        : null,
    [selectedDrawdownItem, activeMonth]
  );

  const activeSingleSchedule = useMemo(
    () =>
      selectedDrawdownItem
        ? buildInstallmentAmortization(selectedDrawdownItem, activeMonth, simulatedExtraMonthly)
        : null,
    [selectedDrawdownItem, activeMonth, simulatedExtraMonthly]
  );

  const combinedBaselineRows = useMemo(
    () =>
      selectedLineSummary && selectedScheduleMode === 'combined'
        ? buildCombinedLoanSchedule(
            selectedLineSummary.drawdowns,
            activeMonth,
            0,
            selectedLineSummary.line.dueDay
          )
        : [],
    [selectedLineSummary, selectedScheduleMode, activeMonth]
  );

  const combinedRows = useMemo(
    () =>
      selectedLineSummary && selectedScheduleMode === 'combined'
        ? buildCombinedLoanSchedule(
            selectedLineSummary.drawdowns,
            activeMonth,
            simulatedExtraMonthly,
            selectedLineSummary.line.dueDay
          )
        : [],
    [selectedLineSummary, selectedScheduleMode, activeMonth, simulatedExtraMonthly]
  );

  const simDeltaSummary = useMemo(() => {
    if (simulatedExtraMonthly <= 0) return null;
    if (activeSingleBaseline && activeSingleSchedule) {
      return {
        monthsFaster: Math.max(
          0,
          activeSingleBaseline.totalInstallments - activeSingleSchedule.totalInstallments
        ),
        interestSaved: roundCurrency(
          Math.max(0, activeSingleBaseline.totalInterest - activeSingleSchedule.totalInterest)
        ),
        newPayoffMonth: activeSingleSchedule.payoffMonthKey,
      };
    }
    if (combinedBaselineRows.length > 0 && combinedRows.length > 0) {
      const baseInt = combinedBaselineRows.reduce((s, r) => s + r.interestPart, 0);
      const simInt = combinedRows.reduce((s, r) => s + r.interestPart, 0);
      return {
        monthsFaster: Math.max(0, combinedBaselineRows.length - combinedRows.length),
        interestSaved: roundCurrency(Math.max(0, baseInt - simInt)),
        newPayoffMonth: combinedRows[combinedRows.length - 1]?.monthKey ?? activeMonth,
      };
    }
    return null;
  }, [
    simulatedExtraMonthly,
    activeSingleBaseline,
    activeSingleSchedule,
    combinedBaselineRows,
    combinedRows,
    activeMonth,
  ]);

  const monthNames = isEn ? MONTH_OPTIONS_EN : MONTH_OPTIONS_TH;
  const yearChoices = useMemo(() => buildYearChoices(activeMonth), [activeMonth]);

  return (
    <div className="space-y-5">
      {loanLines.length === 0 ? (
        <section className="glass-panel rounded-[28px] p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-500/12 dark:bg-[#FAF8EC]/12 text-sky-700 dark:text-[#FAF8EC] inline-flex items-center justify-center">
            <Landmark className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {isEn ? 'No installment loan lines yet' : 'ยังไม่มีวงเงินสินเชื่อผ่อน'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-white/55 max-w-md mx-auto leading-relaxed">
            {isEn
              ? 'Add a personal loan or revolving installment credit line with interest rate, borrow date, first payment date, payoff month, full repayment schedule, and extra principal prepayment.'
              : 'เพิ่มวงเงินสินเชื่อผ่อน (ทั้งแบบก้อนเดียวหรือเบิกผ่อนหลายก้อน) พร้อมระบุวันที่กู้ วันที่เริ่มผ่อน ดอกเบี้ย เดือนที่ผ่อนหมด ตารางผ่อนรายงวด และระบบโปะเพิ่มตัดเงินต้นที่เชื่อมกับยอดหนี้รายเดือนอัตโนมัติ'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={openAddLineModal}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {isEn ? 'Add Loan Line' : 'เพิ่มวงเงินสินเชื่อผ่อน'}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Portfolio Summary Strip */}
          <section className="glass-panel rounded-[26px] p-5 sm:p-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-white/55">
                  {isEn ? 'Total Loan Limit' : 'วงเงินสินเชื่อรวม'}
                </div>
                <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white sensitive-value">
                  {formatTHB(portfolioSummary.totalLimit)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-white/45">
                  {loanLines.length} {isEn ? 'loan line(s)' : 'วงเงินสินเชื่อ'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-white/55">
                  {isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือรวม'}
                </div>
                <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                  {formatTHB(portfolioSummary.totalUsed)}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/45">
                  {portfolioSummary.utilizationPct.toFixed(0)}%{' '}
                  {isEn ? 'utilized' : 'ของวงเงินทั้งหมด'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-white/55">
                  {isEn ? 'Available to Draw' : 'วงเงินคงเหลือเบิกได้'}
                </div>
                <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
                  {formatTHB(portfolioSummary.totalAvailable)}
                </div>
                {portfolioSummary.totalInterestSaved > 0 && (
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300 sensitive-value">
                    {isEn ? 'Saved' : 'ประหยัดดอกเบี้ย'} {formatTHB(portfolioSummary.totalInterestSaved)}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-white/55">
                  {isEn ? 'Due This Month' : 'ยอดต้องชำระเดือนนี้'}
                </div>
                <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-amber-700 dark:text-amber-300 sensitive-value">
                  {formatTHB(portfolioSummary.totalThisMonthDue)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-white/45">
                  {formatThaiMonthFull(activeMonth, lang)}
                </div>
              </div>
            </div>
          </section>

          {/* Loan Type Filter Bar (Card-style segmented controls) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...LOAN_TYPES] as const).map((typeKey) => {
              const active = loanTypeFilter === typeKey;
              const count =
                typeKey === 'all'
                  ? lineSummaries.length
                  : lineSummaries.filter((s) => (s.line.loanType ?? 'personal') === typeKey).length;
              if (typeKey !== 'all' && count === 0 && !active) return null;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setLoanTypeFilter(typeKey)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border border-slate-900/10 dark:border-white/10 hover:bg-slate-900/10 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  <span>
                    {typeKey === 'all'
                      ? isEn
                        ? 'All Loans'
                        : 'ทั้งหมด'
                      : getLoanTypeLabel(typeKey, lang)}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Loan Line Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredLineSummaries.map((summary) => {
              const { line } = summary;
              const toneObj =
                LOAN_TONES.find((t) => t.value === line.tone) ?? LOAN_TONES[3];
              const isIvory = line.tone === 'ivory';
              const isSelectedLine = selectedLineSummary?.line.id === line.id;
              const rolloverOn = isLoanRolloverEnabled(line);

              return (
                <article
                  key={line.id}
                  className={`rounded-[28px] p-6 border flex flex-col justify-between gap-5 transition-all ${
                    toneObj.className
                  } ${
                    isSelectedLine
                      ? isIvory
                        ? 'ring-2 ring-sky-600/60 shadow-xl'
                        : 'ring-2 ring-[#FAF8EC]/60 shadow-xl'
                      : 'shadow-lg'
                  }`}
                >
                  {/* Card Header */}
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className={`text-[11px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
                            isIvory ? 'text-[#57564F]' : 'text-white/60'
                          }`}
                        >
                          <span>{getLoanTypeLabel(line.loanType, lang)}</span>
                          {line.lender && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{line.lender}</span>
                            </>
                          )}
                          {line.last4 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">•••• {line.last4}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {getInterestRateLabel(
                              line.defaultInterestType,
                              line.defaultInterestRate,
                              lang
                            )}
                          </span>
                        </div>
                        <h3 className="mt-1 text-lg font-semibold truncate">{line.name}</h3>
                        <div
                          className={`mt-0.5 text-[11px] font-mono tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
                            isIvory ? 'text-[#57564F]' : 'text-white/55'
                          }`}
                        >
                          {line.statementDay && (
                            <>
                              <span>
                                {isEn ? `Stmt day ${line.statementDay}` : `สรุปยอดวันที่ ${line.statementDay}`}
                                {rolloverOn ? (isEn ? ' (Auto-roll)' : ' (ยกยอดอัตโนมัติ)') : ''}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>
                            {isEn ? `Due day ${line.dueDay}` : `ครบกำหนดวันที่ ${line.dueDay}`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditLineModal(line)}
                          aria-label={isEn ? 'Edit loan line' : 'แก้ไขวงเงินสินเชื่อ'}
                          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                            isIvory
                              ? 'text-[#57564F] hover:text-[#181816] hover:bg-[#181816]/10'
                              : 'text-white/60 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingLine(line)}
                          aria-label={isEn ? 'Delete loan line' : 'ลบวงเงินสินเชื่อ'}
                          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                            isIvory
                              ? 'text-[#57564F] hover:text-rose-700 hover:bg-rose-500/15'
                              : 'text-white/60 hover:text-rose-300 hover:bg-rose-500/15'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Utilization Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className={isIvory ? 'text-[#57564F]' : 'text-white/65'}>
                          {isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือ'}{' '}
                          <span className="font-mono tabular-nums font-semibold sensitive-value">
                            {formatTHB(summary.usedPrincipal)}
                          </span>
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            isIvory ? 'text-[#57564F]' : 'text-white/65'
                          }`}
                        >
                          {isEn ? 'Limit' : 'วงเงิน'} {formatTHB(line.creditLimit)}
                        </span>
                      </div>

                      <div
                        className={`h-2 w-full rounded-full overflow-hidden ${
                          isIvory ? 'bg-[#181816]/12' : 'bg-white/15'
                        }`}
                      >
                        <div
                          style={{ width: `${summary.utilizationPct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            summary.utilizationPct >= 85
                              ? 'bg-rose-400'
                              : isIvory
                              ? 'bg-[#181816]'
                              : 'bg-[#FAF8EC]'
                          }`}
                        />
                      </div>

                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
                          isIvory ? 'text-[#57564F]' : 'text-white/55'
                        }`}
                      >
                        <span>
                          {isEn ? 'Available:' : 'คงเหลือเบิกได้:'}{' '}
                          <strong className="sensitive-value">
                            {formatTHB(summary.availableLimit)}
                          </strong>
                        </span>
                        {summary.latestPayoffMonth && (
                          <span>
                            {isEn ? 'Final payoff:' : 'ผ่อนหมดเดือน:'}{' '}
                            <strong>{formatThaiMonthShort(summary.latestPayoffMonth, lang)}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* One-click conversion when line has prior balance but no recurring drawdown yet */}
                    {summary.drawdowns.length === 0 && summary.initialUsed > 0 && (
                      <div
                        className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
                          isIvory ? 'border-[#181816]/12' : 'border-white/10'
                        }`}
                      >
                        <p
                          className={`text-[11px] leading-relaxed ${
                            isIvory ? 'text-[#57564F]' : 'text-white/65'
                          }`}
                        >
                          {isEn
                            ? `Prior balance ${formatTHB(summary.initialUsed)} has no monthly schedule yet.`
                            : `มียอดค้างเดิม ${formatTHB(summary.initialUsed)} ที่ยังไม่สร้างค่างวดผ่อนรายเดือน`}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            openAddDrawdownModal(line, {
                              title: line.name,
                              principal: summary.initialUsed,
                              clearInitialUsed: true,
                            })
                          }
                          className={`px-3 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                            isIvory
                              ? 'bg-[#181816] text-[#FAF8EC] hover:bg-[#181816]/85'
                              : 'bg-[#FAF8EC] text-[#181816] hover:bg-white'
                          }`}
                        >
                          {isEn
                            ? 'Convert to monthly installment'
                            : 'แปลงยอดค้างเป็นรายการผ่อนรายเดือน'}
                        </button>
                      </div>
                    )}

                    {/* Active Drawdowns List inside this Loan Line */}
                    {summary.drawdowns.length > 0 && (
                      <div
                        className={`pt-3 border-t space-y-2 ${
                          isIvory ? 'border-[#181816]/12' : 'border-white/10'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between text-[11px] ${
                            isIvory ? 'text-[#57564F]' : 'text-white/55'
                          }`}
                        >
                          <span>
                            {isEn
                              ? `Drawdowns (${summary.drawdowns.length})`
                              : `รายการเบิกผ่อนในวงเงินนี้ (${summary.drawdowns.length} ก้อน)`}
                          </span>
                          {summary.totalExtraPrepaid > 0 && (
                            <span
                              className={`font-mono tabular-nums ${
                                isIvory ? 'text-emerald-800' : 'text-emerald-300'
                              }`}
                            >
                              {isEn ? 'Prepaid:' : 'โปะเพิ่มแล้ว:'}{' '}
                              {formatTHB(summary.totalExtraPrepaid)}
                            </span>
                          )}
                        </div>

                        <div className="space-y-2">
                          {summary.drawdowns.map((dd) => {
                            const sched = buildInstallmentAmortization(dd, activeMonth);
                            const isActiveSelection =
                              isSelectedLine && selectedScheduleMode === dd.id;
                            return (
                              <div
                                key={dd.id}
                                className={`rounded-2xl p-3 border transition-colors ${
                                  isActiveSelection
                                    ? isIvory
                                      ? 'bg-[#181816]/10 border-[#181816]/25'
                                      : 'bg-white/12 border-white/25'
                                    : isIvory
                                    ? 'bg-[#181816]/[0.04] border-[#181816]/10'
                                    : 'bg-white/[0.04] border-white/10'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedLineId(line.id);
                                      setSelectedScheduleMode(dd.id);
                                    }}
                                    className="text-left min-w-0 flex-1 cursor-pointer"
                                  >
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-semibold truncate">
                                        {dd.name}
                                      </span>
                                      {sched.isCompleted && (
                                        <span
                                          className={`text-[10px] font-medium ${
                                            isIvory ? 'text-emerald-800' : 'text-emerald-300'
                                          }`}
                                        >
                                          · {isEn ? 'Paid Off' : 'ปิดยอดแล้ว'}
                                        </span>
                                      )}
                                      {sched.monthsSaved > 0 && !sched.isCompleted && (
                                        <span
                                          className={`text-[10px] font-medium ${
                                            isIvory ? 'text-emerald-800' : 'text-emerald-300'
                                          }`}
                                        >
                                          ·{' '}
                                          {isEn
                                            ? `${sched.monthsSaved}m faster`
                                            : `ไวขึ้น ${sched.monthsSaved} เดือน`}
                                        </span>
                                      )}
                                    </div>
                                    <div
                                      className={`mt-0.5 text-[11px] font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
                                        isIvory ? 'text-[#57564F]' : 'text-white/55'
                                      }`}
                                    >
                                      {dd.loanDate && (
                                        <span>
                                          {isEn ? 'Loan' : 'กู้'} {formatDateDisplay(dd.loanDate, lang)}
                                        </span>
                                      )}
                                      <span>
                                        {isEn ? 'Start' : 'เริ่มผ่อน'}{' '}
                                        {formatDateDisplay(sched.firstPaymentDate, lang)}
                                      </span>
                                      <span>
                                        → {formatThaiMonthShort(sched.payoffMonthKey, lang)}
                                      </span>
                                    </div>
                                  </button>

                                  <div className="text-right shrink-0">
                                    <div className="font-mono tabular-nums text-xs font-semibold sensitive-value">
                                      {formatTHB(dd.amount)}
                                      <span className="text-[10px] font-normal opacity-65">
                                        /{isEn ? 'mo' : 'ด.'}
                                      </span>
                                    </div>
                                    <div
                                      className={`text-[10px] font-mono tabular-nums sensitive-value ${
                                        isIvory ? 'text-[#57564F]' : 'text-white/55'
                                      }`}
                                    >
                                      {isEn ? 'Rem:' : 'ต้นเหลือ:'} {formatTHB(sched.remainingPrincipal)}
                                    </div>
                                  </div>
                                </div>

                                <div className="mt-2 pt-2 border-t border-current/10 flex flex-wrap items-center justify-between gap-1.5">
                                  <span
                                    className={`text-[10px] font-mono tabular-nums ${
                                      isIvory ? 'text-[#57564F]' : 'text-white/55'
                                    }`}
                                  >
                                    {sched.paidCount}/{sched.totalInstallments}{' '}
                                    {isEn ? 'mos' : 'งวด'} ·{' '}
                                    {getInterestRateLabel(sched.interestType, sched.annualRate, lang)}
                                  </span>

                                  <div className="flex items-center gap-1">
                                    {!sched.isCompleted && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => openPrepayModal(dd)}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                                            isIvory
                                              ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                                              : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 hover:bg-emerald-400/30'
                                          }`}
                                        >
                                          <TrendingDown className="w-3 h-3" aria-hidden="true" />
                                          {isEn ? 'Prepay' : '+ โปะเพิ่ม'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onOpenEarlyPayoff(dd)}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                                            isIvory
                                              ? 'bg-[#181816]/12 text-[#181816] hover:bg-[#181816]/20'
                                              : 'bg-white/10 text-white/85 hover:bg-white/20'
                                          }`}
                                        >
                                          <Scissors className="w-3 h-3" aria-hidden="true" />
                                          {isEn ? 'Close' : 'ปิดยอด'}
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openEditDrawdownModal(line, dd)}
                                      aria-label={isEn ? 'Edit drawdown' : 'แก้ไขรายการผ่อน'}
                                      className="p-1 rounded-full opacity-70 hover:opacity-100 cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteDrawdown(dd.id)}
                                      aria-label={isEn ? 'Delete drawdown' : 'ลบรายการผ่อน'}
                                      className="p-1 rounded-full opacity-70 hover:opacity-100 hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div
                    className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
                      isIvory ? 'border-[#181816]/12' : 'border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className={isIvory ? 'text-[#57564F]' : 'text-white/60'}>
                        {isEn ? 'Due this mo:' : 'จ่ายเดือนนี้:'}{' '}
                      </span>
                      <span className="font-mono tabular-nums font-semibold sensitive-value">
                        {formatTHB(summary.thisMonthDue)}
                      </span>
                      {summary.thisMonthPaid > 0 && (
                        <span
                          className={`ml-1.5 text-[10px] font-mono ${
                            isIvory ? 'text-emerald-800' : 'text-emerald-300'
                          }`}
                        >
                          ({isEn ? 'Paid' : 'จ่ายแล้ว'} {formatTHB(summary.thisMonthPaid)})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {(summary.thisMonthDue > 0 || summary.usedPrincipal > 0) && (
                        <button
                          type="button"
                          onClick={() => openPayLineModal(line)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                            isIvory
                              ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                              : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 hover:bg-emerald-400/30'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          {isEn ? 'Pay Bill' : 'ชำระบิล'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLineId(line.id);
                          setSelectedScheduleMode(
                            summary.drawdowns.length > 1
                              ? 'combined'
                              : summary.drawdowns[0]?.id ?? 'combined'
                          );
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                          isIvory
                            ? 'bg-[#181816]/10 text-[#181816] hover:bg-[#181816]/18'
                            : 'bg-white/10 text-white hover:bg-white/18'
                        }`}
                      >
                        <CalendarClock className="w-3 h-3" aria-hidden="true" />
                        {isEn ? 'Schedule' : 'ตารางผ่อน'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openAddDrawdownModal(line)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                          isIvory
                            ? 'bg-[#181816] text-[#FAF8EC] hover:bg-[#2B2A27]'
                            : 'bg-[#FAF8EC] text-[#181816] hover:bg-white'
                        }`}
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        {isEn ? 'Draw Cash' : 'เบิกวงเงิน'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Full Amortization Schedule & Live Prepayment Simulator Panel */}
          {selectedLineSummary && selectedLineSummary.drawdowns.length > 0 && (
            <section className="glass-panel rounded-[28px] p-5 sm:p-6 space-y-5">
              {/* Top Header + Drawdown Switcher */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-900/10 dark:border-white/10">
                <div>
                  <div className="text-xs text-slate-500 dark:text-white/55 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>{selectedLineSummary.line.name}</span>
                  </div>
                  <h3 className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white">
                    {isEn
                      ? 'Repayment Schedule & Prepayment Simulator'
                      : 'ตารางผ่อนชำระรายงวด & จำลองโปะเพิ่ม'}
                  </h3>
                </div>

                {/* Switch between Combined or Per-Drawdown */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedLineSummary.drawdowns.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSelectedScheduleMode('combined')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                        selectedScheduleMode === 'combined'
                          ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                          : 'bg-slate-900/[0.06] dark:bg-white/[0.07] text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {isEn
                        ? `All Combined (${selectedLineSummary.drawdowns.length})`
                        : `รวมทุกก้อน (${selectedLineSummary.drawdowns.length})`}
                    </button>
                  )}
                  {selectedLineSummary.drawdowns.map((dd) => (
                    <button
                      key={dd.id}
                      type="button"
                      onClick={() => setSelectedScheduleMode(dd.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                        selectedScheduleMode === dd.id
                          ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                          : 'bg-slate-900/[0.06] dark:bg-white/[0.07] text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {dd.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Monthly Extra Prepayment Simulator Strip */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'Live Monthly Extra Prepayment Simulator'
                          : 'จำลองโปะเพิ่มรายเดือน (ค่างวดเท่าเดิม แต่งวดสั้นลง)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-white/55 mt-0.5">
                      {isEn
                        ? 'Preview how paying extra principal every month shortens your payoff date without modifying saved data.'
                        : 'ทดลองใส่ยอดโปะเพิ่มต่อเดือนเพื่อดูว่าจะปิดหนี้ไวขึ้นกี่เดือนและประหยัดดอกเบี้ยเท่าไร (ไม่กระทบข้อมูลจริง)'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[0, 1000, 3000, 5000].map((preset) => {
                      const active = simulatedExtraMonthly === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSimExtraRaw(preset === 0 ? '' : String(preset))}
                          className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-emerald-600 dark:bg-emerald-400 text-white dark:text-[#121210] font-semibold'
                              : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-700 dark:text-white/75 hover:bg-slate-900/12 dark:hover:bg-white/15'
                          }`}
                        >
                          {preset === 0
                            ? isEn
                              ? 'Off'
                              : 'ปกติ'
                            : `+${formatNumber(preset)}฿`}
                        </button>
                      );
                    })}
                    <div className="relative w-28">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-white/45 font-mono">
                        +฿
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={simExtraRaw}
                        onChange={(e) => setSimExtraRaw(sanitizeDecimalInput(e.target.value))}
                        placeholder="0"
                        aria-label={isEn ? 'Simulated extra monthly prepayment' : 'ยอดจำลองโปะเพิ่มต่อเดือน'}
                        className="w-full pl-8 pr-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-full focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {simDeltaSummary && (
                  <div className="pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <span className="font-medium">
                      {isEn
                        ? `Prepaying +${formatTHB(simulatedExtraMonthly)}/mo finishes ${simDeltaSummary.monthsFaster} month(s) faster`
                        : `หากโปะเพิ่ม +${formatTHB(simulatedExtraMonthly)}/เดือน จะหมดไวขึ้น ${simDeltaSummary.monthsFaster} เดือน`}
                    </span>
                    <span className="font-mono tabular-nums font-semibold sensitive-value">
                      {isEn ? 'New payoff:' : 'หมดเดือนใหม่:'}{' '}
                      {formatThaiMonthShort(simDeltaSummary.newPayoffMonth, lang)} ·{' '}
                      {isEn ? 'Saves' : 'ประหยัดดอกเบี้ย'}{' '}
                      {formatTHB(simDeltaSummary.interestSaved)}
                    </span>
                  </div>
                )}
              </div>

              {/* Single Drawdown 4-KPI Strip + Real Prepayment History */}
              {activeSingleSchedule && selectedDrawdownItem && (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
                      <div className="text-[11px] text-slate-500 dark:text-white/55">
                        {isEn ? 'Original Principal' : 'เงินต้นตั้งต้น'}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white sensitive-value">
                        {formatTHB(activeSingleSchedule.originalPrincipal)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-white/45 truncate">
                        {activeSingleSchedule.loanDate
                          ? `${isEn ? 'Borrowed' : 'วันที่กู้'} ${formatDateDisplay(activeSingleSchedule.loanDate, lang)}`
                          : getInterestRateLabel(
                              activeSingleSchedule.interestType,
                              activeSingleSchedule.annualRate,
                              lang
                            )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
                      <div className="text-[11px] text-slate-500 dark:text-white/55">
                        {isEn ? 'Principal Paid' : 'ตัดเงินต้นไปแล้ว'}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
                        {formatTHB(activeSingleSchedule.principalPaidToDate)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/50">
                        {activeSingleSchedule.paidCount}/{activeSingleSchedule.totalInstallments}{' '}
                        {isEn ? 'mos' : 'งวด'}
                        {activeSingleSchedule.totalExtraPrepaid > 0
                          ? ` · ${isEn ? 'Prepaid' : 'โปะ'} ${formatTHB(activeSingleSchedule.totalExtraPrepaid)}`
                          : ''}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
                      <div className="text-[11px] text-slate-500 dark:text-white/55">
                        {isEn ? 'Remaining Principal' : 'เงินต้นคงเหลือ'}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                        {formatTHB(activeSingleSchedule.remainingPrincipal)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/50 sensitive-value">
                        {isEn ? '+ Int. left:' : '+ ดอกเบี้ยคงเหลือ:'}{' '}
                        {formatTHB(activeSingleSchedule.remainingInterest)}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
                      <div className="text-[11px] text-slate-500 dark:text-white/55">
                        {isEn ? 'Final Payoff Date' : 'วันและเดือนสุดท้ายที่ผ่อนหมด'}
                      </div>
                      <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                        {formatThaiMonthShort(activeSingleSchedule.payoffMonthKey, lang)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/50">
                        {formatDateDisplay(activeSingleSchedule.payoffDate, lang)}
                        {activeSingleSchedule.monthsSaved > 0 && (
                          <span className="ml-1 text-emerald-700 dark:text-emerald-300 font-medium">
                            (-{activeSingleSchedule.monthsSaved} {isEn ? 'mo' : 'ด.'})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Recorded Real Prepayments List */}
                  {selectedDrawdownItem.extraPrepayments &&
                    selectedDrawdownItem.extraPrepayments.length > 0 && (
                      <div className="rounded-2xl bg-emerald-500/[0.08] border border-emerald-600/20 dark:border-emerald-400/20 p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-200">
                          <span>
                            {isEn
                              ? `Recorded Extra Prepayments (${selectedDrawdownItem.extraPrepayments.length})`
                              : `ประวัติการโปะเพิ่มจริง (${selectedDrawdownItem.extraPrepayments.length} ครั้ง)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => openPrepayModal(selectedDrawdownItem)}
                            className="text-[11px] font-semibold underline underline-offset-2 cursor-pointer"
                          >
                            {isEn ? '+ Add Prepayment' : '+ บันทึกโปะเพิ่ม'}
                          </button>
                        </div>
                        <div className="divide-y divide-emerald-600/15 dark:divide-emerald-400/15">
                          {selectedDrawdownItem.extraPrepayments.map((prep) => {
                            const accName = prep.assetId
                              ? assets.find((a) => a.id === prep.assetId)?.name
                              : undefined;
                            return (
                              <div
                                key={prep.id}
                                className="py-1.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-mono tabular-nums text-slate-900 dark:text-white font-medium">
                                    {formatDateDisplay(prep.date, lang)}
                                  </span>
                                  {accName && (
                                    <span className="text-slate-600 dark:text-white/60">
                                      {' '}
                                      · {accName}
                                    </span>
                                  )}
                                  {prep.note && (
                                    <span className="text-slate-500 dark:text-white/50">
                                      {' '}
                                      · {prep.note}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
                                    +{formatTHB(prep.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onDeleteExtraPrepayment(selectedDrawdownItem.id, prep.id)
                                    }
                                    aria-label={isEn ? 'Remove prepayment' : 'ลบรายการโปะเพิ่ม'}
                                    className="p-1 rounded-full text-slate-500 hover:text-rose-600 dark:text-white/50 dark:hover:text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                </>
              )}

              {/* Table Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.07] border border-slate-900/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setTableFilter('all')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                      tableFilter === 'all'
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                        : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {isEn ? 'All Installments' : 'ทุกงวด'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableFilter('remaining')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                      tableFilter === 'remaining'
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                        : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {isEn ? 'Remaining Only' : 'เฉพาะงวดที่เหลือ'}
                  </button>
                </div>

                {selectedDrawdownItem && !activeSingleSchedule?.isCompleted && (
                  <button
                    type="button"
                    onClick={() => openPrepayModal(selectedDrawdownItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-emerald-600 dark:bg-emerald-400 text-white dark:text-[#121210] hover:bg-emerald-700 dark:hover:bg-emerald-300 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                    {isEn ? 'Record Extra Prepayment' : '+ บันทึกโปะเพิ่มตัดต้น'}
                  </button>
                )}
              </div>

              {/* Amortization Data Grid */}
              <div className="overflow-x-auto rounded-2xl border border-slate-900/10 dark:border-white/10">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900/[0.04] dark:bg-white/[0.04] text-slate-600 dark:text-white/55 border-b border-slate-900/10 dark:border-white/10">
                      <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                        {isEn ? '#' : 'งวด'}
                      </th>
                      <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                        {isEn ? 'Payment Date' : 'วันครบกำหนดจ่าย'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Payment' : 'ค่างวด'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Extra Prepay' : 'โปะเพิ่ม'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Principal' : 'ตัดเงินต้น'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Interest' : 'ดอกเบี้ย'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Balance Left' : 'เงินต้นคงเหลือ'}
                      </th>
                      <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {isEn ? 'Status' : 'สถานะ'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {selectedScheduleMode === 'combined'
                      ? combinedRows
                          .filter((r) => (tableFilter === 'remaining' ? r.status !== 'paid' : true))
                          .map((row, idx) => (
                            <tr
                              key={row.monthKey}
                              className={
                                row.status === 'current'
                                  ? 'bg-sky-500/[0.08] dark:bg-[#FAF8EC]/[0.07]'
                                  : 'hover:bg-slate-900/[0.025] dark:hover:bg-white/[0.025]'
                              }
                            >
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-white/55">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                                {formatDateDisplay(row.paymentDate, lang)}
                                <span className="ml-1.5 text-[10px] text-slate-500 dark:text-white/45">
                                  ({row.activeLoanCount} {isEn ? 'loans' : 'ก้อน'})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white sensitive-value whitespace-nowrap">
                                {formatTHB(row.payment)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 sensitive-value whitespace-nowrap">
                                {row.extraPrepayment > 0 ? `+${formatTHB(row.extraPrepayment)}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300 sensitive-value whitespace-nowrap">
                                {formatTHB(row.principalPart)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300 sensitive-value whitespace-nowrap">
                                {formatTHB(row.interestPart)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-white/80 sensitive-value whitespace-nowrap">
                                {formatTHB(row.remainingPrincipal)}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {row.status === 'paid' ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    {isEn ? 'Paid' : 'จ่ายแล้ว'}
                                  </span>
                                ) : row.status === 'current' ? (
                                  <span className="text-sky-700 dark:text-[#FAF8EC] font-semibold">
                                    {isEn ? 'Current' : 'งวดปัจจุบัน'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-slate-400 dark:text-white/40">
                                    <Circle className="w-3 h-3" aria-hidden="true" />
                                    {isEn ? 'Upcoming' : 'รอชำระ'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                      : (activeSingleSchedule?.rows ?? [])
                          .filter((r) => (tableFilter === 'remaining' ? r.status !== 'paid' : true))
                          .map((row) => (
                            <tr
                              key={`${row.installmentNumber}-${row.monthKey}`}
                              className={
                                row.isEarlyPayoffRow
                                  ? 'bg-emerald-500/[0.1]'
                                  : row.status === 'current'
                                  ? 'bg-sky-500/[0.08] dark:bg-[#FAF8EC]/[0.07]'
                                  : 'hover:bg-slate-900/[0.025] dark:hover:bg-white/[0.025]'
                              }
                            >
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-white/55">
                                {row.installmentNumber}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                                {formatDateDisplay(row.paymentDate, lang)}
                                {row.isEarlyPayoffRow && (
                                  <span className="ml-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                    ({isEn ? 'Early Close' : 'ปิดยอดตัดจบ'})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white sensitive-value whitespace-nowrap">
                                {formatTHB(row.payment)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 sensitive-value whitespace-nowrap">
                                {row.extraPrepayment > 0 ? `+${formatTHB(row.extraPrepayment)}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300 sensitive-value whitespace-nowrap">
                                {formatTHB(row.principalPart)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300 sensitive-value whitespace-nowrap">
                                {formatTHB(row.interestPart)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-white/80 sensitive-value whitespace-nowrap">
                                {formatTHB(row.remainingPrincipal)}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {row.status === 'paid' ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    {isEn ? 'Paid' : 'จ่ายแล้ว'}
                                  </span>
                                ) : row.status === 'current' ? (
                                  <span className="text-sky-700 dark:text-[#FAF8EC] font-semibold">
                                    {isEn ? 'Current' : 'งวดปัจจุบัน'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-slate-400 dark:text-white/40">
                                    <Circle className="w-3 h-3" aria-hidden="true" />
                                    {isEn ? 'Upcoming' : 'รอชำระ'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* ==================== MODAL 1: ADD / EDIT LOAN LINE ==================== */}
      {lineModalOpen && (
        <ModalPortal onClose={() => setLineModalOpen(false)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
            <div className="glass-window rounded-[28px] w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
              <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {editingLine
                    ? isEn
                      ? 'Edit Loan Line'
                      : 'แก้ไขวงเงินสินเชื่อผ่อน'
                    : isEn
                    ? 'Add Installment Loan Line'
                    : 'เพิ่มวงเงินสินเชื่อผ่อน'}
                </h2>
                <button
                  type="button"
                  onClick={() => setLineModalOpen(false)}
                  className="w-8 h-8 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveLineSubmit} className="p-6 space-y-4">
                {lineError && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-500/25 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
                    {lineError}
                  </div>
                )}

                {/* Loan Type Selector */}
                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Loan Type' : 'ประเภทสินเชื่อ'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {LOAN_TYPES.map((lt) => (
                      <button
                        key={lt}
                        type="button"
                        onClick={() => {
                          setLineType(lt);
                          if (
                            !editingLine &&
                            !initPrincipalTouched &&
                            lt !== 'revolving' &&
                            !initPrincipal &&
                            lineLimit
                          ) {
                            setInitPrincipal(lineLimit);
                          }
                        }}
                        className={`px-2.5 py-2 text-[11px] font-medium rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                          lineType === lt
                            ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC]'
                            : 'bg-white/70 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12'
                        }`}
                      >
                        {getLoanTypeLabel(lt, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <label className="block sm:col-span-2">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Loan Line Name' : 'ชื่อวงเงินสินเชื่อ'}
                    </span>
                    <input
                      type="text"
                      value={lineName}
                      onChange={(e) => setLineName(e.target.value)}
                      placeholder={isEn ? 'e.g. Personal Loan KBank' : 'เช่น สินเชื่อส่วนบุคคล / ผ่อนเงินสด'}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Last 4 Digits' : 'เลขท้าย 4 หลัก'}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={lineLast4}
                      onChange={(e) => setLineLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4821"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Bank / Lender (optional)' : 'ธนาคาร / ผู้ให้บริการ (ไม่บังคับ)'}
                    </span>
                    <input
                      type="text"
                      value={lineLender}
                      onChange={(e) => setLineLender(e.target.value)}
                      placeholder={isEn ? 'e.g. SCB / KTC PROUD' : 'เช่น SCB / กสิกร / เงินทันเด้อ'}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Approved Credit Limit (THB)' : 'วงเงินสินเชื่ออนุมัติ (บาท)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={lineLimit}
                      onChange={(e) => {
                        const sanitized = sanitizeDecimalInput(e.target.value);
                        setLineLimit(sanitized);
                        if (!editingLine && !initPrincipalTouched && lineType !== 'revolving') {
                          setInitPrincipal(sanitized);
                        }
                      }}
                      placeholder="100,000"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                </div>

                {/* Statement Day, Due Day, Existing Balance & Auto-Rollover Toggle */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Statement Day (1-31)' : 'วันสรุปยอด (1-31)'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={lineStatementDay}
                      onChange={(e) => {
                        const nextStmt = e.target.value;
                        setLineStatementDay(nextStmt);
                        if (!editingLine) {
                          syncInitBillingDates(
                            nextStmt,
                            lineDueDay,
                            lineRolloverAfterStatement,
                            initLoanDate,
                            initTotalMonths,
                            initAlreadyPaid
                          );
                        }
                      }}
                      placeholder="15"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Due Day (1-31)' : 'วันครบกำหนดจ่าย'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={lineDueDay}
                      onChange={(e) => {
                        const nextDue = e.target.value;
                        setLineDueDay(nextDue);
                        if (!editingLine) {
                          syncInitBillingDates(
                            lineStatementDay,
                            nextDue,
                            lineRolloverAfterStatement,
                            initLoanDate,
                            initTotalMonths,
                            initAlreadyPaid
                          );
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Prior Balance (optional)' : 'ยอดใช้ค้างเดิม (ไม่บังคับ)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={lineInitialUsed}
                      onChange={(e) => setLineInitialUsed(sanitizeDecimalInput(e.target.value))}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-900 dark:text-white">
                      {isEn
                        ? 'Auto-rollover after statement day (Off = start in borrow month)'
                        : 'ยกยอดเบิกไปรอบบิลถัดไปเมื่อเลยวันสรุปยอด (ปิด = เริ่มผ่อนเดือนที่กู้ทันที)'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-white/50">
                      {isEn
                        ? 'Off by default so the first bill appears in the borrow month immediately. Turn on for card-style cutoff rollover.'
                        : 'ค่าเริ่มต้นปิดไว้เพื่อให้ขึ้นบิลผ่อนทันทีตั้งแต่เดือนที่กู้ เปิดได้หากวงเงินนี้ตัดรอบแบบบัตรเครดิต'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={lineRolloverAfterStatement}
                    onChange={(e) => {
                      const nextRoll = e.target.checked;
                      setLineRolloverAfterStatement(nextRoll);
                      if (!editingLine) {
                        syncInitBillingDates(
                          lineStatementDay,
                          lineDueDay,
                          nextRoll,
                          initLoanDate,
                          initTotalMonths,
                          initAlreadyPaid
                        );
                      }
                    }}
                    className="w-4 h-4 accent-sky-600 shrink-0"
                  />
                </label>

                {/* Default Interest Type & Rate */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Interest Calculation' : 'วิธีคิดดอกเบี้ย'}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {INTEREST_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setLineInterestType(opt.value);
                            if (opt.value === 'zero') setLineInterestRate('0');
                            else if (Number(lineInterestRate) === 0) setLineInterestRate('18');
                          }}
                          className={`px-2 py-2 text-[11px] font-medium rounded-xl border transition-colors cursor-pointer ${
                            lineInterestType === opt.value
                              ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC]'
                              : 'bg-white/70 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12'
                          }`}
                        >
                          {isEn ? opt.labelEn : opt.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Interest (% / yr)' : 'ดอกเบี้ย (%/ปี)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={lineInterestType === 'zero'}
                      value={lineInterestType === 'zero' ? '0' : lineInterestRate}
                      onChange={(e) => setLineInterestRate(sanitizeDecimalInput(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl disabled:opacity-45 focus:outline-none focus:border-sky-500"
                    />
                  </label>
                </div>

                {/* Card Tone */}
                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Card Style' : 'โทนสีการ์ดวงเงิน'}
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {LOAN_TONES.map((tOpt) => (
                      <button
                        key={tOpt.value}
                        type="button"
                        onClick={() => setLineTone(tOpt.value)}
                        className={`px-3 py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                          lineTone === tOpt.value
                            ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC]'
                            : 'bg-white/70 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12'
                        }`}
                      >
                        {isEn ? tOpt.labelEn : tOpt.labelTh}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Instant First Drawdown (New Line only) */}
                {!editingLine && (
                  <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {isEn
                            ? 'Record initial loan drawdown now'
                            : 'บันทึกยอดกู้ / ผ่อนก้อนแรกพร้อมตารางทันที'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-white/50">
                          {isEn
                            ? 'You can also add more drawdowns later inside this limit.'
                            : 'สามารถกดเบิกผ่อนเพิ่มหลายก้อนในวงเงินนี้ได้ภายหลังเช่นกัน'}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={createInitialDrawdown}
                        onChange={(e) => setCreateInitialDrawdown(e.target.checked)}
                        className="w-4 h-4 accent-sky-600"
                      />
                    </label>

                    {createInitialDrawdown && (
                      <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-900/10 dark:border-white/10 p-4 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs text-slate-600 dark:text-white/65">
                                {isEn ? 'Drawdown Principal (THB)' : 'ยอดเงินต้นที่กู้ก้อนแรก (บาท)'}
                              </span>
                              <div className="flex items-center gap-2">
                                {parseCurrencyInput(lineLimit) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInitPrincipalTouched(true);
                                      setInitPrincipal(lineLimit);
                                    }}
                                    className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer whitespace-nowrap"
                                  >
                                    {isEn ? 'Full limit' : 'ใช้เต็มวงเงิน'}
                                  </button>
                                )}
                                {parseCurrencyInput(lineInitialUsed) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInitPrincipalTouched(true);
                                      setInitPrincipal(lineInitialUsed);
                                    }}
                                    className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer whitespace-nowrap"
                                  >
                                    {isEn ? 'Prior bal.' : 'ใช้ยอดค้างเดิม'}
                                  </button>
                                )}
                              </div>
                            </div>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={initPrincipal}
                              onChange={(e) => {
                                setInitPrincipalTouched(true);
                                setInitPrincipal(sanitizeDecimalInput(e.target.value));
                              }}
                              placeholder={lineInitialUsed || lineLimit || '50,000'}
                              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-xl focus:outline-none focus:border-sky-500"
                            />
                          </label>
                          <label className="block">
                            <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                              {isEn ? 'Drawdown Label (optional)' : 'ชื่อก้อนผ่อน (ไม่บังคับ)'}
                            </span>
                            <input
                              type="text"
                              value={initTitle}
                              onChange={(e) => setInitTitle(e.target.value)}
                              placeholder={isEn ? 'Defaults to loan name' : 'เว้นว่างจะใช้ชื่อวงเงิน'}
                              className="w-full px-3 py-2 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-xl focus:outline-none focus:border-sky-500"
                            />
                          </label>
                        </div>

                        {/* Loan Date & First Payment Date */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                              {isEn ? 'Loan Date (Borrow Date)' : 'วันที่กู้เงิน'}
                            </span>
                            <ThaiDatePicker
                              value={initLoanDate}
                              onChange={(d) => {
                                if (!d) return;
                                setInitLoanDate(d);
                                const stmtNum = Number(lineStatementDay);
                                const dueNum = Math.min(31, Math.max(1, Math.round(Number(lineDueDay) || 25)));
                                const billing = resolveLoanDrawdownBilling(
                                  {
                                    statementDay: stmtNum >= 1 && stmtNum <= 31 ? Math.round(stmtNum) : undefined,
                                    dueDay: dueNum,
                                    rolloverAfterStatement: lineRolloverAfterStatement,
                                  },
                                  d
                                );
                                setInitFirstPayDate(billing.firstPaymentDate);
                                const term = Math.max(1, Math.round(Number(initTotalMonths) || 12));
                                const paid = Math.max(0, Math.round(Number(initAlreadyPaid) || 0));
                                setInitEndMonth(computeEndMonthFromStartAndTerm(billing.dueMonth, term, paid));
                              }}
                              lang={lang}
                              allowClear={false}
                            />
                          </div>
                          <div>
                            <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                              {isEn ? 'First Payment Date' : 'วันที่เริ่มผ่อนงวดแรก'}
                            </span>
                            <ThaiDatePicker
                              value={initFirstPayDate}
                              onChange={(d) => {
                                if (!d) return;
                                setInitFirstPayDate(d);
                                const m = d.slice(0, 7);
                                const day = Number(d.slice(8, 10)) || 25;
                                setLineDueDay(String(day));
                                const term = Math.max(1, Math.round(Number(initTotalMonths) || 12));
                                const paid = Math.max(0, Math.round(Number(initAlreadyPaid) || 0));
                                setInitEndMonth(computeEndMonthFromStartAndTerm(m, term, paid));
                              }}
                              lang={lang}
                              allowClear={false}
                            />
                          </div>
                        </div>

                        {initBillingInfo.rolledOver && (
                          <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                            {isEn
                              ? `Loan date is after statement day ${initBillingInfo.clampedStatementDay} — first installment auto-rolled to ${formatThaiMonthShort(initBillingInfo.dueMonth, lang)}.`
                              : `วันที่กู้เลยวันสรุปยอดวันที่ ${initBillingInfo.clampedStatementDay} — ยกงวดแรกไปเริ่ม ${formatThaiMonthShort(initBillingInfo.dueMonth, lang)} อัตโนมัติ`}
                          </div>
                        )}

                        {/* Payoff Month <-> Total Installments 2-way Sync */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                              {isEn ? 'Final Payoff Month' : 'เดือนสุดท้ายที่จะผ่อนหมด'}
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={Number(initEndMonth.slice(5, 7)) || 1}
                                onChange={(e) => {
                                  const y = initEndMonth.slice(0, 4);
                                  const nextEnd = `${y}-${String(Number(e.target.value)).padStart(2, '0')}`;
                                  setInitEndMonth(nextEnd);
                                  const firstMo = initFirstPayDate.slice(0, 7);
                                  const paid = Math.max(0, Math.round(Number(initAlreadyPaid) || 0));
                                  setInitTotalMonths(
                                    String(computeTotalTermFromStartAndEnd(firstMo, nextEnd, paid))
                                  );
                                }}
                                className="px-2.5 py-2 text-xs text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-xl"
                              >
                                {monthNames.map((mName, idx) => (
                                  <option
                                    key={mName}
                                    value={idx + 1}
                                    className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                                  >
                                    {mName}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={Number(initEndMonth.slice(0, 4)) || 2026}
                                onChange={(e) => {
                                  const mo = initEndMonth.slice(5, 7);
                                  const nextEnd = `${e.target.value}-${mo}`;
                                  setInitEndMonth(nextEnd);
                                  const firstMo = initFirstPayDate.slice(0, 7);
                                  const paid = Math.max(0, Math.round(Number(initAlreadyPaid) || 0));
                                  setInitTotalMonths(
                                    String(computeTotalTermFromStartAndEnd(firstMo, nextEnd, paid))
                                  );
                                }}
                                className="px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-xl"
                              >
                                {yearChoices.map((y) => (
                                  <option
                                    key={y}
                                    value={y}
                                    className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                                  >
                                    {isEn ? y : y + 543}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <label className="block">
                            <span className="block text-xs text-slate-600 dark:text-white/65 mb-1">
                              {isEn ? 'Installments' : 'จำนวนงวด (เดือน)'}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={360}
                              value={initTotalMonths}
                              onChange={(e) => {
                                setInitTotalMonths(e.target.value);
                                const term = Math.max(1, Math.round(Number(e.target.value) || 1));
                                const paid = Math.max(0, Math.round(Number(initAlreadyPaid) || 0));
                                setInitEndMonth(
                                  computeEndMonthFromStartAndTerm(
                                    initFirstPayDate.slice(0, 7),
                                    term,
                                    paid
                                  )
                                );
                              }}
                              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-xl"
                            />
                          </label>
                        </div>

                        {/* Monthly Payment Calculator (Always Visible · Auto + Editable Override) */}
                        <div className="rounded-xl bg-sky-500/[0.08] dark:bg-[#FAF8EC]/[0.07] border border-sky-500/20 dark:border-[#FAF8EC]/20 p-3.5 space-y-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-slate-800 dark:text-white">
                              {isEn
                                ? 'Monthly Installment (Auto · Editable)'
                                : 'ยอดผ่อนรายเดือน (คำนวณอัตโนมัติ · แก้ไขให้ตรงบิลจริงได้)'}
                            </span>
                            {initPreview && initCustomMonthly && (
                              <button
                                type="button"
                                onClick={() => {
                                  setInitCustomMonthly(false);
                                  setInitMonthlyRaw('');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                {isEn
                                  ? `Reset auto (${formatTHB(initPreview.autoMonthlyPayment)})`
                                  : `ใช้ยอดอัตโนมัติ (${formatTHB(initPreview.autoMonthlyPayment)})`}
                              </button>
                            )}
                          </div>

                          {initPreview ? (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={
                                    initCustomMonthly
                                      ? initMonthlyRaw
                                      : formatCurrencyInputValue(initPreview.autoMonthlyPayment)
                                  }
                                  onChange={(e) => {
                                    setInitCustomMonthly(true);
                                    setInitMonthlyRaw(sanitizeDecimalInput(e.target.value));
                                  }}
                                  className="w-full px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white bg-white/90 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500"
                                />
                                <div className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-white/70 space-y-0.5">
                                  <div>
                                    {isEn ? 'Total interest:' : 'ดอกเบี้ยรวม:'}{' '}
                                    <strong className="text-amber-700 dark:text-amber-300">
                                      {formatTHB(initPreview.totalInterest)}
                                    </strong>
                                  </div>
                                  <div>
                                    {isEn ? 'Payoff:' : 'หมดงวด:'}{' '}
                                    <strong>{formatThaiMonthShort(initPreview.payoffMonth, lang)}</strong>
                                  </div>
                                </div>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-white/65 leading-relaxed">
                                {initPreview.usingPriorBalanceFallback
                                  ? isEn
                                    ? `Auto-calculated from prior balance ${formatTHB(initPreview.effectivePrincipal)} · `
                                    : `คำนวณอัตโนมัติจากยอดค้างเดิม ${formatTHB(initPreview.effectivePrincipal)} · `
                                  : ''}
                                {isEn
                                  ? `Appears every month like a Fix bill from ${formatThaiMonthShort((initFirstPayDate || todayKey).slice(0, 7), lang)} until ${formatThaiMonthShort(initPreview.payoffMonth, lang)}.`
                                  : `ขึ้นในรายการผ่อนทุกเดือน (เหมือน Fix) ตั้งแต่ ${formatThaiMonthShort((initFirstPayDate || todayKey).slice(0, 7), lang)} จนหมดเดือน ${formatThaiMonthShort(initPreview.payoffMonth, lang)}`}
                              </p>
                              {initPreview.tooLowForInterest && (
                                <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                                  {isEn
                                    ? `Must exceed monthly interest (${formatTHB(initPreview.minEffectiveMonthly)}).`
                                    : `ค่างวดต้องมากกว่าดอกเบี้ยต่อเดือน (อย่างน้อย ${formatTHB(initPreview.minEffectiveMonthly)})`}
                                </p>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-white/60">
                              <span>
                                {isEn
                                  ? 'Enter credit limit, loan principal, or prior balance to calculate your monthly installment automatically.'
                                  : 'กรอกยอดวงเงิน ยอดกู้ก้อนแรก หรือยอดค้างเดิม ระบบจะคำนวณยอดผ่อนรายเดือนให้อัตโนมัติทันที'}
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-white/80">
                                {formatTHB(0)} / {isEn ? 'mo' : 'เดือน'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Optional: Deposit Loan Proceeds into Regular Cash Account */}
                        {cashAccounts.length > 0 && (
                          <div className="rounded-xl bg-white/60 dark:bg-white/[0.03] border border-slate-900/10 dark:border-white/10 p-3 space-y-2.5">
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <div>
                                <div className="text-xs font-medium text-slate-900 dark:text-white">
                                  {isEn
                                    ? 'Deposit loan proceeds into cash account'
                                    : 'รับเงินกู้เข้าบัญชีเงินสดด้วย'}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-white/50">
                                  {isEn
                                    ? 'Off by default — turn on if you just received fresh loan funds into your bank/cash.'
                                    : 'ปิดไว้เป็นค่าเริ่มต้น (เปิดเมื่อเพิ่งเบิกเงินสดเข้าบัญชีธนาคาร ไม่ควรเปิดหากเป็นหนี้เก่าที่ใช้ไปแล้ว)'}
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={initDepositToCash}
                                onChange={(e) => {
                                  setInitDepositToCash(e.target.checked);
                                  if (e.target.checked && !initDepositAssetId) {
                                    setInitDepositAssetId(
                                      defaultCashAssetId &&
                                        cashAccounts.some((a) => a.id === defaultCashAssetId)
                                        ? defaultCashAssetId
                                        : cashAccounts[0]?.id ?? ''
                                    );
                                  }
                                }}
                                className="w-4 h-4 accent-sky-600 shrink-0"
                              />
                            </label>

                            {initDepositToCash && (
                              <div className="space-y-1.5">
                                <select
                                  value={initDepositAssetId}
                                  onChange={(e) => setInitDepositAssetId(e.target.value)}
                                  className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white bg-white/90 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500"
                                >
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
                                {initPreview && (
                                  <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                    +{formatTHB(initPreview.effectivePrincipal)}{' '}
                                    {isEn ? 'will be added on save' : 'จะถูกเติมเข้าบัญชีนี้ทันทีเมื่อบันทึก'}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setLineModalOpen(false)}
                    className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-white/70 hover:text-slate-950 dark:hover:text-white rounded-full cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer"
                  >
                    {editingLine
                      ? isEn
                        ? 'Save Changes'
                        : 'บันทึกการแก้ไข'
                      : isEn
                      ? 'Create Loan Line'
                      : 'สร้างวงเงินสินเชื่อ'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ==================== MODAL 2: ADD / EDIT DRAWDOWN ==================== */}
      {drawdownLine && (
        <ModalPortal
          onClose={() => {
            setDrawdownLine(null);
            setEditingDrawdown(null);
          }}
        >
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
            <div className="glass-window rounded-[28px] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
              <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {editingDrawdown
                      ? isEn
                        ? 'Edit Loan Drawdown'
                        : 'แก้ไขรายการผ่อนในวงเงิน'
                      : isEn
                      ? 'Add Loan Drawdown'
                      : 'เบิกผ่อนเพิ่มในวงเงิน'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-white/55">
                    {drawdownLine.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawdownLine(null);
                    setEditingDrawdown(null);
                  }}
                  className="w-8 h-8 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveDrawdownSubmit} className="p-6 space-y-4">
                {ddError && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-500/25 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
                    {ddError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Drawdown Title' : 'ชื่อรายการเบิกผ่อน'}
                    </span>
                    <input
                      type="text"
                      value={ddTitle}
                      onChange={(e) => setDdTitle(e.target.value)}
                      placeholder={isEn ? 'e.g. Home Renovation #2' : 'เช่น เบิกก้อนที่ 2 / ซ่อมบ้าน'}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                    />
                  </label>
                  <label className="block">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs text-slate-600 dark:text-white/65">
                        {isEn ? 'Principal (THB)' : 'ยอดเงินต้นที่เบิก (บาท)'}
                      </span>
                      {!editingDrawdown && (() => {
                        const lineAvail =
                          lineSummaries.find((s) => s.line.id === drawdownLine.id)?.availableLimit ??
                          drawdownLine.creditLimit;
                        if (lineAvail <= 0) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => setDdPrincipal(formatCurrencyInputValue(lineAvail))}
                            className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {isEn ? 'Use available' : 'ใช้เต็มวงเงินคงเหลือ'}
                          </button>
                        );
                      })()}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ddPrincipal}
                      onChange={(e) => setDdPrincipal(sanitizeDecimalInput(e.target.value))}
                      placeholder="30,000"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                    />
                  </label>
                </div>

                {ddClearInitialUsed && !editingDrawdown && (
                  <div className="rounded-xl bg-sky-500/10 border border-sky-500/20 px-3.5 py-2 text-[11px] text-sky-800 dark:text-sky-200">
                    {isEn
                      ? 'Converting prior balance into this recurring monthly installment — prior balance will be deducted automatically to prevent double-counting.'
                      : 'กำลังแปลงยอดค้างเดิมเป็นรายการผ่อนรายเดือน — ระบบจะหักยอดค้างเดิมออกให้อัตโนมัติเพื่อไม่ให้นับซ้ำ'}
                  </div>
                )}

                {/* Interest Type & Rate */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Interest Type' : 'ประเภทดอกเบี้ย'}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {INTEREST_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setDdInterestType(opt.value);
                            if (opt.value === 'zero') setDdInterestRate('0');
                            else if (Number(ddInterestRate) === 0)
                              setDdInterestRate(String(drawdownLine.defaultInterestRate || 18));
                          }}
                          className={`px-2 py-2 text-[11px] font-medium rounded-xl border transition-colors cursor-pointer ${
                            ddInterestType === opt.value
                              ? 'bg-sky-600 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC]'
                              : 'bg-white/70 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/12 dark:border-white/12'
                          }`}
                        >
                          {isEn ? opt.labelEn : opt.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Rate (%/yr)' : 'ดอกเบี้ย (%/ปี)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={ddInterestType === 'zero'}
                      value={ddInterestType === 'zero' ? '0' : ddInterestRate}
                      onChange={(e) => setDdInterestRate(sanitizeDecimalInput(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl disabled:opacity-45"
                    />
                  </label>
                </div>

                {/* Loan Date & First Payment Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Loan Date' : 'วันที่กู้เงิน'}
                    </span>
                    <ThaiDatePicker
                      value={ddLoanDate}
                      onChange={(d) => {
                        if (!d) return;
                        setDdLoanDate(d);
                        if (drawdownLine && !editingDrawdown) {
                          const billing = resolveLoanDrawdownBilling(drawdownLine, d);
                          setDdFirstPayDate(billing.firstPaymentDate);
                          const term = Math.max(1, Math.round(Number(ddTotalMonths) || 12));
                          const paid = Math.max(0, Math.round(Number(ddAlreadyPaid) || 0));
                          setDdEndMonth(computeEndMonthFromStartAndTerm(billing.dueMonth, term, paid));
                        }
                      }}
                      lang={lang}
                      allowClear={false}
                    />
                  </div>
                  <div>
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'First Payment Date' : 'วันที่เริ่มผ่อนงวดแรก'}
                    </span>
                    <ThaiDatePicker
                      value={ddFirstPayDate}
                      onChange={(d) => {
                        if (!d) return;
                        setDdFirstPayDate(d);
                        const term = Math.max(1, Math.round(Number(ddTotalMonths) || 12));
                        const paid = Math.max(0, Math.round(Number(ddAlreadyPaid) || 0));
                        setDdEndMonth(computeEndMonthFromStartAndTerm(d.slice(0, 7), term, paid));
                      }}
                      lang={lang}
                      allowClear={false}
                    />
                  </div>
                </div>

                {ddBillingInfo?.rolledOver && !editingDrawdown && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                    {isEn
                      ? `Loan date is after statement day ${ddBillingInfo.clampedStatementDay} — first installment auto-rolled to ${formatThaiMonthShort(ddBillingInfo.dueMonth, lang)} (limit deducted immediately).`
                      : `วันที่เบิกเลยวันสรุปยอดวันที่ ${ddBillingInfo.clampedStatementDay} — ยกงวดแรกไปเริ่ม ${formatThaiMonthShort(ddBillingInfo.dueMonth, lang)} อัตโนมัติ (ตัดวงเงินทันที)`}
                  </div>
                )}

                {/* Payoff Month <-> Term 2-way Sync */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Final Payoff Month' : 'เดือนสุดท้ายที่จะผ่อนหมด'}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={Number(ddEndMonth.slice(5, 7)) || 1}
                        onChange={(e) => {
                          const y = ddEndMonth.slice(0, 4);
                          const nextEnd = `${y}-${String(Number(e.target.value)).padStart(2, '0')}`;
                          setDdEndMonth(nextEnd);
                          const paid = Math.max(0, Math.round(Number(ddAlreadyPaid) || 0));
                          setDdTotalMonths(
                            String(
                              computeTotalTermFromStartAndEnd(
                                ddFirstPayDate.slice(0, 7),
                                nextEnd,
                                paid
                              )
                            )
                          );
                        }}
                        className="px-2.5 py-2.5 text-xs text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                      >
                        {monthNames.map((mName, idx) => (
                          <option
                            key={mName}
                            value={idx + 1}
                            className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                          >
                            {mName}
                          </option>
                        ))}
                      </select>
                      <select
                        value={Number(ddEndMonth.slice(0, 4)) || 2026}
                        onChange={(e) => {
                          const mo = ddEndMonth.slice(5, 7);
                          const nextEnd = `${e.target.value}-${mo}`;
                          setDdEndMonth(nextEnd);
                          const paid = Math.max(0, Math.round(Number(ddAlreadyPaid) || 0));
                          setDdTotalMonths(
                            String(
                              computeTotalTermFromStartAndEnd(
                                ddFirstPayDate.slice(0, 7),
                                nextEnd,
                                paid
                              )
                            )
                          );
                        }}
                        className="px-2.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                      >
                        {yearChoices.map((y) => (
                          <option
                            key={y}
                            value={y}
                            className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                          >
                            {isEn ? y : y + 543}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Total Months' : 'จำนวนงวด'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={360}
                      value={ddTotalMonths}
                      onChange={(e) => {
                        setDdTotalMonths(e.target.value);
                        const term = Math.max(1, Math.round(Number(e.target.value) || 1));
                        const paid = Math.max(0, Math.round(Number(ddAlreadyPaid) || 0));
                        setDdEndMonth(
                          computeEndMonthFromStartAndTerm(ddFirstPayDate.slice(0, 7), term, paid)
                        );
                      }}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                    />
                  </label>
                </div>

                {/* Always-Visible Monthly Installment Calculator */}
                <div className="rounded-2xl bg-sky-500/[0.08] dark:bg-[#FAF8EC]/[0.07] border border-sky-500/20 dark:border-[#FAF8EC]/20 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-white">
                      {isEn
                        ? 'Monthly Installment (Auto · Editable)'
                        : 'ยอดผ่อนรายเดือน (คำนวณอัตโนมัติ · แก้ไขให้ตรงบิลจริงได้)'}
                    </span>
                    {ddPreview && ddCustomMonthly && (
                      <button
                        type="button"
                        onClick={() => {
                          setDdCustomMonthly(false);
                          setDdMonthlyRaw('');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        {isEn
                          ? `Reset auto (${formatTHB(ddPreview.autoMonthlyPayment)})`
                          : `ใช้ยอดอัตโนมัติ (${formatTHB(ddPreview.autoMonthlyPayment)})`}
                      </button>
                    )}
                  </div>

                  {ddPreview ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={
                            ddCustomMonthly
                              ? ddMonthlyRaw
                              : formatCurrencyInputValue(ddPreview.autoMonthlyPayment)
                          }
                          onChange={(e) => {
                            setDdCustomMonthly(true);
                            setDdMonthlyRaw(sanitizeDecimalInput(e.target.value));
                          }}
                          className="w-full px-3.5 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white bg-white/90 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500"
                        />
                        <div className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-white/70 space-y-0.5">
                          <div>
                            {isEn ? 'Total interest:' : 'ดอกเบี้ยรวม:'}{' '}
                            <strong className="text-amber-700 dark:text-amber-300">
                              {formatTHB(ddPreview.totalInterest)}
                            </strong>
                          </div>
                          <div>
                            {isEn ? 'Ends:' : 'หมดงวด:'}{' '}
                            <strong>{formatThaiMonthShort(ddPreview.payoffMonth, lang)}</strong> ·{' '}
                            {isEn ? 'Total' : 'รวม'} {formatTHB(ddPreview.totalPayment)}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-white/65 leading-relaxed">
                        {isEn
                          ? `Appears every month like a Fix bill from ${formatThaiMonthShort((ddFirstPayDate || todayKey).slice(0, 7), lang)} until ${formatThaiMonthShort(ddPreview.payoffMonth, lang)}.`
                          : `ขึ้นในรายการผ่อนทุกเดือน (เหมือน Fix) ตั้งแต่ ${formatThaiMonthShort((ddFirstPayDate || todayKey).slice(0, 7), lang)} จนหมดเดือน ${formatThaiMonthShort(ddPreview.payoffMonth, lang)}`}
                      </p>
                      {ddPreview.tooLowForInterest && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                          {isEn
                            ? `Must exceed monthly interest (${formatTHB(ddPreview.minEffectiveMonthly)}).`
                            : `ค่างวดต้องมากกว่าดอกเบี้ยต่อเดือน (อย่างน้อย ${formatTHB(ddPreview.minEffectiveMonthly)})`}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-white/60">
                      <span>
                        {isEn
                          ? 'Enter a principal amount above to calculate the monthly installment automatically.'
                          : 'กรอกยอดเงินต้นที่เบิกด้านบน ระบบจะคำนวณค่างวดรายเดือนอัตโนมัติทันที'}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-white/80">
                        {formatTHB(0)} / {isEn ? 'mo' : 'เดือน'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Optional: Deposit Drawdown Proceeds into Regular Cash Account */}
                {!editingDrawdown && !ddClearInitialUsed && cashAccounts.length > 0 && (
                  <div className="rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-slate-900/10 dark:border-white/10 p-3.5 space-y-2.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-medium text-slate-900 dark:text-white">
                          {isEn
                            ? 'Deposit loan proceeds into cash account'
                            : 'รับเงินที่เบิกเข้าบัญชีเงินสดด้วย'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-white/50">
                          {isEn
                            ? 'Turn on if this drawdown was transferred into your bank/cash account.'
                            : 'เปิดเมื่อเบิกเงินสดจากวงเงินนี้โอนเข้าบัญชีธนาคารของคุณ'}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={ddDepositToCash}
                        onChange={(e) => {
                          setDdDepositToCash(e.target.checked);
                          if (e.target.checked && !ddDepositAssetId) {
                            setDdDepositAssetId(
                              defaultCashAssetId &&
                                cashAccounts.some((a) => a.id === defaultCashAssetId)
                                ? defaultCashAssetId
                                : cashAccounts[0]?.id ?? ''
                            );
                          }
                        }}
                        className="w-4 h-4 accent-sky-600 shrink-0"
                      />
                    </label>

                    {ddDepositToCash && (
                      <div className="space-y-1.5">
                        <select
                          value={ddDepositAssetId}
                          onChange={(e) => setDdDepositAssetId(e.target.value)}
                          className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white bg-white/90 dark:bg-[#1B1A18] border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500"
                        >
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
                        {parseCurrencyInput(ddPrincipal) > 0 && (
                          <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                            +{formatTHB(parseCurrencyInput(ddPrincipal))}{' '}
                            {isEn ? 'will be added on save' : 'จะถูกเติมเข้าบัญชีนี้ทันทีเมื่อบันทึก'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawdownLine(null);
                      setEditingDrawdown(null);
                    }}
                    className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-white/70 hover:text-slate-950 dark:hover:text-white rounded-full cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer"
                  >
                    {editingDrawdown
                      ? isEn
                        ? 'Save Drawdown'
                        : 'บันทึกการแก้ไข'
                      : isEn
                      ? 'Add Drawdown'
                      : 'บันทึกรายการเบิกผ่อน'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ==================== MODAL 3: RECORD EXTRA PREPAYMENT ("+ โปะเพิ่ม") ==================== */}
      {prepayItem && prepayBaseSchedule && (
        <ModalPortal onClose={() => setPrepayItem(null)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
            <div className="glass-window rounded-[28px] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
              <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {isEn ? 'Record Extra Principal Prepayment' : 'บันทึกโปะเพิ่มตัดเงินต้น'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-white/55 truncate">
                    {prepayItem.name} · {isEn ? 'Remaining principal' : 'เงินต้นคงเหลือ'}{' '}
                    {formatTHB(prepayBaseSchedule.remainingPrincipal)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrepayItem(null)}
                  className="w-8 h-8 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handlePrepaySubmit} className="p-6 space-y-4">
                {prepayError && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-500/25 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
                    {prepayError}
                  </div>
                )}

                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Extra Principal Amount (THB)' : 'จำนวนเงินที่โปะเพิ่ม (บาท)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={prepayAmount}
                    onChange={(e) => {
                      setPrepayAmount(sanitizeDecimalInput(e.target.value));
                      setPrepayError('');
                    }}
                    placeholder="5,000"
                    className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-emerald-500"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[1000, 3000, 5000, 10000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setPrepayAmount(String(v))}
                        className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-700 dark:text-white/75 hover:bg-slate-900/12 dark:hover:bg-white/15 cursor-pointer"
                      >
                        +{formatNumber(v)}฿
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setPrepayAmount(
                          formatCurrencyInputValue(prepayBaseSchedule.remainingPrincipal)
                        )
                      }
                      className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      {isEn ? 'Pay All Principal' : 'โปะปิดเงินต้นทั้งหมด'}
                    </button>
                  </div>
                </div>

                {prepayImpactPreview && (
                  <div className="rounded-2xl bg-emerald-500/12 border border-emerald-600/25 dark:border-emerald-400/25 p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'Same monthly payment, shorter term:'
                          : 'ผลลัพธ์หลังโปะ (ค่างวดเท่าเดิม แต่งวดสั้นลง):'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 font-mono tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-600 dark:text-white/60">
                          {isEn ? 'Months Saved' : 'ผ่อนหมดไวขึ้น'}
                        </div>
                        <div className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                          {prepayImpactPreview.monthsShorter} {isEn ? 'mos' : 'เดือน'} (
                          {formatThaiMonthShort(prepayImpactPreview.newPayoffMonth, lang)})
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-600 dark:text-white/60">
                          {isEn ? 'Interest Saved' : 'ประหยัดดอกเบี้ย'}
                        </div>
                        <div className="text-sm font-semibold text-emerald-800 dark:text-emerald-200 sensitive-value">
                          {formatTHB(prepayImpactPreview.interestSavedDelta)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Prepayment Date' : 'วันที่โปะเพิ่ม'}
                  </span>
                  <ThaiDatePicker
                    value={prepayDate}
                    onChange={(d) => d && setPrepayDate(d)}
                    lang={lang}
                    allowClear={false}
                  />
                </div>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn
                      ? 'Deduct from Cash / Bank Account (optional)'
                      : 'ตัดยอดจากบัญชีเงินสด / ธนาคาร (ไม่บังคับ)'}
                  </span>
                  <select
                    value={prepayAssetId}
                    onChange={(e) => setPrepayAssetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                  >
                    <option value="" className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                      {isEn ? 'Record without deducting cash account' : 'บันทึกโปะโดยไม่หักบัญชีเงินสด'}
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

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={prepayNote}
                    onChange={(e) => setPrepayNote(e.target.value)}
                    placeholder={isEn ? 'e.g. Bonus prepayment' : 'เช่น เงินโบนัสโปะตัดต้น'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                  />
                </label>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPrepayItem(null)}
                    className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-white/70 rounded-full cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-emerald-600 dark:bg-emerald-400 text-white dark:text-[#121210] hover:bg-emerald-700 dark:hover:bg-emerald-300 rounded-full cursor-pointer"
                  >
                    <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                    {isEn ? 'Confirm Prepayment' : 'ยืนยันโปะเพิ่มตัดต้น'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ==================== MODAL 4: FLEXIBLE PAY LOAN BILL ==================== */}
      {payLineTarget && payLineSummary && payBreakdown && (
        <ModalPortal onClose={() => setPayLineTarget(null)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
            <div className="glass-window rounded-[28px] w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl">
              <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {isEn ? 'Pay Loan Bill' : 'ชำระบิลสินเชื่อผ่อน'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-white/55">
                    {payLineTarget.name} · {formatThaiMonthFull(activeMonth, lang)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayLineTarget(null)}
                  className="w-8 h-8 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-950 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handlePayLineSubmit} className="p-6 space-y-4">
                {payError && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-500/25 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
                    {payError}
                  </div>
                )}

                <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-white/55">
                      {payLineSummary.thisMonthDue > 0
                        ? isEn
                          ? `Remaining due this month (${payLineSummary.unpaidDrawdownsThisMonth.length})`
                          : `ยอดค้างชำระเดือนนี้ (${payLineSummary.unpaidDrawdownsThisMonth.length} ก้อน)`
                        : isEn
                        ? 'Total remaining principal'
                        : 'เงินต้นคงเหลือทั้งหมด'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white sensitive-value">
                      {formatTHB(
                        payLineSummary.thisMonthDue > 0
                          ? payLineSummary.thisMonthDue
                          : payLineSummary.usedPrincipal
                      )}
                    </div>
                    {payLineSummary.thisMonthPaid > 0 && (
                      <div className="mt-0.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                        {isEn ? 'Already paid this mo:' : 'จ่ายแล้วเดือนนี้:'}{' '}
                        {formatTHB(payLineSummary.thisMonthPaid)}
                      </div>
                    )}
                  </div>
                  <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" aria-hidden="true" />
                </div>

                {/* Flexible Payment Amount + Quick-Fill Buttons */}
                <div className="space-y-2">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Payment Amount (THB)' : 'จำนวนเงินที่ชำระ (บาท)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={payAmountRaw}
                      onChange={(e) => {
                        setPayAmountRaw(sanitizeDecimalInput(e.target.value));
                        setPayError('');
                      }}
                      placeholder="0.00"
                      className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl focus:outline-none focus:border-sky-500"
                    />
                  </label>

                  {payLineSummary.thisMonthDue > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPayAmountRaw(formatCurrencyInputValue(payLineSummary.thisMonthDue))
                        }
                        className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-800 dark:text-white/85 hover:bg-slate-900/12 dark:hover:bg-white/15 cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Full Due' : 'เต็มงวดค้าง'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPayAmountRaw(
                            formatCurrencyInputValue(roundCurrency(payLineSummary.thisMonthDue / 2))
                          )
                        }
                        className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-800 dark:text-white/85 hover:bg-slate-900/12 dark:hover:bg-white/15 cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Half (Partial)' : 'จ่ายครึ่งหนึ่ง'}
                      </button>
                      {payLineSummary.activeDrawdowns.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayAmountRaw(
                              formatCurrencyInputValue(
                                roundCurrency(payLineSummary.thisMonthDue + 2000)
                              )
                            )
                          }
                          className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20 cursor-pointer whitespace-nowrap"
                        >
                          {isEn ? '+2,000 Extra Principal' : '+โปะต้น 2,000'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Smart Split Preview (Full / Partial / Overpay-to-Principal) */}
                {payBreakdown.entered > 0 && (
                  <div
                    className={`rounded-2xl p-3 text-xs border space-y-1.5 ${
                      payBreakdown.mode === 'overpay'
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                        : payBreakdown.mode === 'partial'
                        ? 'bg-amber-500/10 border-amber-500/25 text-amber-900 dark:text-amber-200'
                        : 'bg-sky-500/10 border-sky-500/25 text-sky-900 dark:text-sky-200'
                    }`}
                  >
                    {payBreakdown.mode === 'overpay' ? (
                      <>
                        <div className="font-medium">
                          {payBreakdown.installmentPart > 0
                            ? isEn
                              ? `Covers full monthly due (${formatTHB(payBreakdown.installmentPart)}) + ${formatTHB(payBreakdown.overpayAmount)} extra principal prepayment.`
                              : `จ่ายครบงวดเดือนนี้ (${formatTHB(payBreakdown.installmentPart)}) + ส่วนเกิน ${formatTHB(payBreakdown.overpayAmount)} จะโปะตัดเงินต้นอัตโนมัติ`
                            : isEn
                            ? `Applies ${formatTHB(payBreakdown.overpayAmount)} directly as extra principal prepayment.`
                            : `นำยอด ${formatTHB(payBreakdown.overpayAmount)} ไปโปะตัดเงินต้นอัตโนมัติ (งวดสั้นลงและประหยัดดอกเบี้ย)`}
                        </div>
                        {payLineSummary.activeDrawdowns.length > 1 && (
                          <label className="block pt-1">
                            <span className="block text-[11px] opacity-80 mb-1">
                              {isEn ? 'Apply extra principal to:' : 'เลือกก้อนผ่อนที่ต้องการโปะส่วนเกิน:'}
                            </span>
                            <select
                              value={payOverpayTargetId}
                              onChange={(e) => setPayOverpayTargetId(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs text-slate-900 dark:text-white bg-white/90 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-xl"
                            >
                              {payLineSummary.activeDrawdowns.map((dd) => (
                                <option
                                  key={dd.id}
                                  value={dd.id}
                                  className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                                >
                                  {dd.name} ({dd.interestRate ?? 0}%)
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </>
                    ) : payBreakdown.mode === 'partial' ? (
                      <div>
                        {isEn
                          ? `Partial payment recorded — remaining due this month will be ${formatTHB(payBreakdown.remainingAfterPay)}.`
                          : `บันทึกจ่ายบางส่วน — ยอดค้างเดือนนี้จะลดลงเหลือ ${formatTHB(payBreakdown.remainingAfterPay)} (ยังไม่ปิดงวด)`}
                      </div>
                    ) : (
                      <div>
                        {isEn
                          ? 'Full monthly installment — marks drawdowns paid for this month.'
                          : 'ชำระครบงวดเดือนนี้ — ติ๊กจ่ายแล้วให้รายการผ่อนอัตโนมัติ'}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Payment Date' : 'วันที่ชำระ'}
                  </span>
                  <ThaiDatePicker
                    value={payDate}
                    onChange={(d) => d && setPayDate(d)}
                    lang={lang}
                    allowClear={false}
                  />
                </div>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn
                      ? 'Deduct from Cash / Bank Account'
                      : 'ตัดยอดจากบัญชีเงินสด / ธนาคาร'}
                  </span>
                  <select
                    value={payAssetId}
                    onChange={(e) => setPayAssetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                  >
                    <option value="" className="bg-white dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                      {isEn ? 'Record without deducting account' : 'บันทึกโดยไม่หักบัญชีเงินสด'}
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

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/14 rounded-2xl"
                  />
                </label>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayLineTarget(null)}
                    className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-white/70 rounded-full cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-emerald-600 dark:bg-emerald-400 text-white dark:text-[#121210] hover:bg-emerald-700 dark:hover:bg-emerald-300 rounded-full cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {isEn ? 'Confirm Payment' : 'ยืนยันชำระบิล'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ==================== MODAL 5: DELETE LOAN LINE ==================== */}
      {deletingLine && (
        <ModalPortal onClose={() => setDeletingLine(null)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-panel-enter">
            <div className="glass-window rounded-[28px] w-full max-w-md p-6 space-y-4 shadow-2xl">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isEn ? `Delete "${deletingLine.name}"?` : `ลบวงเงิน "${deletingLine.name}"?`}
              </h3>
              <p className="text-xs text-slate-600 dark:text-white/65 leading-relaxed">
                {isEn
                  ? 'Choose whether to remove only the credit line wrapper (keeping linked installment debts in your ledger) or delete both the line and its linked drawdowns.'
                  : 'เลือกได้ว่าต้องการลบเฉพาะกรอบวงเงิน (คงรายการหนี้ผ่อนไว้ในรายการหนี้) หรือลบทั้งวงเงินและรายการเบิกผ่อนที่ผูกอยู่ทั้งหมด'}
              </p>
              <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingLine(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-white/70 rounded-full cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLoanLine(deletingLine.id, false);
                    setDeletingLine(null);
                  }}
                  className="px-4 py-2 text-xs font-medium bg-slate-900/[0.08] dark:bg-white/12 text-slate-900 dark:text-white hover:bg-slate-900/15 dark:hover:bg-white/20 rounded-full cursor-pointer"
                >
                  {isEn ? 'Keep Debts' : 'ลบเฉพาะวงเงิน'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLoanLine(deletingLine.id, true);
                    setDeletingLine(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 rounded-full cursor-pointer"
                >
                  {isEn ? 'Delete All' : 'ลบพร้อมรายการผ่อน'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
