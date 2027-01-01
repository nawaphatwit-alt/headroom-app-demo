export type DebtCategory = 'fixed' | 'installment' | 'oneoff';

export type InterestType = 'zero' | 'flat' | 'effective';

export type VerdictLevel = 'safe' | 'caution' | 'tight' | 'unconfigured';

export type HeadroomMode = 'live' | 'planned';

export type AppLanguage = 'th' | 'en';

export type CardTone = 'charcoal' | 'ivory' | 'forest' | 'slate';

export type CreditCardType = 'credit' | 'cash' | 'paylater' | 'loan';

export type CardNetwork = 'visa' | 'mastercard' | 'jcb' | 'unionpay' | 'other';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'shopping'
  | 'health'
  | 'entertainment'
  | 'other';

export interface DailyExpenseItem {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Optional linked credit card ID */
  cardId?: string;
  /** Optional linked cash/deposit asset ID for automatic balance deduction */
  assetId?: string;
  /** Optional compressed local slip/receipt photo */
  imageUrl?: string;
  note?: string;
}

export interface ExpensePreset {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
}

export type AssetCategory = 'cash' | 'deposit' | 'investment' | 'gold_crypto' | 'property';

export interface AssetItem {
  id: string;
  name: string;
  category: AssetCategory;
  amount: number;
  /** Whether this asset counts toward liquid emergency fund runway */
  isEmergencyFund: boolean;
  /** Optional bank / broker / platform name */
  institution?: string;
  /** Optional recurring monthly passive yield (interest, rent, dividends) */
  monthlyYield?: number;
  /** Linked recurring income ID if passive yield is synced to monthly incomes */
  linkedIncomeId?: string;
  note?: string;
  /** YYYY-MM-DD */
  updatedAt: string;
}

export interface CardPaymentRecord {
  id: string;
  cardId: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Optional YYYY-MM billing month this payment settles (defaults to date.slice(0, 7)) */
  monthKey?: string;
  /** Optional cash/deposit asset ID deducted when paying this card bill */
  assetId?: string;
  note?: string;
}

export interface AccountTransferRecord {
  id: string;
  fromAssetId: string;
  toAssetId: string;
  fromAssetName: string;
  toAssetName: string;
  amount: number;
  /** Optional transfer fee deducted from source account (2-decimal precision) */
  fee?: number;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
}

export type ReceivableSourceType = 'unlinked' | 'cash' | 'card';

export type ReceivableRepaymentMode = 'flexible' | 'installment';

export interface ReceivableRepayment {
  id: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Optional regular cash/deposit asset ID credited when borrower repays */
  receivedToAssetId?: string;
  /** Optional installment sequence number (1-based) when repaymentMode === 'installment' */
  installmentNumber?: number;
  note?: string;
}

export interface ReceivableItem {
  id: string;
  borrowerName: string;
  title: string;
  principal: number;
  /** YYYY-MM-DD date money was lent or card was swiped */
  lendDate: string;
  /** Optional YYYY-MM-DD target full repayment date (for flexible mode) */
  dueDate?: string;
  repaymentMode: ReceivableRepaymentMode;
  /** Total monthly installments when repaymentMode === 'installment' */
  totalInstallments?: number;
  /** Optional monthly due day (1-31) when repaymentMode === 'installment' */
  dueDay?: number;
  /** Where the lent funds came from: cash account, credit card, or untracked */
  sourceType: ReceivableSourceType;
  /** Regular (non-emergency) cash/deposit asset ID deducted on lending */
  sourceAssetId?: string;
  /** Credit card ID whose used credit / limit reflects unpaid balance */
  sourceCardId?: string;
  /** Recorded repayments (partial, lump-sum, or per-installment) */
  repayments: ReceivableRepayment[];
  note?: string;
  /** Optional compressed local slip/evidence photo */
  imageUrl?: string;
}

export interface IncomeDepositRecord {
  /** Regular cash/deposit asset ID credited for this month */
  assetId: string;
  /** Exact amount deposited into that asset (used for accurate undo) */
  amount: number;
  /** YYYY-MM-DD date when user confirmed receiving funds into account */
  receivedAt: string;
}

export interface IncomeItem {
  id: string;
  name: string;
  amount: number;
  recurring: boolean;
  /** YYYY-MM */
  startMonth: string;
  /** Optional YYYY-MM-DD pay date */
  receiveDate?: string;
  /** Optional regular cash/deposit asset ID where this income is deposited */
  depositAssetId?: string;
  /** Per-month (YYYY-MM) confirmed deposit records for 1-click deposit & exact undo */
  receivedMonths?: Record<string, IncomeDepositRecord>;
  note?: string;
}

export interface CreditCardItem {
  id: string;
  name: string;
  bank?: string;
  /** Card / credit line category */
  cardType?: CreditCardType;
  /** Card network brand (Visa, Mastercard, JCB, etc.) */
  network?: CardNetwork;
  /** Optional last 4 digits */
  last4?: string;
  creditLimit: number;
  /** Optional existing / manual balance currently used on this card */
  initialUsedBalance?: number;
  /** Optional annual interest rate (% APR) */
  apr?: number;
  statementDay: number;
  dueDay: number;
  /** Roll over transactions after statementDay to next billing month (defaults to true) */
  rolloverAfterStatement?: boolean;
  tone: CardTone;
}

export type InstallmentLoanType = 'personal' | 'revolving' | 'asset' | 'goods';

export interface InstallmentLoanLine {
  id: string;
  name: string;
  lender?: string;
  /** Loan category for card-style filtering */
  loanType?: InstallmentLoanType;
  /** Optional last 4 digits of loan account / card */
  last4?: string;
  /** Approved total loan credit limit in THB */
  creditLimit: number;
  /** Optional existing / manual principal currently used outside individual drawdowns */
  initialUsedBalance?: number;
  /** Default interest calculation method for drawdowns */
  defaultInterestType: InterestType;
  /** Default annual interest rate (% APR) */
  defaultInterestRate: number;
  /** Optional monthly statement closing day (1-31) */
  statementDay?: number;
  /** Monthly payment due day (1-31) */
  dueDay: number;
  /** Roll over drawdowns made after statementDay to next billing cycle (defaults to true) */
  rolloverAfterStatement?: boolean;
  tone: CardTone;
  note?: string;
}

export interface LoanExtraPrepayment {
  id: string;
  /** YYYY-MM-DD date of extra principal prepayment */
  date: string;
  /** YYYY-MM billing month where extra principal is deducted */
  monthKey: string;
  /** Extra principal paid in THB */
  amount: number;
  /** Optional regular cash/deposit asset ID deducted */
  assetId?: string;
  note?: string;
}

export interface InstallmentEarlyPayoff {
  /** YYYY-MM-DD date early payoff was executed */
  date: string;
  /** YYYY-MM billing month where payoff is settled */
  monthKey: string;
  /** Remaining principal closed */
  principalClosed: number;
  /** Next-month interest (1 month only) included in payoff */
  nextMonthInterest: number;
  /** Total lump-sum closing amount = principalClosed + nextMonthInterest */
  totalAmount: number;
  /** Total future interest saved by closing early */
  interestSaved: number;
  /** True if settled immediately (e.g. cash account); false if billed to card for monthKey */
  settledImmediately: boolean;
  /** Optional cash/deposit asset ID deducted when settledImmediately is true */
  assetId?: string;
  note?: string;
}

export interface LoanPaymentRecord {
  id: string;
  loanLineId: string;
  debtItemIds: string[];
  monthKey: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Optional cash/deposit asset ID deducted */
  assetId?: string;
  kind: 'installment' | 'prepayment';
  note?: string;
}

export interface GoalItem {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  /** Optional YYYY-MM-DD target date */
  targetDate?: string;
  /** Optional compressed base64 data URL */
  imageUrl?: string;
  note?: string;
}

export interface DebtPaidCashRecord {
  /** Regular (non-emergency) cash/deposit asset ID deducted when marking this month paid */
  assetId: string;
  /** Exact amount deducted from that asset (used for accurate undo) */
  amount: number;
  /** YYYY-MM-DD date when the payment was ticked */
  paidAt: string;
}

export interface DebtItem {
  id: string;
  name: string;
  category: DebtCategory;
  /** Monthly payment amount in THB (auto-calculated if principal + interest specified) */
  amount: number;
  /** YYYY-MM when the item starts (for fixed/installment) or occurs (for oneoff) */
  startMonth: string;
  /** Full YYYY-MM-DD date picked from calendar (first payment date for installments) */
  startDate?: string;
  /** Optional YYYY-MM-DD borrow / contract loan date (distinct from first payment date) */
  loanDate?: string;
  /** Optional billing day of month (1-31) */
  dueDay?: number;
  /** Total number of installments (only for category === 'installment') */
  totalInstallments?: number;
  /** Installments already paid prior to startMonth */
  initialPaidInstallments?: number;
  /** Interest calculation method for installments */
  interestType?: InterestType;
  /** Annual interest rate in % (e.g. 12 for 12%/year) */
  interestRate?: number;
  /** Original principal/cash price before interest */
  principal?: number;
  /** Optional linked credit card ID */
  cardId?: string;
  /** Optional linked installment loan line ID */
  loanLineId?: string;
  /** True when user manually overrode the auto-calculated monthly payment to match actual bank bill */
  customMonthlyPayment?: boolean;
  /** Optional recorded extra principal prepayments (shortens term with fixed payment) */
  extraPrepayments?: LoanExtraPrepayment[];
  /** Optional early lump-sum payoff record (remaining principal + 1 month next interest) */
  earlyPayoff?: InstallmentEarlyPayoff;
  /** Optional compressed base64 photo or slip */
  imageUrl?: string;
  /** YYYY-MM keys marked as paid */
  paidMonths: string[];
  /** Per-month (YYYY-MM) recorded cash-account deductions for exact 1-click undo */
  paidCashRecords?: Record<string, DebtPaidCashRecord>;
  /** Optional short note */
  note?: string;
}

export interface FinanceState {
  /** Legacy fallback base income; live income prefers incomes[] when present */
  monthlyIncome: number;
  livingExpense: number;
  /** User-configurable safe DSR ceiling (%) default 35 */
  safeDsrLimit: number;
  /** User-configurable caution DSR ceiling (%) default 50 */
  cautionDsrLimit: number;
  language: AppLanguage;
  incomes: IncomeItem[];
  creditCards: CreditCardItem[];
  /** Installment loan credit lines (single contract or multi-drawdown revolving lines) */
  loanLines?: InstallmentLoanLine[];
  goals: GoalItem[];
  items: DebtItem[];
  expenses: DailyExpenseItem[];
  assets: AssetItem[];
  emergencyTargetMonths: number;
  expensePresets: ExpensePreset[];
  /** Optional per-category monthly spending caps */
  categoryBudgets?: Partial<Record<ExpenseCategory, number>>;
  /** Remembered default cash/deposit asset for quick expense auto-deduction */
  defaultCashAssetId?: string;
  /** Recorded credit card bill settlements */
  cardPayments?: CardPaymentRecord[];
  /** Recorded installment loan monthly & prepayment settlements */
  loanPayments?: LoanPaymentRecord[];
  /** Recorded internal transfers between assets/accounts (excluded from monthly income/expense) */
  accountTransfers?: AccountTransferRecord[];
  /** Money lent to others / credit card favors owed back to you */
  receivables?: ReceivableItem[];
  headroomMode?: HeadroomMode;
  isSampleData: boolean;
}

export interface UpcomingBillAlert {
  id: string;
  kind: 'debt' | 'card' | 'loan';
  sourceId: string;
  /** Exact YYYY-MM billing month this alert belongs to */
  monthKey: string;
  name: string;
  amount: number;
  dueDate: string;
  daysUntilDue: number;
  urgency: 'overdue' | 'today' | 'soon';
  subtitle: string;
}

export interface LoanCalculation {
  principal: number;
  annualRate: number;
  months: number;
  interestType: InterestType;
  monthlyPayment: number;
  totalPayment: number;
  totalInterest: number;
}

export interface ActiveDebtEntry {
  item: DebtItem;
  isPaid: boolean;
  currentInstallment?: number;
  totalInstallments?: number;
  paidInstallmentCount?: number;
  remainingBalance?: number;
  totalInterest?: number;
  endMonth?: string;
  isFinalMonth?: boolean;
}

export interface MonthSummary {
  monthKey: string;
  headroomMode: HeadroomMode;
  totalIncome: number;
  fixedTotal: number;
  installmentTotal: number;
  oneOffTotal: number;
  scheduledDebt: number;
  cardSwipeDue: number;
  totalDebt: number;
  paidTotal: number;
  unpaidTotal: number;
  /** Extra cash paid this month beyond scheduled bills/swipes (loan prepayments & prior card/loan balance paydowns) */
  extraDebtOutflow: number;
  /** Total real cash actually paid out this month (paid bills + card/loan settlements + extra debt outflow + cash daily spend) */
  actualCashOutflow: number;
  remainingInstallmentBalance: number;
  cashDailySpent: number;
  cardDailySpent: number;
  totalDailySpent: number;
  dailyOverspend: number;
  effectiveLivingExpense: number;
  plannedHeadroom: number;
  liveHeadroom: number;
  headroom: number;
  dsrPercent: number;
  safeDsrLimit: number;
  cautionDsrLimit: number;
  safeExtraMonthly: number;
  verdict: VerdictLevel;
  entries: ActiveDebtEntry[];
  endingItems: DebtItem[];
}
