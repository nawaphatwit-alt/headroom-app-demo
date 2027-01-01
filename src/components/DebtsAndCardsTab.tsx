import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Banknote,
  CheckCircle2,
  CreditCard,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CardNetwork,
  CardPaymentRecord,
  CardTone,
  CreditCardItem,
  CreditCardType,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  ExpensePreset,
  IncomeItem,
  InstallmentEarlyPayoff,
  InstallmentLoanLine,
  LoanExtraPrepayment,
  LoanPaymentRecord,
  MonthSummary,
  ReceivableItem,
} from '../types/debt';
import {
  calculateEarlyPayoffQuote,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  getCardNetworkLabel,
  getCardTypeLabel,
  getCreditCardUsage,
  getTodayDateKey,
  isCardRolloverEnabled,
  isIncomeActiveInMonth,
  parseCurrencyInput,
  parseMonthKey,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { t } from '../utils/i18n';
import { DailyExpensePanel } from './DailyExpensePanel';
import { DebtLedger, LedgerFilter } from './DebtLedger';
import { EarlyPayoffModal } from './EarlyPayoffModal';
import {
  InstallmentLoansPanel,
  LoanInstallmentPaymentOptions,
} from './InstallmentLoansPanel';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

function clampDateToMonth(monthKey: string, day: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const maxDay = new Date(year, month, 0).getDate();
  const safeDay = Math.min(maxDay, Math.max(1, Math.round(day) || 1));
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export type DebtsSubTab = 'debts' | 'cards' | 'loans' | 'income' | 'expenses';

interface DebtsAndCardsTabProps {
  subTab: DebtsSubTab;
  onSubTabChange: (next: DebtsSubTab) => void;
  lang: AppLanguage;
  activeMonth: string;
  summary: MonthSummary;
  items: DebtItem[];
  creditCards: CreditCardItem[];
  loanLines?: InstallmentLoanLine[];
  loanPayments?: LoanPaymentRecord[];
  incomes: IncomeItem[];
  expenses: DailyExpenseItem[];
  assets: AssetItem[];
  defaultCashAssetId?: string;
  categoryBudgets?: Partial<Record<ExpenseCategory, number>>;
  cardPayments?: CardPaymentRecord[];
  receivables?: ReceivableItem[];
  expensePresets: ExpensePreset[];
  livingExpense: number;
  defaultExpenseDate?: string;
  ledgerFilter: LedgerFilter;
  onLedgerFilterChange: (next: LedgerFilter) => void;
  onTogglePaid: (itemId: string) => void;
  onEditItem: (item: DebtItem) => void;
  onDeleteItem: (itemId: string) => void;
  onOpenAddDebt: (defaultCategory?: DebtCategory, defaultCardId?: string) => void;
  onOpenQuickExpenseForCard: (cardId: string) => void;
  onSaveCard: (card: CreditCardItem) => void;
  onDeleteCard: (cardId: string) => void;
  onPayCardBill: (
    payment: CardPaymentRecord,
    options?: { markLinkedBillIds?: string[] }
  ) => void;
  hasCashAccounts?: boolean;
  spendableCash?: number;
  onSaveLoanLine?: (
    line: InstallmentLoanLine,
    initialDrawdown?: DebtItem,
    depositToAssetId?: string
  ) => void;
  onDeleteLoanLine?: (loanLineId: string, deleteLinkedDebts: boolean) => void;
  onSaveLoanDrawdown?: (item: DebtItem, depositToAssetId?: string) => void;
  onAddExtraPrepayment?: (itemId: string, prepayment: LoanExtraPrepayment) => void;
  onDeleteExtraPrepayment?: (itemId: string, prepaymentId: string) => void;
  onPayLoanInstallments?: (
    payment: LoanPaymentRecord,
    options?: LoanInstallmentPaymentOptions
  ) => void;
  onDeleteLoanPayment?: (paymentId: string) => void;
  onConfirmEarlyPayoff?: (itemId: string, payoff: InstallmentEarlyPayoff) => void;
  onUndoEarlyPayoff?: (itemId: string) => void;
  onSaveIncome: (income: IncomeItem) => void;
  onDeleteIncome: (incomeId: string) => void;
  onToggleIncomeDeposit: (incomeId: string, monthKey: string, overrideAssetId?: string) => void;
  onSaveExpense: (expense: DailyExpenseItem) => void;
  onDeleteExpense: (expenseId: string) => void;
  onAddPreset: (preset: ExpensePreset) => void;
  onDeletePreset: (presetId: string) => void;
  onChangeLivingExpense: (val: number) => void;
  onUpdateCategoryBudget: (category: ExpenseCategory, budget: number) => void;
}

const CARD_TYPES: CreditCardType[] = ['credit', 'cash', 'paylater', 'loan'];

const CARD_NETWORKS: { value: CardNetwork; label: string }[] = [
  { value: 'visa', label: 'VISA' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'jcb', label: 'JCB' },
  { value: 'unionpay', label: 'UnionPay' },
  { value: 'other', label: 'อื่นๆ / Other' },
];

const DEFAULT_APR_BY_TYPE: Record<CreditCardType, string> = {
  credit: '16',
  cash: '25',
  paylater: '15',
  loan: '20',
};

const CARD_TONES: { value: CardTone; labelTh: string; labelEn: string; className: string }[] = [
  {
    value: 'charcoal',
    labelTh: 'ดำถ่าน',
    labelEn: 'Charcoal',
    className: 'bg-gradient-to-br from-[#2C2A27] to-[#171614] text-white border border-white/15',
  },
  {
    value: 'ivory',
    labelTh: 'ครีมอ่อน',
    labelEn: 'Warm Ivory',
    className: 'ivory-card',
  },
  {
    value: 'forest',
    labelTh: 'เขียวเข้ม',
    labelEn: 'Deep Forest',
    className: 'bg-gradient-to-br from-[#1F342D] to-[#111D19] text-white border border-emerald-200/15',
  },
  {
    value: 'slate',
    labelTh: 'น้ำเงินหม่น',
    labelEn: 'Slate',
    className: 'bg-gradient-to-br from-[#253042] to-[#141A24] text-white border border-sky-200/15',
  },
];

export function DebtsAndCardsTab({
  subTab,
  onSubTabChange,
  lang,
  activeMonth,
  summary,
  items,
  creditCards,
  loanLines = [],
  loanPayments = [],
  incomes,
  expenses,
  assets,
  defaultCashAssetId,
  categoryBudgets = {},
  cardPayments = [],
  receivables = [],
  expensePresets,
  livingExpense,
  defaultExpenseDate,
  ledgerFilter,
  onLedgerFilterChange,
  onTogglePaid,
  onEditItem,
  onDeleteItem,
  onOpenAddDebt,
  onOpenQuickExpenseForCard,
  onSaveCard,
  onDeleteCard,
  onPayCardBill,
  hasCashAccounts = false,
  spendableCash = 0,
  onSaveLoanLine,
  onDeleteLoanLine,
  onSaveLoanDrawdown,
  onAddExtraPrepayment,
  onDeleteExtraPrepayment,
  onPayLoanInstallments,
  onDeleteLoanPayment,
  onConfirmEarlyPayoff,
  onUndoEarlyPayoff,
  onSaveIncome,
  onDeleteIncome,
  onToggleIncomeDeposit,
  onSaveExpense,
  onDeleteExpense,
  onAddPreset,
  onDeletePreset,
  onChangeLivingExpense,
  onUpdateCategoryBudget,
}: DebtsAndCardsTabProps) {
  const isEn = lang === 'en';
  const [openAddLoanTrigger, setOpenAddLoanTrigger] = useState(0);
  const [earlyPayoffTargetId, setEarlyPayoffTargetId] = useState<string | null>(null);

  const earlyPayoffTarget = useMemo(
    () => (earlyPayoffTargetId ? items.find((i) => i.id === earlyPayoffTargetId) ?? null : null),
    [earlyPayoffTargetId, items]
  );

  const earlyPayoffCard = useMemo(
    () =>
      earlyPayoffTarget?.cardId
        ? creditCards.find((c) => c.id === earlyPayoffTarget.cardId)
        : undefined,
    [earlyPayoffTarget, creditCards]
  );

  const cashAssets = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  // Pay Credit Card Bill Modal State
  const [payingCard, setPayingCard] = useState<CreditCardItem | null>(null);
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [payAssetId, setPayAssetId] = useState('');
  const [payDate, setPayDate] = useState<string>(() => getTodayDateKey());
  const [payNote, setPayNote] = useState('');
  const [payMarkLinkedBills, setPayMarkLinkedBills] = useState(true);
  const [payError, setPayError] = useState('');

  const payingCardUnpaidEntries = useMemo(() => {
    if (!payingCard) return [];
    return summary.entries.filter(
      (entry) => !entry.isPaid && entry.item.cardId === payingCard.id
    );
  }, [payingCard, summary.entries]);

  const payingCardUnpaidTotal = useMemo(
    () => payingCardUnpaidEntries.reduce((s, e) => s + e.item.amount, 0),
    [payingCardUnpaidEntries]
  );

  // Credit Card Filter & Modal State
  const [cardTypeFilter, setCardTypeFilter] = useState<'all' | CreditCardType>('all');
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CreditCardItem | null>(null);
  const [cardType, setCardType] = useState<CreditCardType>('credit');
  const [cardName, setCardName] = useState('');
  const [cardBank, setCardBank] = useState('');
  const [cardNetwork, setCardNetwork] = useState<CardNetwork>('visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardLimitRaw, setCardLimitRaw] = useState('');
  const [cardInitialUsedRaw, setCardInitialUsedRaw] = useState('');
  const [cardAprRaw, setCardAprRaw] = useState('16');
  const [cardStatementDate, setCardStatementDate] = useState<string | undefined>(undefined);
  const [cardDueDate, setCardDueDate] = useState<string | undefined>(undefined);
  const [cardRolloverAfterStatement, setCardRolloverAfterStatement] = useState(true);
  const [cardTone, setCardTone] = useState<CardTone>('charcoal');
  const [cardError, setCardError] = useState('');

  // Income Modal State
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<IncomeItem | null>(null);
  const [incName, setIncName] = useState('');
  const [incAmountRaw, setIncAmountRaw] = useState('');
  const [incRecurring, setIncRecurring] = useState(true);
  const [incDate, setIncDate] = useState<string | undefined>(undefined);
  const [incDepositAssetId, setIncDepositAssetId] = useState('');
  const [incNote, setIncNote] = useState('');
  const [incError, setIncError] = useState('');

  const openPayCardModal = (card: CreditCardItem, suggestedAmount: number) => {
    setPayingCard(card);
    setPayAmountRaw(suggestedAmount > 0 ? formatCurrencyInputValue(suggestedAmount) : '');
    const preferredAsset =
      defaultCashAssetId && cashAssets.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAssets[0]?.id ?? '';
    setPayAssetId(preferredAsset);
    setPayDate(
      getTodayDateKey().startsWith(activeMonth)
        ? getTodayDateKey()
        : clampDateToMonth(activeMonth, card.dueDay)
    );
    setPayNote('');
    setPayMarkLinkedBills(true);
    setPayError('');
  };

  const handlePayCardSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!payingCard) return;
    const amount = parseCurrencyInput(payAmountRaw);
    if (amount <= 0) {
      setPayError(isEn ? 'Please enter payment amount.' : 'กรุณากรอกจำนวนเงินที่ชำระ');
      return;
    }

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `cardpay-${Date.now()}`;

    const markLinkedBillIds =
      payMarkLinkedBills && payingCardUnpaidEntries.length > 0 && amount >= payingCardUnpaidTotal
        ? payingCardUnpaidEntries.map((entry) => entry.item.id)
        : undefined;

    onPayCardBill(
      {
        id,
        cardId: payingCard.id,
        amount,
        date: payDate || getTodayDateKey(),
        monthKey: activeMonth,
        assetId: payAssetId || undefined,
        note: payNote.trim() || undefined,
      },
      markLinkedBillIds ? { markLinkedBillIds } : undefined
    );
    setPayingCard(null);
  };

  const openAddCard = () => {
    setEditingCard(null);
    setCardType('credit');
    setCardName('');
    setCardBank('');
    setCardNetwork('visa');
    setCardLast4('');
    setCardLimitRaw('');
    setCardInitialUsedRaw('');
    setCardAprRaw(DEFAULT_APR_BY_TYPE.credit);
    setCardStatementDate(clampDateToMonth(activeMonth, 15));
    setCardDueDate(clampDateToMonth(activeMonth, 28));
    setCardRolloverAfterStatement(true);
    setCardTone('charcoal');
    setCardError('');
    setCardModalOpen(true);
  };

  const openEditCard = (card: CreditCardItem) => {
    setEditingCard(card);
    setCardType(card.cardType ?? 'credit');
    setCardName(card.name);
    setCardBank(card.bank ?? '');
    setCardNetwork(card.network ?? 'other');
    setCardLast4(card.last4 ?? '');
    setCardLimitRaw(formatCurrencyInputValue(card.creditLimit));
    setCardInitialUsedRaw(
      card.initialUsedBalance && card.initialUsedBalance > 0
        ? formatCurrencyInputValue(card.initialUsedBalance)
        : ''
    );
    setCardAprRaw(
      card.apr !== undefined ? String(card.apr) : DEFAULT_APR_BY_TYPE[card.cardType ?? 'credit']
    );
    setCardStatementDate(clampDateToMonth(activeMonth, card.statementDay));
    setCardDueDate(clampDateToMonth(activeMonth, card.dueDay));
    setCardRolloverAfterStatement(isCardRolloverEnabled(card));
    setCardTone(card.tone);
    setCardError('');
    setCardModalOpen(true);
  };

  const handleCardTypeSelect = (nextType: CreditCardType) => {
    setCardType(nextType);
    if (!editingCard) {
      setCardAprRaw(DEFAULT_APR_BY_TYPE[nextType]);
      if (nextType === 'paylater' || nextType === 'loan') {
        setCardNetwork('other');
      } else if (cardNetwork === 'other') {
        setCardNetwork('visa');
      }
    }
  };

  const handleCardSubmit = (e: FormEvent) => {
    e.preventDefault();
    const limit = parseCurrencyInput(cardLimitRaw);
    const initialUsed = parseCurrencyInput(cardInitialUsedRaw);
    const aprVal = cardAprRaw.trim() === '' ? undefined : Math.max(0, Math.min(100, Number(cardAprRaw) || 0));

    if (!cardName.trim()) {
      setCardError(isEn ? 'Please enter card or credit line name.' : 'กรุณากรอกชื่อบัตรหรือวงเงิน');
      return;
    }
    if (limit <= 0) {
      setCardError(isEn ? 'Please enter credit limit.' : 'กรุณากรอกวงเงินบัตร');
      return;
    }

    const statementDay = cardStatementDate ? Number(cardStatementDate.slice(8, 10)) || 15 : 15;
    const dueDay = cardDueDate ? Number(cardDueDate.slice(8, 10)) || 28 : 28;
    const cleanedLast4 = cardLast4.replace(/[^\d]/g, '').slice(-4);

    const id =
      editingCard?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `card-${Date.now()}`);

    onSaveCard({
      id,
      name: cardName.trim(),
      bank: cardBank.trim() || undefined,
      cardType,
      network: cardNetwork,
      last4: cleanedLast4 || undefined,
      creditLimit: limit,
      initialUsedBalance: initialUsed > 0 ? initialUsed : undefined,
      apr: aprVal,
      statementDay,
      dueDay,
      rolloverAfterStatement: cardRolloverAfterStatement,
      tone: cardTone,
    });
    setCardModalOpen(false);
  };

  const openAddIncome = () => {
    setEditingIncome(null);
    setIncName('');
    setIncAmountRaw('');
    setIncRecurring(true);
    setIncDate(clampDateToMonth(activeMonth, Number(getTodayDateKey().slice(-2)) || 1));
    const preferredAsset =
      defaultCashAssetId && cashAssets.some((a) => a.id === defaultCashAssetId)
        ? defaultCashAssetId
        : cashAssets[0]?.id ?? '';
    setIncDepositAssetId(preferredAsset);
    setIncNote('');
    setIncError('');
    setIncomeModalOpen(true);
  };

  const openEditIncome = (inc: IncomeItem) => {
    setEditingIncome(inc);
    setIncName(inc.name);
    setIncAmountRaw(formatCurrencyInputValue(inc.amount));
    setIncRecurring(inc.recurring);
    setIncDate(inc.receiveDate ?? clampDateToMonth(inc.startMonth, 25));
    setIncDepositAssetId(
      inc.depositAssetId && cashAssets.some((a) => a.id === inc.depositAssetId)
        ? inc.depositAssetId
        : ''
    );
    setIncNote(inc.note ?? '');
    setIncError('');
    setIncomeModalOpen(true);
  };

  const handleIncomeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(incAmountRaw);
    if (!incName.trim()) {
      setIncError(isEn ? 'Please enter income source name.' : 'กรุณากรอกชื่อแหล่งรายได้');
      return;
    }
    if (amount <= 0) {
      setIncError(isEn ? 'Amount must be greater than 0.' : 'กรุณากรอกจำนวนเงิน');
      return;
    }

    const startMonth =
      incDate && /^\d{4}-\d{2}-\d{2}$/.test(incDate) ? incDate.slice(0, 7) : activeMonth;
    const id =
      editingIncome?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `inc-${Date.now()}`);

    onSaveIncome({
      id,
      name: incName.trim(),
      amount,
      recurring: incRecurring,
      startMonth,
      receiveDate: incDate,
      depositAssetId: incDepositAssetId || undefined,
      receivedMonths: editingIncome?.receivedMonths,
      note: incNote.trim() || undefined,
    });
    setIncomeModalOpen(false);
  };

  const activeIncomes = incomes.filter((inc) => isIncomeActiveInMonth(inc, activeMonth));
  const monthExpenseCount = useMemo(
    () => expenses.filter((e) => e.date.startsWith(activeMonth)).length,
    [expenses, activeMonth]
  );

  const filteredCards = useMemo(() => {
    if (cardTypeFilter === 'all') return creditCards;
    return creditCards.filter((c) => (c.cardType ?? 'credit') === cardTypeFilter);
  }, [creditCards, cardTypeFilter]);

  const cardWalletSummary = useMemo(() => {
    let totalLimit = 0;
    let totalUsed = 0;
    let totalThisMonthDue = 0;
    for (const card of creditCards) {
      const usage = getCreditCardUsage(card, items, activeMonth, expenses, cardPayments, receivables);
      totalLimit += card.creditLimit;
      totalUsed += usage.usedCredit;
      totalThisMonthDue += usage.thisMonthDue;
    }
    const totalAvailable = Math.max(0, totalLimit - totalUsed);
    const utilizationPct = totalLimit > 0 ? Math.min(100, (totalUsed / totalLimit) * 100) : 0;
    return { totalLimit, totalUsed, totalAvailable, totalThisMonthDue, utilizationPct };
  }, [creditCards, items, expenses, cardPayments, receivables, activeMonth]);

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Sub-tab Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/10">
          {(
            [
              { id: 'debts', label: t(lang, 'subDebts'), count: summary.entries.length },
              { id: 'cards', label: t(lang, 'subCards'), count: creditCards.length },
              {
                id: 'loans',
                label: isEn ? 'Installment Loans' : 'สินเชื่อผ่อน',
                count: loanLines.length,
              },
              { id: 'income', label: t(lang, 'subIncome'), count: activeIncomes.length },
              {
                id: 'expenses',
                label: isEn ? 'Daily Spend' : 'รายจ่ายประจำวัน',
                count: monthExpenseCount,
              },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSubTabChange(tab.id)}
                className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/45'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {subTab === 'debts' && (
          <button
            type="button"
            onClick={() => onOpenAddDebt(ledgerFilter === 'all' ? 'fixed' : ledgerFilter)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Add Debt Item' : 'เพิ่มรายการหนี้'}
          </button>
        )}

        {subTab === 'cards' && (
          <button
            type="button"
            onClick={openAddCard}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Add Card / Credit Line' : 'เพิ่มบัตรเครดิต / วงเงิน'}
          </button>
        )}

        {subTab === 'loans' && (
          <button
            type="button"
            onClick={() => setOpenAddLoanTrigger((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Add Installment Loan' : 'เพิ่มวงเงินสินเชื่อผ่อน'}
          </button>
        )}

        {subTab === 'income' && (
          <button
            type="button"
            onClick={openAddIncome}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {isEn ? 'Add Income' : 'เพิ่มแหล่งรายได้'}
          </button>
        )}
      </div>

      {/* Sub-Tab 1: Debt Ledger */}
      {subTab === 'debts' && (
        <DebtLedger
          summary={summary}
          lang={lang}
          creditCards={creditCards}
          loanLines={loanLines}
          filter={ledgerFilter}
          onFilterChange={onLedgerFilterChange}
          onTogglePaid={onTogglePaid}
          onEditItem={onEditItem}
          onDeleteItem={onDeleteItem}
          onOpenAdd={(cat) => onOpenAddDebt(cat)}
          onOpenEarlyPayoff={
            onConfirmEarlyPayoff ? (item) => setEarlyPayoffTargetId(item.id) : undefined
          }
        />
      )}

      {/* Sub-Tab 3: Installment Loans */}
      {subTab === 'loans' && onSaveLoanLine && onDeleteLoanLine && onSaveLoanDrawdown && onAddExtraPrepayment && onDeleteExtraPrepayment && onPayLoanInstallments && (
        <InstallmentLoansPanel
          lang={lang}
          activeMonth={activeMonth}
          loanLines={loanLines}
          items={items}
          loanPayments={loanPayments}
          assets={assets}
          defaultCashAssetId={defaultCashAssetId}
          hasCashAccounts={hasCashAccounts}
          spendableCash={spendableCash}
          onSaveLoanLine={onSaveLoanLine}
          onDeleteLoanLine={onDeleteLoanLine}
          onSaveDrawdown={onSaveLoanDrawdown}
          onDeleteDrawdown={onDeleteItem}
          onAddExtraPrepayment={onAddExtraPrepayment}
          onDeleteExtraPrepayment={onDeleteExtraPrepayment}
          onPayLoanInstallments={onPayLoanInstallments}
          onDeleteLoanPayment={onDeleteLoanPayment}
          onTogglePaid={onTogglePaid}
          onOpenEarlyPayoff={(item) => setEarlyPayoffTargetId(item.id)}
          openAddTrigger={openAddLoanTrigger}
        />
      )}

      {/* Sub-Tab 4: Daily Expenses & Living Budget */}
      {subTab === 'expenses' && (
        <DailyExpensePanel
          lang={lang}
          activeMonth={activeMonth}
          livingExpense={livingExpense}
          expenses={expenses}
          creditCards={creditCards}
          assets={assets}
          defaultCashAssetId={defaultCashAssetId}
          categoryBudgets={categoryBudgets}
          expensePresets={expensePresets}
          defaultDate={defaultExpenseDate}
          onSaveExpense={onSaveExpense}
          onDeleteExpense={onDeleteExpense}
          onAddPreset={onAddPreset}
          onDeletePreset={onDeletePreset}
          onUpdateLivingBudget={onChangeLivingExpense}
          onUpdateCategoryBudget={onUpdateCategoryBudget}
        />
      )}

      {/* Sub-Tab 2: Credit Cards & Credit Lines Wallet */}
      {subTab === 'cards' && (
        <div className="space-y-5">
          {creditCards.length === 0 ? (
            <section className="glass-panel rounded-[28px] p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-sky-500/12 dark:bg-[#FAF8EC]/15 text-sky-700 dark:text-[#FAF8EC] mx-auto flex items-center justify-center">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-base font-medium text-slate-900 dark:text-white">
                {isEn ? 'No credit cards or credit lines added yet' : 'ยังไม่มีบัตรเครดิตหรือวงเงินที่บันทึกไว้'}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 max-w-md mx-auto leading-relaxed">
                {isEn
                  ? 'Add credit cards, cash cards, or PayLater lines to track credit limits, current debt balances, APR, and monthly billing cycles.'
                  : 'เพิ่มบัตรเครดิต บัตรกดเงินสด หรือวงเงินผ่อน เพื่อระบุประเภทบัตร วงเงินรวม ยอดหนี้คงค้าง วันตัดรอบ และยอดจ่ายแยกตามแต่ละใบ'}
              </p>
              <button
                type="button"
                onClick={openAddCard}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {isEn ? 'Add First Card' : 'เพิ่มบัตรใบแรก'}
              </button>
            </section>
          ) : (
            <>
              {/* Credit Wallet Summary Strip */}
              <section className="glass-panel rounded-[26px] p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-white/55">
                      {isEn ? 'Total Credit Limit' : 'วงเงินรวมทุกบัตร'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
                      {formatTHB(cardWalletSummary.totalLimit)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-white/55">
                      {isEn ? 'Total Balance Used' : 'ยอดหนี้ / ใช้ไปรวม'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-amber-700 dark:text-amber-300">
                      {formatTHB(cardWalletSummary.totalUsed)}
                      <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-white/55">
                        ({Math.round(cardWalletSummary.utilizationPct)}%)
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-white/55">
                      {isEn ? 'Total Available' : 'วงเงินคงเหลือรวม'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatTHB(cardWalletSummary.totalAvailable)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-white/55">
                      {isEn ? 'Card Bills This Month' : 'บิลบัตรรวมเดือนนี้'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-sky-700 dark:text-[#FAF8EC]">
                      {formatTHB(cardWalletSummary.totalThisMonthDue)}
                    </div>
                  </div>
                </div>

                {/* Card Type Filter Bar */}
                <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCardTypeFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                      cardTypeFilter === 'all'
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                        : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white border border-slate-900/10 dark:border-white/10'
                    }`}
                  >
                    {t(lang, 'all')} ({creditCards.length})
                  </button>
                  {CARD_TYPES.map((type) => {
                    const count = creditCards.filter(
                      (c) => (c.cardType ?? 'credit') === type
                    ).length;
                    if (count === 0) return null;
                    const active = cardTypeFilter === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setCardTypeFilter(type)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                            : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white border border-slate-900/10 dark:border-white/10'
                        }`}
                      >
                        {getCardTypeLabel(type, lang)} ({count})
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredCards.map((card) => {
                  const usage = getCreditCardUsage(
                    card,
                    items,
                    activeMonth,
                    expenses,
                    cardPayments,
                    receivables
                  );
                  const toneObj =
                    CARD_TONES.find((ct) => ct.value === card.tone) ?? CARD_TONES[0];
                  const isIvory = card.tone === 'ivory';
                  const typeLabel = getCardTypeLabel(card.cardType ?? 'credit', lang);
                  const networkLabel = getCardNetworkLabel(card.network);

                  return (
                    <article
                      key={card.id}
                      className={`rounded-[26px] p-6 flex flex-col justify-between gap-5 card-lift ${toneObj.className}`}
                    >
                      <div className="space-y-2">
                        {/* Quiet Metadata Header: Type · Network · Last 4 */}
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`text-[11px] font-medium flex items-center gap-1.5 flex-wrap ${
                              isIvory ? 'text-[#57564F]' : 'text-white/60'
                            }`}
                          >
                            <span>{typeLabel}</span>
                            {networkLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono font-semibold">{networkLabel}</span>
                              </>
                            )}
                            {card.last4 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">•••• {card.last4}</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditCard(card)}
                              aria-label={`Edit ${card.name}`}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                isIvory
                                  ? 'text-[#57564F] hover:text-[#181816] hover:bg-[#181816]/10'
                                  : 'text-white/55 hover:text-white hover:bg-white/10'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCard(card.id)}
                              aria-label={`Delete ${card.name}`}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                isIvory
                                  ? 'text-[#57564F] hover:text-rose-700 hover:bg-rose-500/10'
                                  : 'text-white/55 hover:text-rose-300 hover:bg-rose-500/15'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="text-base font-semibold truncate">{card.name}</div>
                          <div
                            className={`text-xs mt-0.5 flex items-center gap-1.5 flex-wrap ${
                              isIvory ? 'text-[#57564F]' : 'text-white/60'
                            }`}
                          >
                            {card.bank && <span>{card.bank}</span>}
                            {card.bank && <span aria-hidden="true">·</span>}
                            <span>
                              {isCardRolloverEnabled(card)
                                ? isEn
                                  ? `Cycle ${formatDateDisplay(usage.cycleWindow.periodStart, lang)} – ${formatDateDisplay(usage.cycleWindow.periodEnd, lang)} · Due ${card.dueDay} · Auto rollover`
                                  : `รอบบิล ${formatDateDisplay(usage.cycleWindow.periodStart, lang)} – ${formatDateDisplay(usage.cycleWindow.periodEnd, lang)} · จ่าย ${card.dueDay} · เลยวันตัดรอบยกไปเดือนหน้า`
                                : isEn
                                ? `Closes ${card.statementDay} · Due ${card.dueDay} · Calendar month`
                                : `สรุปยอด ${card.statementDay} · จ่าย ${card.dueDay} · นับตามเดือนปฏิทิน`}
                            </span>
                            {card.apr !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  APR {card.apr}%
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div
                          className={`text-[11px] ${
                            isIvory ? 'text-[#57564F]' : 'text-white/55'
                          }`}
                        >
                          {isEn ? 'Available Credit' : 'วงเงินคงเหลือ'}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-3xl font-semibold leading-none">
                          {formatNumber(usage.availableCredit)}
                          <sup className="text-xs font-normal opacity-70 ml-0.5">฿</sup>
                        </div>

                        <div className="mt-4 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className={isIvory ? 'text-[#57564F]' : 'text-white/60'}>
                              {isEn ? 'Used' : 'ใช้ไป'} {formatTHB(usage.usedCredit)} /{' '}
                              {formatTHB(card.creditLimit)}
                            </span>
                            <span className="font-mono font-medium">
                              {Math.round(usage.utilizationPct)}%
                            </span>
                          </div>
                          <div
                            className={`h-1.5 w-full rounded-full overflow-hidden ${
                              isIvory ? 'bg-[#181816]/12' : 'bg-white/15'
                            }`}
                          >
                            <div
                              style={{ width: `${usage.utilizationPct}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                usage.utilizationPct >= 80
                                  ? 'bg-rose-400'
                                  : isIvory
                                  ? 'bg-[#181816]'
                                  : 'bg-[#FAF8EC]'
                              }`}
                            />
                          </div>

                          {(usage.initialUsed > 0 ||
                            usage.linkedUsedCredit > 0 ||
                            usage.cycleExpenseTotal > 0 ||
                            usage.openCycleExpenseTotal > 0 ||
                            usage.receivableUsedCredit > 0) && (
                            <div
                              className={`text-[10px] font-mono tabular-nums flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 pt-0.5 ${
                                isIvory ? 'text-[#57564F]' : 'text-white/50'
                              }`}
                            >
                              {usage.initialUsed > 0 && (
                                <span>
                                  {isEn ? 'Balance:' : 'ยอดค้าง:'} {formatTHB(usage.initialUsed)}
                                </span>
                              )}
                              {usage.linkedUsedCredit > 0 && (
                                <span>
                                  {isEn ? 'Linked:' : 'ผ่อนที่ผูก:'}{' '}
                                  {formatTHB(usage.linkedUsedCredit)}
                                </span>
                              )}
                              {usage.cycleExpenseTotal > 0 && (
                                <span>
                                  {isEn ? 'Cycle swipes:' : 'รูดรอบบิลนี้:'}{' '}
                                  {formatTHB(usage.cycleExpenseTotal)}
                                </span>
                              )}
                              {usage.openCycleExpenseTotal > 0 && (
                                <span>
                                  {isEn ? 'Rolled to next cycle:' : 'ยกไปรอบบิลหน้า:'}{' '}
                                  {formatTHB(usage.openCycleExpenseTotal)}
                                </span>
                              )}
                              {usage.receivableUsedCredit > 0 && (
                                <span
                                  className={
                                    isIvory ? 'text-amber-800 font-medium' : 'text-amber-300'
                                  }
                                >
                                  {isEn ? 'Lent out:' : 'ให้เพื่อนยืม:'}{' '}
                                  <span className="sensitive-value">
                                    {formatTHB(usage.receivableUsedCredit)}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}

                          {/* Linked Card Installments with 1-click Early Lump-Sum Payoff */}
                          {onConfirmEarlyPayoff && (() => {
                            const cardInstallments = usage.linkedItems.filter(
                              (inst) => inst.category === 'installment'
                            );
                            if (cardInstallments.length === 0) return null;
                            return (
                              <div
                                className={`mt-3 pt-2.5 border-t space-y-1.5 ${
                                  isIvory ? 'border-[#181816]/12' : 'border-white/10'
                                }`}
                              >
                                <div
                                  className={`text-[10px] font-medium uppercase tracking-wider ${
                                    isIvory ? 'text-[#57564F]' : 'text-white/50'
                                  }`}
                                >
                                  {isEn
                                    ? `Card Installments (${cardInstallments.length})`
                                    : `รายการผ่อนในบัตร (${cardInstallments.length})`}
                                </div>
                                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-0.5">
                                  {cardInstallments.map((inst) => {
                                    const quote = calculateEarlyPayoffQuote(inst, activeMonth);
                                    const isClosedEarly = Boolean(inst.earlyPayoff);
                                    if (!isClosedEarly && quote.remainingInstallmentsCleared <= 0) {
                                      return null;
                                    }
                                    return (
                                      <div
                                        key={inst.id}
                                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] ${
                                          isIvory
                                            ? 'bg-[#181816]/[0.05] text-[#181816]'
                                            : 'bg-white/[0.06] text-white'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="font-medium truncate">{inst.name}</div>
                                          <div
                                            className={`text-[10px] font-mono tabular-nums ${
                                              isIvory ? 'text-[#57564F]' : 'text-white/55'
                                            }`}
                                          >
                                            {isClosedEarly
                                              ? isEn
                                                ? `Closed early · ${formatTHB(inst.earlyPayoff!.totalAmount)}`
                                                : `ปิดยอดตัดจบแล้ว · ${formatTHB(inst.earlyPayoff!.totalAmount)}`
                                              : isEn
                                              ? `Close: ${formatTHB(quote.totalPayoff)} (${quote.remainingInstallmentsCleared} mos left)`
                                              : `ปิดจบ: ${formatTHB(quote.totalPayoff)} (เหลือ ${quote.remainingInstallmentsCleared} งวด)`}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setEarlyPayoffTargetId(inst.id)}
                                          className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                                            isClosedEarly
                                              ? isIvory
                                                ? 'bg-emerald-800/15 text-emerald-900 hover:bg-emerald-800/25'
                                                : 'bg-emerald-400/20 text-emerald-200 hover:bg-emerald-400/30'
                                              : isIvory
                                              ? 'bg-amber-900/15 text-amber-900 hover:bg-amber-900/25'
                                              : 'bg-amber-300/20 text-amber-200 border border-amber-300/25 hover:bg-amber-300/30'
                                          }`}
                                        >
                                          <Scissors className="w-2.5 h-2.5" aria-hidden="true" />
                                          {isClosedEarly
                                            ? isEn
                                              ? 'Details'
                                              : 'ดู/ยกเลิก'
                                            : isEn
                                            ? 'Close Early'
                                            : 'ปิดยอดตัดจบ'}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div
                        className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
                          isIvory ? 'border-[#181816]/12' : 'border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className={isIvory ? 'text-[#57564F]' : 'text-white/60'}>
                            {isEn ? 'Due this mo' : 'จ่ายเดือนนี้'} (
                            {usage.activeCount + usage.cycleExpenses.length}):{' '}
                          </span>
                          <span className="font-mono tabular-nums font-semibold">
                            {formatTHB(usage.thisMonthDue)}
                          </span>
                          {usage.monthPaidAmount > 0 && (
                            <span
                              className={`ml-1.5 text-[10px] font-mono ${
                                isIvory ? 'text-emerald-800' : 'text-emerald-300'
                              }`}
                            >
                              ({isEn ? 'Paid' : 'จ่ายแล้ว'} {formatTHB(usage.monthPaidAmount)})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {(usage.thisMonthDue > 0 || usage.usedCredit > 0) && (
                            <button
                              type="button"
                              onClick={() =>
                                openPayCardModal(
                                  card,
                                  usage.thisMonthDue > 0 ? usage.thisMonthDue : usage.usedCredit
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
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
                            onClick={() => onOpenQuickExpenseForCard(card.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                              isIvory
                                ? 'bg-[#181816]/10 text-[#181816] hover:bg-[#181816]/18'
                                : 'bg-white/10 text-white hover:bg-white/18'
                            }`}
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            {isEn ? 'Swipe' : 'รูดบัตร'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenAddDebt('installment', card.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                              isIvory
                                ? 'bg-[#181816] text-[#FAF8EC] hover:bg-[#2B2A27]'
                                : 'bg-[#FAF8EC] text-[#181816] hover:bg-white'
                            }`}
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            {isEn ? 'Debt' : 'เพิ่มผ่อน'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Sub-Tab 3: Multi-Income Ledger */}
      {subTab === 'income' && (
        <section className="glass-panel rounded-[28px] overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Income Sources' : 'แหล่งรายได้'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">
                {isEn
                  ? 'Track salary, freelance, or one-off bonuses — total updates Headroom automatically.'
                  : 'บันทึกเงินเดือนประจำ รายได้เสริม หรือโบนัส ระบบจะรวมเป็นรายได้ของแต่ละเดือนให้อัตโนมัติ'}
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500 dark:text-white/55">
                {isEn ? 'Total this month' : 'รวมรายได้เดือนนี้'}
              </div>
              <div className="font-mono tabular-nums text-xl font-semibold text-sky-700 dark:text-[#FAF8EC]">
                {formatTHB(summary.totalIncome)}
              </div>
            </div>
          </div>

          {incomes.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <Banknote className="w-7 h-7 text-sky-600 dark:text-[#FAF8EC]/70 mx-auto" aria-hidden="true" />
              <p className="text-sm text-slate-700 dark:text-white/70">
                {isEn ? 'No income entries yet' : 'ยังไม่มีรายการรายได้'}
              </p>
              <button
                type="button"
                onClick={openAddIncome}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? 'Add First Income' : 'เพิ่มรายได้แรก'}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
              {incomes.map((inc) => {
                const activeNow = isIncomeActiveInMonth(inc, activeMonth);
                const depositRec = inc.receivedMonths?.[activeMonth];
                const linkedAsset = cashAssets.find(
                  (a) => a.id === (depositRec?.assetId ?? inc.depositAssetId)
                );
                return (
                  <li
                    key={inc.id}
                    className="px-6 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-white/75 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-medium truncate ${
                            activeNow ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-white/45'
                          }`}
                        >
                          {inc.name}
                        </span>
                        {!activeNow && (
                          <span className="text-[11px] text-slate-400 dark:text-white/40">
                            ({isEn ? 'Not in this month' : 'ไม่อยู่ในเดือนนี้'})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-white/55 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          {inc.recurring
                            ? isEn
                              ? 'Recurring monthly'
                              : 'ประจำทุกเดือน'
                            : isEn
                            ? 'One-off income'
                            : 'รายได้เฉพาะเดือนนี้'}
                        </span>
                        {linkedAsset && (
                          <>
                            <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                              ·
                            </span>
                            <span className="text-slate-700 dark:text-white/70">
                              {isEn
                                ? `To ${linkedAsset.name}`
                                : `เข้าบัญชี ${linkedAsset.name}`}
                            </span>
                          </>
                        )}
                        {inc.receiveDate && (
                          <>
                            <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                              ·
                            </span>
                            <span>{formatDateDisplay(inc.receiveDate, lang)}</span>
                          </>
                        )}
                        {depositRec && (
                          <>
                            <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                              ·
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {isEn
                                ? `Deposited ${formatDateDisplay(depositRec.receivedAt, lang)}`
                                : `รับเข้าบัญชีแล้ว (${formatDateDisplay(depositRec.receivedAt, lang)})`}
                            </span>
                          </>
                        )}
                        {inc.note && (
                          <>
                            <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                              ·
                            </span>
                            <span className="truncate max-w-[180px]">{inc.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono tabular-nums text-base font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
                        +{formatTHB(inc.amount)}
                      </span>

                      {activeNow && inc.amount > 0 && (
                        depositRec ? (
                          <button
                            type="button"
                            onClick={() => onToggleIncomeDeposit(inc.id, activeMonth)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:text-slate-950 dark:hover:text-white bg-emerald-500/12 hover:bg-slate-900/10 dark:hover:bg-white/10 border border-emerald-600/25 dark:border-emerald-400/25 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                            title={
                              isEn
                                ? 'Click to undo deposit and reverse bank balance'
                                : 'คลิกเพื่อยกเลิกการรับเงินและหักยอดเดิมออกจากบัญชี'
                            }
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{isEn ? 'Deposited' : 'รับแล้ว'}</span>
                            <RotateCcw className="w-3 h-3 opacity-65 shrink-0" aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onToggleIncomeDeposit(inc.id, activeMonth)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                            title={
                              isEn
                                ? 'Deposit this income into linked cash/bank account'
                                : 'บวกยอดรายรับนี้เข้าบัญชีเงินสด/ธนาคารที่ผูกไว้'
                            }
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{isEn ? 'Deposit' : 'รับเข้าบัญชี'}</span>
                          </button>
                        )
                      )}

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEditIncome(inc)}
                          aria-label={`Edit ${inc.name}`}
                          className="p-2 text-slate-500 dark:text-white/50 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteIncome(inc.id)}
                          aria-label={`Delete ${inc.name}`}
                          className="p-2 text-slate-500 dark:text-white/50 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/15 rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Add / Edit Credit Card Modal */}
      {cardModalOpen && (
        <ModalPortal onClose={() => setCardModalOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={() => setCardModalOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full sm:max-w-lg glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
                <h2 className="text-base font-semibold">
                  {editingCard
                    ? isEn
                      ? 'Edit Credit Card / Line'
                      : 'แก้ไขบัตรเครดิต / วงเงิน'
                    : isEn
                    ? 'Add Credit Card / Line'
                    : 'เพิ่มบัตรเครดิต / วงเงิน'}
                </h2>
                <button
                  type="button"
                  onClick={() => setCardModalOpen(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleCardSubmit} className="p-6 space-y-4 overflow-y-auto">
              {/* Card / Account Type Selector */}
              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Account Type' : 'ประเภทบัตร / วงเงิน'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {CARD_TYPES.map((type) => {
                    const active = cardType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => handleCardTypeSelect(type)}
                        className={`px-2.5 py-2 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC]'
                            : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        {getCardTypeLabel(type, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Card / Line Name' : 'ชื่อบัตร / วงเงิน'}
                  </span>
                  <input
                    type="text"
                    value={cardName}
                    onChange={(e) => {
                      setCardName(e.target.value);
                      if (cardError) setCardError('');
                    }}
                    placeholder={
                      cardType === 'cash'
                        ? 'เช่น K-Express Cash, Umay+'
                        : cardType === 'paylater'
                        ? 'เช่น SPayLater, Line BK'
                        : 'เช่น KBank Platinum, SCB Up2Me'
                    }
                    autoFocus
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Bank / Provider (Optional)' : 'ธนาคาร / ผู้ให้บริการ'}
                  </span>
                  <input
                    type="text"
                    value={cardBank}
                    onChange={(e) => setCardBank(e.target.value)}
                    placeholder="เช่น กสิกรไทย, SCB, KTC"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>
              </div>

              {/* Credit Limit + Current / Existing Balance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Total Credit Limit (THB)' : 'วงเงินทั้งหมด (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cardLimitRaw}
                      onChange={(e) => {
                        setCardLimitRaw(sanitizeDecimalInput(e.target.value));
                        if (cardError) setCardError('');
                      }}
                      placeholder="100000.00"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Current Used Debt (Optional)' : 'ยอดหนี้ที่ใช้ไปปัจจุบัน (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cardInitialUsedRaw}
                      onChange={(e) =>
                        setCardInitialUsedRaw(sanitizeDecimalInput(e.target.value))
                      }
                      placeholder="0.00"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              </div>

              {/* Network · Last 4 Digits · APR */}
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Network' : 'เครือข่าย'}
                  </span>
                  <select
                    value={cardNetwork}
                    onChange={(e) => setCardNetwork(e.target.value as CardNetwork)}
                    className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white bg-white/80 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                  >
                    {CARD_NETWORKS.map((net) => (
                      <option key={net.value} value={net.value} className="bg-white/95 dark:bg-[#1C1B19] text-slate-900 dark:text-white">
                        {net.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Last 4 Digits' : 'เลขท้าย 4 ตัว'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    placeholder="4821"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'APR (%/yr)' : 'ดอกเบี้ย (%/ปี)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={cardAprRaw}
                    onChange={(e) => setCardAprRaw(e.target.value)}
                    placeholder="16"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Statement Date' : 'วันสรุปยอด (ปฏิทิน)'}
                  </span>
                  <ThaiDatePicker
                    value={cardStatementDate}
                    onChange={setCardStatementDate}
                    lang={lang}
                    allowClear={false}
                  />
                </div>
                <div>
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Payment Due Date' : 'วันครบกำหนดจ่าย'}
                  </span>
                  <ThaiDatePicker
                    value={cardDueDate}
                    onChange={setCardDueDate}
                    lang={lang}
                    allowClear={false}
                  />
                </div>
              </div>

              {/* Per-card statement-date rollover switch */}
              <div className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-sky-500/[0.07] dark:bg-white/[0.05] border border-sky-600/20 dark:border-white/12">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-medium text-slate-900 dark:text-white">
                    {isEn
                      ? 'Auto-rollover after statement date'
                      : 'ยกยอดไปเดือนหน้าเมื่อเลยวันสรุปยอด'}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-white/60">
                    {cardRolloverAfterStatement
                      ? isEn
                        ? `Swipes & installments after day ${
                            cardStatementDate ? Number(cardStatementDate.slice(8, 10)) || 15 : 15
                          } automatically roll to the next billing month.`
                        : `รูดบัตรหรือเริ่มผ่อนหลังวันที่ ${
                            cardStatementDate ? Number(cardStatementDate.slice(8, 10)) || 15 : 15
                          } จะยกไปรอบบิลเดือนถัดไปอัตโนมัติ`
                      : isEn
                      ? 'Off — transactions stay in their calendar month.'
                      : 'ปิดไว้ — นับยอดรูดและรายการผ่อนตามเดือนปฏิทินตรงตัว'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cardRolloverAfterStatement}
                  aria-label={
                    isEn
                      ? 'Toggle auto-rollover after statement date'
                      : 'เปิด-ปิดการยกยอดไปเดือนหน้าเมื่อเลยวันสรุปยอด'
                  }
                  onClick={() => setCardRolloverAfterStatement((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-0.5 ${
                    cardRolloverAfterStatement
                      ? 'bg-sky-600 dark:bg-[#FAF8EC]'
                      : 'bg-slate-900/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 rounded-full transition-transform shadow-sm ${
                      cardRolloverAfterStatement
                        ? 'translate-x-[22px] bg-white dark:bg-[#181816]'
                        : 'translate-x-[3px] bg-white dark:bg-white/80'
                    }`}
                  />
                </button>
              </div>

              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Card Tone' : 'โทนสีหน้าบัตร'}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {CARD_TONES.map((tone) => (
                    <button
                      key={tone.value}
                      type="button"
                      onClick={() => setCardTone(tone.value)}
                      className={`px-2 py-2 text-xs rounded-xl border transition-colors cursor-pointer ${
                        cardTone === tone.value
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC] font-medium'
                          : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/[0.12]'
                      }`}
                    >
                      {isEn ? tone.labelEn : tone.labelTh}
                    </button>
                  ))}
                </div>
              </div>

              {cardError && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{cardError}</p>}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCardModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
                >
                  {editingCard
                    ? isEn
                      ? 'Save'
                      : 'บันทึก'
                    : isEn
                    ? 'Add Card'
                    : 'เพิ่มบัตร'}
                </button>
              </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Add / Edit Income Modal */}
      {incomeModalOpen && (
        <ModalPortal onClose={() => setIncomeModalOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={() => setIncomeModalOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full sm:max-w-md glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
                <h2 className="text-base font-semibold">
                  {editingIncome
                    ? isEn
                      ? 'Edit Income'
                      : 'แก้ไขรายได้'
                    : isEn
                    ? 'Add Income Source'
                    : 'เพิ่มแหล่งรายได้'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIncomeModalOpen(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleIncomeSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-1 p-1 bg-white/80 dark:bg-black/30 border border-slate-900/10 dark:border-white/10 rounded-full">
                <button
                  type="button"
                  onClick={() => setIncRecurring(true)}
                  className={`py-2 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                    incRecurring ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]' : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Recurring Monthly' : 'รายได้ประจำทุกเดือน'}
                </button>
                <button
                  type="button"
                  onClick={() => setIncRecurring(false)}
                  className={`py-2 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                    !incRecurring ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]' : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'One-Off' : 'รายได้เฉพาะรอบนี้'}
                </button>
              </div>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Income Name' : 'ชื่อแหล่งรายได้'}
                </span>
                <input
                  type="text"
                  value={incName}
                  onChange={(e) => {
                    setIncName(e.target.value);
                    if (incError) setIncError('');
                  }}
                  placeholder={isEn ? 'e.g. Salary, Freelance, Bonus' : 'เช่น เงินเดือน, ฟรีแลนซ์, โบนัส'}
                  autoFocus
                  className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Amount (THB)' : 'จำนวนเงิน (บาท)'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={incAmountRaw}
                  onChange={(e) => {
                    setIncAmountRaw(sanitizeDecimalInput(e.target.value));
                    if (incError) setIncError('');
                  }}
                  placeholder="45000.00"
                  className="w-full px-4 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              <div>
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Pay Date (Calendar)' : 'วันที่รับเงิน (ปฏิทิน)'}
                </span>
                <ThaiDatePicker value={incDate} onChange={setIncDate} lang={lang} />
              </div>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn
                    ? 'Deposit Into Bank / Cash Account (Optional)'
                    : 'บัญชีรับเงินสด / ธนาคาร (ไม่บังคับ)'}
                </span>
                <div className="relative">
                  <Wallet
                    className="w-3.5 h-3.5 text-slate-500 dark:text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <select
                    value={incDepositAssetId}
                    onChange={(e) => setIncDepositAssetId(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                  >
                    <option value="" className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                      {isEn
                        ? 'Do not link account (monthly budget only)'
                        : 'ไม่ผูกบัญชี (ใช้คำนวณรายรับรายเดือนอย่างเดียว)'}
                    </option>
                    {cashAssets.map((asset) => (
                      <option
                        key={asset.id}
                        value={asset.id}
                        className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                      >
                        {asset.name} ({formatTHB(asset.amount)})
                      </option>
                    ))}
                  </select>
                </div>
                {cashAssets.length === 0 && (
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-white/45">
                    {isEn
                      ? 'Add a cash or bank account in Wealth to enable 1-click deposit.'
                      : 'เพิ่มบัญชีเงินสด/ธนาคารในแท็บสินทรัพย์ เพื่อใช้ปุ่มรับเงินเข้าบัญชีอัตโนมัติ'}
                  </p>
                )}
              </label>

              <label className="block">
                <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                  {isEn ? 'Note (Optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={incNote}
                  onChange={(e) => setIncNote(e.target.value)}
                  placeholder={isEn ? 'Short note' : 'เช่น หลังหักประกันสังคม'}
                  className="w-full px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              {incError && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{incError}</p>}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIncomeModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
                >
                  {editingIncome
                    ? isEn
                      ? 'Save'
                      : 'บันทึก'
                    : isEn
                    ? 'Add Income'
                    : 'เพิ่มรายได้'}
                </button>
              </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
      {/* Pay Credit Card Bill Modal */}
      {payingCard && (
        <ModalPortal onClose={() => setPayingCard(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
            onClick={() => setPayingCard(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-card-modal-title"
          >
            <div
              className="w-full sm:max-w-md glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 shrink-0">
                <div>
                  <h2 id="pay-card-modal-title" className="text-base font-semibold">
                    {isEn ? 'Pay Credit Card Bill' : 'ชำระบิลบัตรเครดิต'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">{payingCard.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingCard(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handlePayCardSubmit} className="p-6 space-y-4 overflow-y-auto">
                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Payment Amount (THB)' : 'จำนวนเงินที่ชำระ (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoFocus
                      value={payAmountRaw}
                      onChange={(e) => {
                        setPayAmountRaw(sanitizeDecimalInput(e.target.value));
                        if (payError) setPayError('');
                      }}
                      placeholder="0.00"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Pay From Cash / Bank Account' : 'ตัดเงินจากบัญชีเงินสด / ธนาคาร'}
                  </span>
                  <div className="relative">
                    <Wallet
                      className="w-3.5 h-3.5 text-slate-500 dark:text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      value={payAssetId}
                      onChange={(e) => setPayAssetId(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 cursor-pointer"
                    >
                      <option value="" className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white">
                        {isEn
                          ? 'Record card payment only (no account deduction)'
                          : 'บันทึกแค่ลดยอดบัตร (ไม่ตัดยอดบัญชีเงินสด)'}
                      </option>
                      {cashAssets.map((asset) => (
                        <option
                          key={asset.id}
                          value={asset.id}
                          className="bg-white/95 dark:bg-[#1B1A18] text-slate-900 dark:text-white"
                        >
                          {asset.name} ({formatTHB(asset.amount)})
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <div>
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Payment Date' : 'วันที่ชำระ'}
                  </span>
                  <ThaiDatePicker
                    value={payDate}
                    onChange={(val) => setPayDate(val ?? getTodayDateKey())}
                    lang={lang}
                    allowClear={false}
                  />
                </div>

                <label className="block">
                  <span className="block text-xs text-slate-700 dark:text-white/70 mb-1.5">
                    {isEn ? 'Note (Optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder={isEn ? 'e.g. Full statement payment' : 'เช่น จ่ายเต็มจำนวนรอบบิล'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                {payingCardUnpaidEntries.length > 0 && (
                  <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payMarkLinkedBills}
                      onChange={(e) => setPayMarkLinkedBills(e.target.checked)}
                      className="mt-0.5 rounded accent-sky-600 dark:accent-[#FAF8EC]"
                    />
                    <span className="text-xs text-slate-700 dark:text-white/80 leading-relaxed">
                      {isEn
                        ? `Also mark ${payingCardUnpaidEntries.length} linked card bill(s) paid for this month (${formatTHB(payingCardUnpaidTotal)} · no double cash deduction)`
                        : `ติ๊กจ่ายรายการผ่อน/บิลบนบัตรเดือนนี้ด้วย (${payingCardUnpaidEntries.length} รายการ · ${formatTHB(payingCardUnpaidTotal)} ไม่หักเงินสดซ้ำ)`}
                    </span>
                  </label>
                )}

                {payError && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{payError}</p>}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayingCard(null)}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] rounded-full hover:bg-slate-800 dark:hover:bg-white cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Confirm Payment' : 'ยืนยันชำระบิล'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Credit Card / Installment Early Lump-Sum Payoff Modal */}
      {onConfirmEarlyPayoff && (
        <EarlyPayoffModal
          item={earlyPayoffTarget}
          activeMonth={activeMonth}
          lang={lang}
          creditCard={earlyPayoffCard}
          assets={assets}
          defaultCashAssetId={defaultCashAssetId}
          onClose={() => setEarlyPayoffTargetId(null)}
          onConfirmPayoff={(itemId, payoff) => {
            onConfirmEarlyPayoff(itemId, payoff);
            setEarlyPayoffTargetId(null);
          }}
          onUndoPayoff={
            onUndoEarlyPayoff
              ? (itemId) => {
                  onUndoEarlyPayoff(itemId);
                  setEarlyPayoffTargetId(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
