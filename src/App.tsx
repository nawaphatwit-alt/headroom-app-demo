import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HandCoins,
  HardDrive,
  Home,
  Landmark,
  LayoutGrid,
  Lock,
  Moon,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { AppSidebar } from './components/AppSidebar';
import { BackupTab } from './components/BackupTab';
import { CoverGateway } from './components/CoverGateway';
import { LedgerFilter } from './components/DebtLedger';
import { DebtModal } from './components/DebtModal';
import { DebtsAndCardsTab, DebtsSubTab } from './components/DebtsAndCardsTab';
import { GoalsTab } from './components/GoalsTab';
import { LoanInstallmentPaymentOptions } from './components/InstallmentLoansPanel';
import { ModalPortal } from './components/ModalPortal';
import { MonthlyReportModal } from './components/MonthlyReportModal';
import { AppTab, OverviewTab } from './components/OverviewTab';
import { QuickAlertPayModal, QuickAlertPayPayload } from './components/QuickAlertPayModal';
import { QuickExpenseModal } from './components/QuickExpenseModal';
import { ReceivablesTab } from './components/ReceivablesTab';
import { SettingsTab } from './components/SettingsTab';
import {
  SimulatedDebtPayload,
  SimulatedGoalPayload,
  SimulatorTab,
} from './components/SimulatorTab';
import { TimelineSubView, TimelineTab } from './components/TimelineTab';
import { WealthTab } from './components/WealthTab';
import {
  createEmptyState,
  loadLocalFinanceState,
  loadPrivacyMode,
  saveLocalFinanceState,
  savePrivacyMode,
} from './data/seed';
import {
  AccountTransferRecord,
  AppLanguage,
  AssetItem,
  CardPaymentRecord,
  CreditCardItem,
  DailyExpenseItem,
  DebtCategory,
  DebtItem,
  ExpenseCategory,
  ExpensePreset,
  FinanceState,
  GoalItem,
  HeadroomMode,
  IncomeItem,
  InstallmentEarlyPayoff,
  InstallmentLoanLine,
  LoanExtraPrepayment,
  LoanPaymentRecord,
  ReceivableItem,
  ReceivableRepayment,
  UpcomingBillAlert,
} from './types/debt';
import {
  addMonths,
  applyDeleteLoanPayment,
  applyPayStandaloneDebtAlert,
  applyToggleDebtPaid,
  buildMonthSummary,
  buildReceivablesSummary,
  buildWealthAnalytics,
  formatTHB,
  formatThaiMonthFull,
  getCurrentMonthKey,
  getLoanLineUsage,
  getReceivableMetrics,
  getTodayDateKey,
  isItemActiveInMonth,
  roundCurrency,
} from './utils/debtMath';
import { t, TranslationKey } from './utils/i18n';
import {
  CoverSecurityConfig,
  loadCoverSecurityConfig,
  resetPinToDefault,
  setPinEnabled,
  updatePinCode,
  updateWelcomeProfile,
} from './utils/pinSecurity';

import {
  APP_LOGO_URL,
  applyColorModeToDocument,
  ColorMode,
  createDefaultVisualThemeConfig,
  loadVisualThemeConfig,
  resolveVisualTheme,
  saveVisualThemeConfig,
  ThemeSaveResult,
  VisualThemeConfig,
  VisualThemePresetId,
} from './utils/visualTheme';

const TAB_TITLE_KEY: Record<AppTab, TranslationKey> = {
  overview: 'tabOverview',
  debts: 'tabDebts',
  receivables: 'tabReceivables',
  wealth: 'tabWealth',
  simulator: 'tabSimulator',
  goals: 'tabGoals',
  timeline: 'tabTimeline',
  settings: 'tabSettings',
  backup: 'tabBackup',
};

const TAB_ORDER: AppTab[] = [
  'overview',
  'debts',
  'receivables',
  'wealth',
  'simulator',
  'goals',
  'timeline',
  'settings',
  'backup',
];

type TabTransitionKind = 'panel-enter' | 'slide-right' | 'slide-left';

export default function App() {
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);

  // Finance & Navigation State (initialized immediately from localStorage — zero external APIs)
  const [state, setState] = useState<FinanceState>(() => loadLocalFinanceState());
  const [coverConfig, setCoverConfig] = useState<CoverSecurityConfig>(() =>
    loadCoverSecurityConfig()
  );
  const [visualTheme, setVisualTheme] = useState<VisualThemeConfig>(() =>
    loadVisualThemeConfig()
  );
  const [isCoverOpen, setIsCoverOpen] = useState<boolean>(true);
  const [privacyMode, setPrivacyMode] = useState<boolean>(() => loadPrivacyMode());
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [tabTransition, setTabTransition] = useState<TabTransitionKind>('panel-enter');
  const [debtsSubTab, setDebtsSubTab] = useState<DebtsSubTab>('debts');
  const [timelineSubView, setTimelineSubView] = useState<TimelineSubView>('schedule');
  const [defaultExpenseDate, setDefaultExpenseDate] = useState<string | undefined>(undefined);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [activeMonth, setActiveMonth] = useState<string>(currentMonthKey);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultCategory, setModalDefaultCategory] = useState<DebtCategory>('fixed');
  const [modalDefaultCardId, setModalDefaultCardId] = useState<string | undefined>(undefined);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [quickExpenseCardId, setQuickExpenseCardId] = useState<string | undefined>(undefined);
  const [quickPayAlert, setQuickPayAlert] = useState<UpcomingBillAlert | null>(null);
  const [mobileActionSheetOpen, setMobileActionSheetOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DebtItem | null>(null);
  const [deletedBackup, setDeletedBackup] = useState<DebtItem | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const lang: AppLanguage = state.language;
  const isEn = lang === 'en';
  const headroomMode: HeadroomMode = state.headroomMode ?? 'live';

  // Always persist local state automatically in web app localStorage
  useEffect(() => {
    saveLocalFinanceState(state);
  }, [state]);

  // Persist Privacy Mode & support quick 'P' keyboard toggle outside form inputs
  useEffect(() => {
    savePrivacyMode(privacyMode);
  }, [privacyMode]);

  useEffect(() => {
    if (isCoverOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'p' && e.key !== 'P') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setPrivacyMode((prev) => !prev);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCoverOpen]);

  useEffect(() => {
    if (!deletedBackup) return;
    const timer = window.setTimeout(() => setDeletedBackup(null), 5000);
    return () => window.clearTimeout(timer);
  }, [deletedBackup]);

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => setStatusToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  const resolvedTheme = useMemo(
    () => resolveVisualTheme(visualTheme),
    [visualTheme]
  );

  // Sync Light / Dark Liquid Glass mode to <html> & browser theme-color
  useEffect(() => {
    applyColorModeToDocument(visualTheme.colorMode);
  }, [visualTheme.colorMode]);

  const cardPayments = state.cardPayments ?? [];
  const loanPayments = state.loanPayments ?? [];

  const activeSummary = useMemo(
    () =>
      buildMonthSummary(
        state.items,
        activeMonth,
        state.monthlyIncome,
        state.livingExpense,
        state.safeDsrLimit,
        state.cautionDsrLimit,
        state.incomes,
        state.creditCards,
        state.expenses,
        headroomMode,
        cardPayments,
        loanPayments
      ),
    [
      state.items,
      activeMonth,
      state.monthlyIncome,
      state.livingExpense,
      state.safeDsrLimit,
      state.cautionDsrLimit,
      state.incomes,
      state.creditCards,
      state.expenses,
      headroomMode,
      cardPayments,
      loanPayments,
    ]
  );

  const overviewWealth = useMemo(
    () => buildWealthAnalytics(state, activeSummary, lang),
    [state, activeSummary, lang]
  );

  const hasRegularCashAccounts = useMemo(
    () =>
      state.assets.some(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [state.assets]
  );
  // Liquid Cash = real balance in regular cash/deposit accounts (drops immediately on every bill payment)
  const liquidCashNow = overviewWealth.regularLiquidTotal;
  // Net After All = Liquid Cash minus unpaid non-installment bills & all remaining card/loan/installment balances
  const netCashAfterAllNow = overviewWealth.netCashAfterAllObligations;
  const spendableCashNow = netCashAfterAllNow;

  const overviewReceivablesSummary = useMemo(
    () => buildReceivablesSummary(state.receivables ?? [], activeMonth),
    [state.receivables, activeMonth]
  );

  const timelineSummaries = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) =>
        buildMonthSummary(
          state.items,
          addMonths(currentMonthKey, i),
          state.monthlyIncome,
          state.livingExpense,
          state.safeDsrLimit,
          state.cautionDsrLimit,
          state.incomes,
          state.creditCards,
          state.expenses,
          headroomMode,
          cardPayments,
          loanPayments
        )
      ),
    [
      state.items,
      currentMonthKey,
      state.monthlyIncome,
      state.livingExpense,
      state.safeDsrLimit,
      state.cautionDsrLimit,
      state.incomes,
      state.creditCards,
      state.expenses,
      headroomMode,
      cardPayments,
      loanPayments,
    ]
  );

  const mutateState = (updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => updater(prev));
  };

  const handleChangeBaseIncome = (val: number) => {
    mutateState((prev) => {
      const nextAmount = roundCurrency(Math.max(0, val));
      const recurringIdx = prev.incomes.findIndex(
        (inc) => inc.recurring && !inc.id.startsWith('inc-yield-')
      );
      let nextIncomes: IncomeItem[];

      if (recurringIdx >= 0) {
        nextIncomes = prev.incomes.map((inc, idx) =>
          idx === recurringIdx ? { ...inc, amount: nextAmount } : inc
        );
      } else if (nextAmount > 0) {
        nextIncomes = [
          {
            id: 'inc-primary',
            name: prev.language === 'en' ? 'Primary Salary' : 'เงินเดือนประจำ',
            amount: nextAmount,
            recurring: true,
            startMonth: '2000-01',
          },
          ...prev.incomes,
        ];
      } else {
        nextIncomes = prev.incomes;
      }

      return {
        ...prev,
        monthlyIncome: nextAmount,
        incomes: nextIncomes,
        isSampleData: false,
      };
    });
  };

  const handleSaveIncome = (saved: IncomeItem) => {
    mutateState((prev) => {
      const existing = prev.incomes.find((i) => i.id === saved.id);
      const merged: IncomeItem = existing
        ? {
            ...saved,
            receivedMonths: saved.receivedMonths ?? existing.receivedMonths,
          }
        : saved;
      const nextIncomes = existing
        ? prev.incomes.map((i) => (i.id === saved.id ? merged : i))
        : [merged, ...prev.incomes];
      const primaryRecurring = nextIncomes.find(
        (i) => i.recurring && !i.id.startsWith('inc-yield-')
      );
      return {
        ...prev,
        incomes: nextIncomes,
        monthlyIncome: primaryRecurring ? primaryRecurring.amount : prev.monthlyIncome,
        isSampleData: false,
      };
    });
  };

  const handleToggleIncomeDeposit = (
    incomeId: string,
    monthKey: string,
    overrideAssetId?: string
  ) => {
    const today = getTodayDateKey();
    const income = state.incomes.find((i) => i.id === incomeId);
    if (!income || income.amount <= 0) return;

    const existingRecord = income.receivedMonths?.[monthKey];
    const regularCashAssets = state.assets.filter(
      (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
    );

    if (existingRecord) {
      // Exact reversible undo using the recorded assetId and amount
      const targetAsset = state.assets.find(
        (a) => a.id === existingRecord.assetId && !a.isEmergencyFund
      );
      mutateState((prev) => {
        const nextAssets = targetAsset
          ? prev.assets.map((a) =>
              a.id === targetAsset.id
                ? {
                    ...a,
                    amount: roundCurrency(Math.max(0, a.amount - existingRecord.amount)),
                    updatedAt: today,
                  }
                : a
            )
          : prev.assets;

        const nextIncomes = prev.incomes.map((inc) => {
          if (inc.id !== incomeId) return inc;
          const rest = { ...(inc.receivedMonths ?? {}) };
          delete rest[monthKey];
          return {
            ...inc,
            receivedMonths: Object.keys(rest).length > 0 ? rest : undefined,
          };
        });

        return {
          ...prev,
          assets: nextAssets,
          incomes: nextIncomes,
          isSampleData: false,
        };
      });

      setStatusToast(
        isEn
          ? targetAsset
            ? `Undid deposit of ${formatTHB(existingRecord.amount)} from "${targetAsset.name}".`
            : `Marked "${income.name}" as not yet deposited for this month.`
          : targetAsset
          ? `ยกเลิกการรับเงิน ${formatTHB(existingRecord.amount)} ออกจาก "${targetAsset.name}" แล้ว`
          : `ยกเลิกสถานะรับเงินเข้าบัญชีของ "${income.name}" แล้ว`
      );
      return;
    }

    // Deposit branch: credit a regular (non-emergency) cash/deposit asset
    const preferredId =
      overrideAssetId ||
      income.depositAssetId ||
      state.defaultCashAssetId ||
      regularCashAssets[0]?.id;
    const targetAsset = regularCashAssets.find((a) => a.id === preferredId);

    if (!targetAsset) {
      setStatusToast(
        isEn
          ? 'Add a cash or bank account in Wealth first to deposit income.'
          : 'กรุณาเพิ่มบัญชีเงินสดหรือบัญชีธนาคารในแท็บสินทรัพย์ก่อนรับเงินเข้าบัญชี'
      );
      return;
    }

    const depositAmount = roundCurrency(income.amount);

    mutateState((prev) => {
      const nextAssets = prev.assets.map((a) =>
        a.id === targetAsset.id
          ? {
              ...a,
              amount: roundCurrency(a.amount + depositAmount),
              updatedAt: today,
            }
          : a
      );

      const nextIncomes = prev.incomes.map((inc) => {
        if (inc.id !== incomeId) return inc;
        return {
          ...inc,
          depositAssetId: inc.depositAssetId ?? targetAsset.id,
          receivedMonths: {
            ...(inc.receivedMonths ?? {}),
            [monthKey]: {
              assetId: targetAsset.id,
              amount: depositAmount,
              receivedAt: today,
            },
          },
        };
      });

      return {
        ...prev,
        assets: nextAssets,
        incomes: nextIncomes,
        isSampleData: false,
      };
    });

    setStatusToast(
      isEn
        ? `Deposited +${formatTHB(depositAmount)} into "${targetAsset.name}".`
        : `รับเงินเข้าบัญชี "${targetAsset.name}" แล้ว (+${formatTHB(depositAmount)})`
    );
  };

  const handleDeleteIncome = (incomeId: string) => {
    mutateState((prev) => {
      const nextIncomes = prev.incomes.filter((i) => i.id !== incomeId);
      const primaryRecurring = nextIncomes.find(
        (i) => i.recurring && !i.id.startsWith('inc-yield-')
      );
      return {
        ...prev,
        incomes: nextIncomes,
        monthlyIncome: primaryRecurring ? primaryRecurring.amount : 0,
        isSampleData: false,
      };
    });
  };

  const handleSaveCard = (saved: CreditCardItem) => {
    mutateState((prev) => {
      const exists = prev.creditCards.some((c) => c.id === saved.id);
      const nextCards = exists
        ? prev.creditCards.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...prev.creditCards];
      return { ...prev, creditCards: nextCards, isSampleData: false };
    });
  };

  const handleDeleteCard = (cardId: string) => {
    mutateState((prev) => ({
      ...prev,
      creditCards: prev.creditCards.filter((c) => c.id !== cardId),
      items: prev.items.map((item) =>
        item.cardId === cardId ? { ...item, cardId: undefined } : item
      ),
      expenses: prev.expenses.map((exp) =>
        exp.cardId === cardId ? { ...exp, cardId: undefined } : exp
      ),
      cardPayments: (prev.cardPayments ?? []).filter((p) => p.cardId !== cardId),
      receivables: (prev.receivables ?? []).map((rec) =>
        rec.sourceCardId === cardId
          ? { ...rec, sourceType: 'unlinked', sourceCardId: undefined }
          : rec
      ),
      isSampleData: false,
    }));
  };

  const handleSaveGoal = (saved: GoalItem) => {
    mutateState((prev) => {
      const exists = prev.goals.some((g) => g.id === saved.id);
      const nextGoals = exists
        ? prev.goals.map((g) => (g.id === saved.id ? saved : g))
        : [saved, ...prev.goals];
      return { ...prev, goals: nextGoals, isSampleData: false };
    });
  };

  const handleDeleteGoal = (goalId: string) => {
    mutateState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
      isSampleData: false,
    }));
  };

  const handleQuickAddSavings = (goalId: string, addAmount: number) => {
    if (addAmount <= 0) return;
    mutateState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              savedAmount: roundCurrency(
                Math.min(g.targetAmount, Math.max(0, g.savedAmount + addAmount))
              ),
            }
          : g
      ),
      isSampleData: false,
    }));
  };

  const handleSaveExpense = (saved: DailyExpenseItem) => {
    // Enforce strict mutual exclusion: a credit card swipe must never simultaneously deduct a cash account
    const safeAssetId = saved.cardId
      ? undefined
      : saved.assetId && state.assets.some((a) => a.id === saved.assetId && !a.isEmergencyFund)
      ? saved.assetId
      : undefined;
    const normalized: DailyExpenseItem = {
      ...saved,
      amount: roundCurrency(saved.amount),
      assetId: safeAssetId,
    };
    const today = getTodayDateKey();

    let toastMessage: string | null = null;
    const prevExp = state.expenses.find((e) => e.id === normalized.id);
    if (normalized.assetId) {
      const targetAsset = state.assets.find(
        (a) => a.id === normalized.assetId && !a.isEmergencyFund
      );
      if (targetAsset) {
        const refundSame =
          prevExp && prevExp.assetId === normalized.assetId ? prevExp.amount : 0;
        const previewBalance = roundCurrency(
          targetAsset.amount + refundSame - normalized.amount
        );
        toastMessage = isEn
          ? `Deducted ${formatTHB(normalized.amount)} from ${targetAsset.name} · Remaining ${formatTHB(previewBalance)}`
          : `หักยอด ${formatTHB(normalized.amount)} จาก ${targetAsset.name} · คงเหลือ ${formatTHB(previewBalance)}`;
      }
    } else if (prevExp?.assetId) {
      const refundedAsset = state.assets.find(
        (a) => a.id === prevExp.assetId && !a.isEmergencyFund
      );
      if (refundedAsset) {
        const previewBalance = roundCurrency(refundedAsset.amount + prevExp.amount);
        toastMessage = isEn
          ? `Refunded ${formatTHB(prevExp.amount)} to ${refundedAsset.name} · Balance ${formatTHB(previewBalance)}`
          : `คืนยอด ${formatTHB(prevExp.amount)} กลับเข้า ${refundedAsset.name} · คงเหลือ ${formatTHB(previewBalance)}`;
      }
    }

    mutateState((prev) => {
      const existing = prev.expenses.find((e) => e.id === normalized.id);
      const nextExpenses = existing
        ? prev.expenses.map((e) => (e.id === normalized.id ? normalized : e))
        : [normalized, ...prev.expenses];

      const deltaByAsset = new Map<string, number>();
      if (existing?.assetId) {
        deltaByAsset.set(
          existing.assetId,
          roundCurrency((deltaByAsset.get(existing.assetId) ?? 0) + existing.amount)
        );
      }
      if (normalized.assetId) {
        deltaByAsset.set(
          normalized.assetId,
          roundCurrency((deltaByAsset.get(normalized.assetId) ?? 0) - normalized.amount)
        );
      }

      const nextAssets =
        deltaByAsset.size > 0
          ? prev.assets.map((asset) => {
              if (asset.isEmergencyFund) return asset;
              const delta = deltaByAsset.get(asset.id);
              if (delta === undefined || delta === 0) return asset;
              return {
                ...asset,
                amount: roundCurrency(asset.amount + delta),
                updatedAt: today,
              };
            })
          : prev.assets;

      return {
        ...prev,
        expenses: nextExpenses,
        assets: nextAssets,
        defaultCashAssetId: normalized.assetId ?? prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (toastMessage) {
      setStatusToast(toastMessage);
    }
  };

  const handleDeleteExpense = (expenseId: string) => {
    const target = state.expenses.find((e) => e.id === expenseId);
    const today = getTodayDateKey();

    let toastMessage: string | null = null;
    if (target?.assetId) {
      const linkedAsset = state.assets.find(
        (a) => a.id === target.assetId && !a.isEmergencyFund
      );
      if (linkedAsset) {
        const nextBal = roundCurrency(linkedAsset.amount + target.amount);
        toastMessage = isEn
          ? `Refunded ${formatTHB(target.amount)} back to ${linkedAsset.name} · Balance ${formatTHB(nextBal)}`
          : `คืนยอด ${formatTHB(target.amount)} กลับเข้า ${linkedAsset.name} · คงเหลือ ${formatTHB(nextBal)}`;
      }
    }

    mutateState((prev) => {
      const existing = prev.expenses.find((e) => e.id === expenseId);
      const nextAssets =
        existing?.assetId
          ? prev.assets.map((asset) =>
              asset.id === existing.assetId && !asset.isEmergencyFund
                ? {
                    ...asset,
                    amount: roundCurrency(asset.amount + existing.amount),
                    updatedAt: today,
                  }
                : asset
            )
          : prev.assets;

      return {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
        assets: nextAssets,
        isSampleData: false,
      };
    });

    if (toastMessage) {
      setStatusToast(toastMessage);
    }
  };

  const handleAddExpensePreset = (preset: ExpensePreset) => {
    mutateState((prev) => ({
      ...prev,
      expensePresets: [...prev.expensePresets, preset],
      isSampleData: false,
    }));
  };

  const handleDeleteExpensePreset = (presetId: string) => {
    mutateState((prev) => ({
      ...prev,
      expensePresets: prev.expensePresets.filter((p) => p.id !== presetId),
      isSampleData: false,
    }));
  };

  const handleSaveAsset = (saved: AssetItem, syncYieldToIncome?: boolean) => {
    const cleanAmount = roundCurrency(saved.amount);
    const cleanYield =
      saved.monthlyYield && saved.monthlyYield > 0
        ? roundCurrency(saved.monthlyYield)
        : undefined;

    mutateState((prev) => {
      const existing = prev.assets.find((a) => a.id === saved.id);
      const shouldSync =
        syncYieldToIncome !== undefined
          ? syncYieldToIncome && (cleanYield ?? 0) > 0
          : Boolean(existing?.linkedIncomeId && (cleanYield ?? 0) > 0);

      let nextIncomes = prev.incomes;
      let linkedIncomeId = existing?.linkedIncomeId;

      if (shouldSync && cleanYield && cleanYield > 0) {
        const yieldIncomeId = linkedIncomeId ?? `inc-yield-${saved.id}`;
        const yieldName =
          prev.language === 'en'
            ? `Passive Yield: ${saved.name}`
            : `ดอกเบี้ย/ปันผล: ${saved.name}`;
        const existingInc = nextIncomes.find((inc) => inc.id === yieldIncomeId);
        const yieldIncome: IncomeItem = {
          id: yieldIncomeId,
          name: yieldName,
          amount: cleanYield,
          recurring: true,
          startMonth: existingInc?.startMonth ?? currentMonthKey,
        };
        nextIncomes = existingInc
          ? nextIncomes.map((inc) => (inc.id === yieldIncomeId ? { ...inc, ...yieldIncome } : inc))
          : [...nextIncomes, yieldIncome];
        linkedIncomeId = yieldIncomeId;
      } else if (linkedIncomeId) {
        nextIncomes = nextIncomes.filter((inc) => inc.id !== linkedIncomeId);
        linkedIncomeId = undefined;
      }

      const finalAsset: AssetItem = {
        ...saved,
        amount: cleanAmount,
        monthlyYield: cleanYield,
        linkedIncomeId,
      };

      const nextAssets = existing
        ? prev.assets.map((a) => (a.id === saved.id ? finalAsset : a))
        : [finalAsset, ...prev.assets];

      const finalIncomes = finalAsset.isEmergencyFund
        ? nextIncomes.map((inc) =>
            inc.depositAssetId === finalAsset.id
              ? { ...inc, depositAssetId: undefined }
              : inc
          )
        : nextIncomes;

      return {
        ...prev,
        assets: nextAssets,
        incomes: finalIncomes,
        defaultCashAssetId:
          finalAsset.isEmergencyFund && prev.defaultCashAssetId === finalAsset.id
            ? undefined
            : prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (syncYieldToIncome && cleanYield && cleanYield > 0) {
      setStatusToast(
        isEn
          ? `Synced ${formatTHB(cleanYield)}/mo yield from ${saved.name} to Income`
          : `เชื่อมต่อดอกเบี้ย/ปันผล ${formatTHB(cleanYield)}/ด. จาก ${saved.name} เข้ารายได้แล้ว`
      );
    }
  };

  const handleDeleteAsset = (assetId: string) => {
    mutateState((prev) => {
      const target = prev.assets.find((a) => a.id === assetId);
      const nextIncomes = (
        target?.linkedIncomeId
          ? prev.incomes.filter((inc) => inc.id !== target.linkedIncomeId)
          : prev.incomes
      ).map((inc) =>
        inc.depositAssetId === assetId ? { ...inc, depositAssetId: undefined } : inc
      );
      return {
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
        incomes: nextIncomes,
        expenses: prev.expenses.map((exp) =>
          exp.assetId === assetId ? { ...exp, assetId: undefined } : exp
        ),
        cardPayments: (prev.cardPayments ?? []).map((pay) =>
          pay.assetId === assetId ? { ...pay, assetId: undefined } : pay
        ),
        receivables: (prev.receivables ?? []).map((rec) => ({
          ...rec,
          sourceType: rec.sourceAssetId === assetId ? 'unlinked' : rec.sourceType,
          sourceAssetId: rec.sourceAssetId === assetId ? undefined : rec.sourceAssetId,
          repayments: rec.repayments.map((rep) =>
            rep.receivedToAssetId === assetId
              ? { ...rep, receivedToAssetId: undefined }
              : rep
          ),
        })),
        defaultCashAssetId:
          prev.defaultCashAssetId === assetId ? undefined : prev.defaultCashAssetId,
        isSampleData: false,
      };
    });
  };

  const handleQuickAdjustAsset = (assetId: string, delta: number) => {
    const today = getTodayDateKey();
    mutateState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === assetId
          ? { ...a, amount: roundCurrency(Math.max(0, a.amount + delta)), updatedAt: today }
          : a
      ),
      isSampleData: false,
    }));
  };

  const handleRecordTransfer = (transfer: AccountTransferRecord) => {
    const cleanAmount = roundCurrency(transfer.amount);
    const cleanFee =
      transfer.fee && transfer.fee > 0 ? roundCurrency(transfer.fee) : undefined;
    if (cleanAmount <= 0 || transfer.fromAssetId === transfer.toAssetId) return;

    const totalDeduct = roundCurrency(cleanAmount + (cleanFee ?? 0));
    const fromAsset = state.assets.find((a) => a.id === transfer.fromAssetId);
    const toAsset = state.assets.find((a) => a.id === transfer.toAssetId);
    const today = getTodayDateKey();

    const cleanRecord: AccountTransferRecord = {
      ...transfer,
      fromAssetName: fromAsset?.name ?? transfer.fromAssetName,
      toAssetName: toAsset?.name ?? transfer.toAssetName,
      amount: cleanAmount,
      fee: cleanFee,
    };

    mutateState((prev) => ({
      ...prev,
      assets: prev.assets.map((asset) => {
        if (asset.id === cleanRecord.fromAssetId) {
          return {
            ...asset,
            amount: roundCurrency(asset.amount - totalDeduct),
            updatedAt: today,
          };
        }
        if (asset.id === cleanRecord.toAssetId) {
          return {
            ...asset,
            amount: roundCurrency(asset.amount + cleanAmount),
            updatedAt: today,
          };
        }
        return asset;
      }),
      accountTransfers: [cleanRecord, ...(prev.accountTransfers ?? [])],
      isSampleData: false,
    }));

    setStatusToast(
      isEn
        ? `Transferred ${formatTHB(cleanAmount)} · ${cleanRecord.fromAssetName} → ${cleanRecord.toAssetName}`
        : `โอน ${formatTHB(cleanAmount)} จาก ${cleanRecord.fromAssetName} → ${cleanRecord.toAssetName} แล้ว`
    );
  };

  const handleDeleteTransfer = (transferId: string) => {
    const target = (state.accountTransfers ?? []).find((t) => t.id === transferId);
    if (!target) return;

    const totalRefund = roundCurrency(target.amount + (target.fee ?? 0));
    const today = getTodayDateKey();

    mutateState((prev) => ({
      ...prev,
      assets: prev.assets.map((asset) => {
        if (asset.id === target.fromAssetId) {
          return {
            ...asset,
            amount: roundCurrency(asset.amount + totalRefund),
            updatedAt: today,
          };
        }
        if (asset.id === target.toAssetId) {
          return {
            ...asset,
            amount: roundCurrency(asset.amount - target.amount),
            updatedAt: today,
          };
        }
        return asset;
      }),
      accountTransfers: (prev.accountTransfers ?? []).filter((t) => t.id !== transferId),
      isSampleData: false,
    }));

    setStatusToast(
      isEn
        ? `Reversed transfer of ${formatTHB(target.amount)} back to ${target.fromAssetName}`
        : `ยกเลิกการโอนและคืนยอด ${formatTHB(totalRefund)} กลับเข้า ${target.fromAssetName} แล้ว`
    );
  };

  const handlePayCardBill = (
    payment: CardPaymentRecord,
    options?: { markLinkedBillIds?: string[] }
  ) => {
    const cleanPayment: CardPaymentRecord = {
      ...payment,
      amount: roundCurrency(payment.amount),
    };
    if (cleanPayment.amount <= 0) return;

    const card = state.creditCards.find((c) => c.id === cleanPayment.cardId);
    const asset = cleanPayment.assetId
      ? state.assets.find((a) => a.id === cleanPayment.assetId && !a.isEmergencyFund)
      : undefined;
    const safeAssetId = asset?.id;
    const safePayment: CardPaymentRecord = {
      ...cleanPayment,
      assetId: safeAssetId,
    };
    const today = getTodayDateKey();
    const payMonthKey =
      safePayment.monthKey && /^\d{4}-\d{2}$/.test(safePayment.monthKey)
        ? safePayment.monthKey
        : safePayment.date.slice(0, 7) || activeMonth;
    const finalizedPayment: CardPaymentRecord = {
      ...safePayment,
      monthKey: payMonthKey,
    };
    const linkedBillIdSet = new Set(options?.markLinkedBillIds ?? []);

    mutateState((prev) => {
      const nextAssets = safeAssetId
        ? prev.assets.map((a) =>
            a.id === safeAssetId && !a.isEmergencyFund
              ? {
                  ...a,
                  amount: roundCurrency(a.amount - finalizedPayment.amount),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets;

      const nextItems =
        linkedBillIdSet.size > 0
          ? prev.items.map((item) => {
              if (!linkedBillIdSet.has(item.id) || item.paidMonths.includes(payMonthKey)) {
                return item;
              }
              return {
                ...item,
                paidMonths: [...item.paidMonths, payMonthKey].sort(),
              };
            })
          : prev.items;

      return {
        ...prev,
        items: nextItems,
        cardPayments: [finalizedPayment, ...(prev.cardPayments ?? [])],
        assets: nextAssets,
        defaultCashAssetId: safeAssetId ?? prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (card && asset) {
      const nextBal = roundCurrency(asset.amount - cleanPayment.amount);
      setStatusToast(
        isEn
          ? `Paid ${formatTHB(cleanPayment.amount)} to ${card.name} from ${asset.name} · Remaining ${formatTHB(nextBal)}`
          : `ชำระบิล ${card.name} ${formatTHB(cleanPayment.amount)} จาก ${asset.name} · คงเหลือ ${formatTHB(nextBal)}`
      );
    } else if (card) {
      setStatusToast(
        isEn
          ? `Recorded ${formatTHB(cleanPayment.amount)} bill payment for ${card.name}`
          : `บันทึกชำระบิล ${card.name} จำนวน ${formatTHB(cleanPayment.amount)} แล้ว`
      );
    }
  };

  // --- Installment Loan Lines, Extra Prepayments & Early Payoff Handlers ---

  const handleSaveLoanLine = (
    line: InstallmentLoanLine,
    initialDrawdown?: DebtItem,
    depositToAssetId?: string
  ) => {
    const cleanLine: InstallmentLoanLine = {
      ...line,
      creditLimit: roundCurrency(Math.max(0, line.creditLimit)),
      defaultInterestRate: Number.isFinite(line.defaultInterestRate)
        ? Math.max(0, line.defaultInterestRate)
        : 0,
    };
    const isEdit = (state.loanLines ?? []).some((l) => l.id === cleanLine.id);
    const today = getTodayDateKey();
    const depositPrincipal =
      !isEdit && initialDrawdown && (initialDrawdown.principal ?? 0) > 0
        ? roundCurrency(initialDrawdown.principal!)
        : 0;
    const depositAsset =
      depositToAssetId && depositPrincipal > 0
        ? state.assets.find(
            (a) =>
              a.id === depositToAssetId &&
              !a.isEmergencyFund &&
              (a.category === 'cash' || a.category === 'deposit')
          )
        : undefined;

    mutateState((prev) => {
      const prevLines = prev.loanLines ?? [];
      const nextLines = prevLines.some((l) => l.id === cleanLine.id)
        ? prevLines.map((l) => (l.id === cleanLine.id ? cleanLine : l))
        : [cleanLine, ...prevLines];

      const nextItems = initialDrawdown
        ? [
            {
              ...initialDrawdown,
              amount: roundCurrency(initialDrawdown.amount),
              principal:
                initialDrawdown.principal !== undefined
                  ? roundCurrency(initialDrawdown.principal)
                  : undefined,
            },
            ...prev.items,
          ]
        : prev.items;

      const nextAssets = depositAsset
        ? prev.assets.map((a) =>
            a.id === depositAsset.id
              ? {
                  ...a,
                  amount: roundCurrency(a.amount + depositPrincipal),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets;

      return {
        ...prev,
        loanLines: nextLines,
        items: nextItems,
        assets: nextAssets,
        defaultCashAssetId: depositAsset ? depositAsset.id : prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (depositAsset && depositPrincipal > 0) {
      const nextBal = roundCurrency(depositAsset.amount + depositPrincipal);
      setStatusToast(
        isEn
          ? `Added loan "${cleanLine.name}" & deposited +${formatTHB(depositPrincipal)} to ${depositAsset.name} · Bal ${formatTHB(nextBal)}`
          : `เพิ่มสินเชื่อ "${cleanLine.name}" และรับเงิน +${formatTHB(depositPrincipal)} เข้า ${depositAsset.name} · คงเหลือ ${formatTHB(nextBal)}`
      );
      return;
    }

    setStatusToast(
      isEdit
        ? isEn
          ? `Updated installment loan "${cleanLine.name}"`
          : `อัปเดตวงเงินสินเชื่อ "${cleanLine.name}" แล้ว`
        : initialDrawdown
        ? isEn
          ? `Added loan "${cleanLine.name}" with first installment plan`
          : `เพิ่มวงเงินสินเชื่อ "${cleanLine.name}" พร้อมรายการผ่อนแรกแล้ว`
        : isEn
        ? `Added installment loan "${cleanLine.name}"`
        : `เพิ่มวงเงินสินเชื่อ "${cleanLine.name}" แล้ว`
    );
  };

  const handleDeleteLoanLine = (loanLineId: string, deleteLinkedDebts: boolean) => {
    const target = (state.loanLines ?? []).find((l) => l.id === loanLineId);
    mutateState((prev) => ({
      ...prev,
      loanLines: (prev.loanLines ?? []).filter((l) => l.id !== loanLineId),
      loanPayments: (prev.loanPayments ?? []).filter((p) => p.loanLineId !== loanLineId),
      items: deleteLinkedDebts
        ? prev.items.filter((i) => i.loanLineId !== loanLineId)
        : prev.items.map((i) =>
            i.loanLineId === loanLineId ? { ...i, loanLineId: undefined } : i
          ),
      isSampleData: false,
    }));

    if (target) {
      setStatusToast(
        isEn
          ? `Deleted installment loan "${target.name}"`
          : `ลบวงเงินสินเชื่อ "${target.name}" แล้ว`
      );
    }
  };

  const handleSaveLoanDrawdown = (item: DebtItem, depositToAssetId?: string) => {
    const cleanItem: DebtItem = {
      ...item,
      amount: roundCurrency(item.amount),
      principal: item.principal !== undefined ? roundCurrency(item.principal) : undefined,
    };
    const isEdit = state.items.some((i) => i.id === cleanItem.id);
    const today = getTodayDateKey();
    const depositPrincipal =
      !isEdit && (cleanItem.principal ?? 0) > 0 ? roundCurrency(cleanItem.principal!) : 0;
    const depositAsset =
      depositToAssetId && depositPrincipal > 0
        ? state.assets.find(
            (a) =>
              a.id === depositToAssetId &&
              !a.isEmergencyFund &&
              (a.category === 'cash' || a.category === 'deposit')
          )
        : undefined;

    mutateState((prev) => ({
      ...prev,
      items: prev.items.some((i) => i.id === cleanItem.id)
        ? prev.items.map((i) => (i.id === cleanItem.id ? cleanItem : i))
        : [cleanItem, ...prev.items],
      assets: depositAsset
        ? prev.assets.map((a) =>
            a.id === depositAsset.id
              ? {
                  ...a,
                  amount: roundCurrency(a.amount + depositPrincipal),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets,
      defaultCashAssetId: depositAsset ? depositAsset.id : prev.defaultCashAssetId,
      isSampleData: false,
    }));

    if (depositAsset && depositPrincipal > 0) {
      const nextBal = roundCurrency(depositAsset.amount + depositPrincipal);
      setStatusToast(
        isEn
          ? `Added "${cleanItem.name}" & deposited +${formatTHB(depositPrincipal)} to ${depositAsset.name} · Bal ${formatTHB(nextBal)}`
          : `เบิกผ่อน "${cleanItem.name}" และรับเงิน +${formatTHB(depositPrincipal)} เข้า ${depositAsset.name} · คงเหลือ ${formatTHB(nextBal)}`
      );
      return;
    }

    setStatusToast(
      isEdit
        ? isEn
          ? `Updated loan installment "${cleanItem.name}"`
          : `แก้ไขรายการผ่อน "${cleanItem.name}" แล้ว`
        : isEn
        ? `Added loan drawdown "${cleanItem.name}"`
        : `เพิ่มรายการเบิกผ่อน "${cleanItem.name}" แล้ว`
    );
  };

  const handleAddExtraPrepayment = (itemId: string, prepayment: LoanExtraPrepayment) => {
    const cleanPrepayment: LoanExtraPrepayment = {
      ...prepayment,
      amount: roundCurrency(prepayment.amount),
    };
    if (cleanPrepayment.amount <= 0) return;

    const targetItem = state.items.find((i) => i.id === itemId);
    const asset = cleanPrepayment.assetId
      ? state.assets.find((a) => a.id === cleanPrepayment.assetId && !a.isEmergencyFund)
      : undefined;
    const safePreAssetId = asset?.id;
    const today = getTodayDateKey();

    mutateState((prev) => {
      const nextItems = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const existing = item.extraPrepayments ?? [];
        return {
          ...item,
          extraPrepayments: [
            ...existing,
            { ...cleanPrepayment, assetId: safePreAssetId },
          ].sort((a, b) => a.date.localeCompare(b.date)),
        };
      });

      const nextAssets = safePreAssetId
        ? prev.assets.map((a) =>
            a.id === safePreAssetId && !a.isEmergencyFund
              ? {
                  ...a,
                  amount: roundCurrency(a.amount - cleanPrepayment.amount),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets;

      const loanPaymentLog: LoanPaymentRecord[] =
        targetItem?.loanLineId
          ? [
              {
                id: `lpay-pre-${cleanPrepayment.id}`,
                loanLineId: targetItem.loanLineId,
                monthKey: cleanPrepayment.monthKey,
                amount: cleanPrepayment.amount,
                date: cleanPrepayment.date,
                kind: 'prepayment',
                debtItemIds: [itemId],
                assetId: cleanPrepayment.assetId,
                note: cleanPrepayment.note,
              },
              ...(prev.loanPayments ?? []),
            ]
          : prev.loanPayments ?? [];

      return {
        ...prev,
        items: nextItems,
        assets: nextAssets,
        loanPayments: loanPaymentLog,
        defaultCashAssetId: cleanPrepayment.assetId ?? prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (targetItem && asset) {
      const nextBal = roundCurrency(asset.amount - cleanPrepayment.amount);
      setStatusToast(
        isEn
          ? `Prepaid ${formatTHB(cleanPrepayment.amount)} on "${targetItem.name}" from ${asset.name} · Bal ${formatTHB(nextBal)}`
          : `โปะตัดเงินต้น "${targetItem.name}" ${formatTHB(cleanPrepayment.amount)} จาก ${asset.name} · คงเหลือ ${formatTHB(nextBal)}`
      );
    } else if (targetItem) {
      setStatusToast(
        isEn
          ? `Recorded ${formatTHB(cleanPrepayment.amount)} extra principal prepayment on "${targetItem.name}"`
          : `บันทึกโปะตัดเงินต้น "${targetItem.name}" จำนวน ${formatTHB(cleanPrepayment.amount)} แล้ว`
      );
    }
  };

  const handleDeleteExtraPrepayment = (itemId: string, prepaymentId: string) => {
    const targetItem = state.items.find((i) => i.id === itemId);
    const targetPrepayment = targetItem?.extraPrepayments?.find((p) => p.id === prepaymentId);
    if (!targetItem || !targetPrepayment) return;

    const today = getTodayDateKey();
    const refundedAsset = targetPrepayment.assetId
      ? state.assets.find((a) => a.id === targetPrepayment.assetId && !a.isEmergencyFund)
      : undefined;

    mutateState((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const remaining = (item.extraPrepayments ?? []).filter((p) => p.id !== prepaymentId);
        return {
          ...item,
          extraPrepayments: remaining.length > 0 ? remaining : undefined,
        };
      }),
      loanPayments: (prev.loanPayments ?? []).filter(
        (p) => p.id !== `lpay-pre-${prepaymentId}`
      ),
      assets: targetPrepayment.assetId
        ? prev.assets.map((a) =>
            a.id === targetPrepayment.assetId && !a.isEmergencyFund
              ? {
                  ...a,
                  amount: roundCurrency(a.amount + targetPrepayment.amount),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets,
      isSampleData: false,
    }));

    setStatusToast(
      refundedAsset
        ? isEn
          ? `Removed prepayment and refunded ${formatTHB(targetPrepayment.amount)} to ${refundedAsset.name}`
          : `ลบรายการโปะและคืนเงิน ${formatTHB(targetPrepayment.amount)} เข้า ${refundedAsset.name} แล้ว`
        : isEn
        ? `Removed ${formatTHB(targetPrepayment.amount)} prepayment record`
        : `ลบรายการโปะ ${formatTHB(targetPrepayment.amount)} แล้ว`
    );
  };

  const handlePayLoanInstallments = (
    payment: LoanPaymentRecord,
    options?: LoanInstallmentPaymentOptions
  ) => {
    const cleanPayment: LoanPaymentRecord = {
      ...payment,
      amount: roundCurrency(payment.amount),
    };
    const overpayAmount = roundCurrency(Math.max(0, options?.overpayAmount ?? 0));
    const overpayTargetId = options?.overpayTargetItemId;
    const isPurePrepayment =
      cleanPayment.kind === 'prepayment' && overpayAmount > 0 && Boolean(overpayTargetId);
    const hasInstallmentPortion = !isPurePrepayment && cleanPayment.amount > 0;
    const hasOverpayPortion = overpayAmount > 0 && Boolean(overpayTargetId);
    const totalCashDeducted = roundCurrency(
      (hasInstallmentPortion ? cleanPayment.amount : 0) + (hasOverpayPortion ? overpayAmount : 0)
    );
    if (totalCashDeducted <= 0) return;

    const line = (state.loanLines ?? []).find((l) => l.id === cleanPayment.loanLineId);
    const asset = cleanPayment.assetId
      ? state.assets.find((a) => a.id === cleanPayment.assetId && !a.isEmergencyFund)
      : undefined;
    const safeLoanAssetId = asset?.id;
    const safeLoanPayment: LoanPaymentRecord = {
      ...cleanPayment,
      assetId: safeLoanAssetId,
    };
    const today = getTodayDateKey();
    const itemIdSet = new Set(safeLoanPayment.debtItemIds ?? []);
    const shouldMarkPaid =
      options?.markDrawdownsPaid !== undefined
        ? options.markDrawdownsPaid
        : hasInstallmentPortion && itemIdSet.size > 0;

    const preId = hasOverpayPortion
      ? typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `pre-${crypto.randomUUID()}`
        : `pre-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      : undefined;

    const extraPrepayment: LoanExtraPrepayment | undefined =
      hasOverpayPortion && preId
        ? {
            id: preId,
            date: safeLoanPayment.date || today,
            monthKey: safeLoanPayment.monthKey,
            amount: overpayAmount,
            assetId: safeLoanAssetId,
            note:
              safeLoanPayment.note ||
              (isEn ? 'Extra principal from bill overpayment' : 'ยอดจ่ายเกินบิล (ตัดเงินต้นเพิ่ม)'),
          }
        : undefined;

    const extraPrepayLog: LoanPaymentRecord | undefined =
      hasOverpayPortion && preId && overpayTargetId
        ? {
            id: `lpay-pre-${preId}`,
            loanLineId: safeLoanPayment.loanLineId,
            debtItemIds: [overpayTargetId],
            monthKey: safeLoanPayment.monthKey,
            amount: overpayAmount,
            date: safeLoanPayment.date || today,
            assetId: safeLoanAssetId,
            kind: 'prepayment',
            note: extraPrepayment?.note,
          }
        : undefined;

    mutateState((prev) => {
      const nextItems = prev.items.map((item) => {
        let updated = item;
        if (shouldMarkPaid && itemIdSet.has(item.id) && !item.paidMonths.includes(safeLoanPayment.monthKey)) {
          updated = {
            ...updated,
            paidMonths: [...updated.paidMonths, safeLoanPayment.monthKey].sort(),
          };
        }
        if (extraPrepayment && overpayTargetId && item.id === overpayTargetId) {
          updated = {
            ...updated,
            extraPrepayments: [...(updated.extraPrepayments ?? []), extraPrepayment].sort((a, b) =>
              a.date.localeCompare(b.date)
            ),
          };
        }
        return updated;
      });

      const nextAssets = safeLoanAssetId
        ? prev.assets.map((a) =>
            a.id === safeLoanAssetId && !a.isEmergencyFund
              ? {
                  ...a,
                  amount: roundCurrency(a.amount - totalCashDeducted),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets;

      const addedRecords: LoanPaymentRecord[] = [];
      if (extraPrepayLog) addedRecords.push(extraPrepayLog);
      if (hasInstallmentPortion) addedRecords.push(safeLoanPayment);

      return {
        ...prev,
        items: nextItems,
        assets: nextAssets,
        loanPayments: [...addedRecords, ...(prev.loanPayments ?? [])],
        defaultCashAssetId: safeLoanAssetId ?? prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (line) {
      const nextBal = asset ? roundCurrency(asset.amount - totalCashDeducted) : null;
      if (hasInstallmentPortion && hasOverpayPortion) {
        setStatusToast(
          asset && nextBal !== null
            ? isEn
              ? `Paid "${line.name}" ${formatTHB(cleanPayment.amount)} + ${formatTHB(overpayAmount)} extra principal from ${asset.name} · Bal ${formatTHB(nextBal)}`
              : `ชำระบิล "${line.name}" ${formatTHB(cleanPayment.amount)} + โปะต้น ${formatTHB(overpayAmount)} จาก ${asset.name} · คงเหลือ ${formatTHB(nextBal)}`
            : isEn
            ? `Paid "${line.name}" ${formatTHB(cleanPayment.amount)} + ${formatTHB(overpayAmount)} extra principal`
            : `ชำระบิล "${line.name}" ${formatTHB(cleanPayment.amount)} + โปะเงินต้นเพิ่ม ${formatTHB(overpayAmount)} แล้ว`
        );
      } else if (!shouldMarkPaid && hasInstallmentPortion && itemIdSet.size > 0) {
        setStatusToast(
          asset && nextBal !== null
            ? isEn
              ? `Partial payment ${formatTHB(cleanPayment.amount)} for "${line.name}" from ${asset.name} · Bal ${formatTHB(nextBal)}`
              : `บันทึกชำระบางส่วน "${line.name}" ${formatTHB(cleanPayment.amount)} จาก ${asset.name} · คงเหลือ ${formatTHB(nextBal)}`
            : isEn
            ? `Recorded partial payment ${formatTHB(cleanPayment.amount)} for "${line.name}"`
            : `บันทึกชำระบางส่วน "${line.name}" จำนวน ${formatTHB(cleanPayment.amount)} แล้ว`
        );
      } else if (asset && nextBal !== null) {
        setStatusToast(
          isEn
            ? `Paid ${formatTHB(totalCashDeducted)} for "${line.name}" from ${asset.name} · Bal ${formatTHB(nextBal)}`
            : `ชำระงวดสินเชื่อ "${line.name}" ${formatTHB(totalCashDeducted)} จาก ${asset.name} · คงเหลือ ${formatTHB(nextBal)}`
        );
      } else {
        setStatusToast(
          isEn
            ? `Recorded ${formatTHB(totalCashDeducted)} payment for "${line.name}"`
            : `บันทึกชำระสินเชื่อ "${line.name}" จำนวน ${formatTHB(totalCashDeducted)} แล้ว`
        );
      }
    }
  };

  const handleDeleteLoanPayment = (paymentId: string) => {
    const today = getTodayDateKey();
    const preview = applyDeleteLoanPayment(
      state.loanPayments ?? [],
      state.items,
      state.assets,
      paymentId,
      today
    );
    if (!preview.removedPayment) return;

    mutateState((prev) => {
      const next = applyDeleteLoanPayment(
        prev.loanPayments ?? [],
        prev.items,
        prev.assets,
        paymentId,
        today
      );
      return {
        ...prev,
        loanPayments: next.nextLoanPayments,
        items: next.nextItems,
        assets: next.nextAssets,
        isSampleData: false,
      };
    });

    if (preview.refundedAssetName && preview.refundedAssetBalance !== undefined) {
      setStatusToast(
        isEn
          ? `Reversed payment ${formatTHB(preview.removedPayment.amount)} · Refunded to ${preview.refundedAssetName} (Bal ${formatTHB(preview.refundedAssetBalance)})`
          : `ยกเลิกประวัติชำระ ${formatTHB(preview.removedPayment.amount)} · คืนเข้า ${preview.refundedAssetName} (คงเหลือ ${formatTHB(preview.refundedAssetBalance)})`
      );
    } else {
      setStatusToast(
        isEn
          ? `Removed loan payment record (${formatTHB(preview.removedPayment.amount)})`
          : `ลบประวัติการชำระ ${formatTHB(preview.removedPayment.amount)} แล้ว`
      );
    }
  };

  const handleConfirmEarlyPayoff = (itemId: string, payoff: InstallmentEarlyPayoff) => {
    const cleanPayoff: InstallmentEarlyPayoff = {
      ...payoff,
      principalClosed: roundCurrency(payoff.principalClosed),
      nextMonthInterest: roundCurrency(payoff.nextMonthInterest),
      totalAmount: roundCurrency(payoff.totalAmount),
      interestSaved: roundCurrency(payoff.interestSaved),
    };
    const targetItem = state.items.find((i) => i.id === itemId);
    if (!targetItem) return;

    const asset =
      cleanPayoff.settledImmediately && cleanPayoff.assetId
        ? state.assets.find((a) => a.id === cleanPayoff.assetId && !a.isEmergencyFund)
        : undefined;
    const safePayoffAssetId = asset?.id;
    const safePayoff: InstallmentEarlyPayoff = {
      ...cleanPayoff,
      assetId: safePayoffAssetId,
    };
    const today = getTodayDateKey();

    mutateState((prev) => {
      const nextItems = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const paidMonths = safePayoff.settledImmediately
          ? Array.from(new Set([...item.paidMonths, safePayoff.monthKey])).sort()
          : item.paidMonths;
        return {
          ...item,
          earlyPayoff: safePayoff,
          paidMonths,
        };
      });

      const nextAssets =
        safePayoff.settledImmediately && safePayoffAssetId
          ? prev.assets.map((a) =>
              a.id === safePayoffAssetId && !a.isEmergencyFund
                ? {
                    ...a,
                    amount: roundCurrency(a.amount - safePayoff.totalAmount),
                    updatedAt: today,
                  }
                : a
            )
          : prev.assets;

      return {
        ...prev,
        items: nextItems,
        assets: nextAssets,
        defaultCashAssetId:
          safePayoff.settledImmediately && safePayoffAssetId
            ? safePayoffAssetId
            : prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (safePayoff.settledImmediately && asset) {
      const nextBal = roundCurrency(asset.amount - safePayoff.totalAmount);
      setStatusToast(
        isEn
          ? `Closed "${targetItem.name}" early (${formatTHB(safePayoff.totalAmount)}) from ${asset.name} · Saved ${formatTHB(safePayoff.interestSaved)} interest · Bal ${formatTHB(nextBal)}`
          : `ปิดยอดตัดจบ "${targetItem.name}" ${formatTHB(safePayoff.totalAmount)} จาก ${asset.name} · ประหยัดดอกเบี้ย ${formatTHB(safePayoff.interestSaved)} · คงเหลือ ${formatTHB(nextBal)}`
      );
    } else if (safePayoff.settledImmediately) {
      setStatusToast(
        isEn
          ? `Closed "${targetItem.name}" early (${formatTHB(safePayoff.totalAmount)}) · Saved ${formatTHB(safePayoff.interestSaved)} interest`
          : `ปิดยอดตัดจบ "${targetItem.name}" ${formatTHB(safePayoff.totalAmount)} แล้ว · ประหยัดดอกเบี้ย ${formatTHB(safePayoff.interestSaved)}`
      );
    } else {
      setStatusToast(
        isEn
          ? `Billed early payoff ${formatTHB(safePayoff.totalAmount)} for "${targetItem.name}" to card statement · Saved ${formatTHB(safePayoff.interestSaved)} interest`
          : `ปิดยอดตัดจบ "${targetItem.name}" ${formatTHB(safePayoff.totalAmount)} ลงบิลบัตรแล้ว · ประหยัดดอกเบี้ย ${formatTHB(safePayoff.interestSaved)}`
      );
    }
  };

  const handleUndoEarlyPayoff = (itemId: string) => {
    const targetItem = state.items.find((i) => i.id === itemId);
    const payoff = targetItem?.earlyPayoff;
    if (!targetItem || !payoff) return;

    const today = getTodayDateKey();
    const refundedAsset =
      payoff.settledImmediately && payoff.assetId
        ? state.assets.find((a) => a.id === payoff.assetId && !a.isEmergencyFund)
        : undefined;

    mutateState((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          earlyPayoff: undefined,
          paidMonths: payoff.settledImmediately
            ? item.paidMonths.filter((m) => m !== payoff.monthKey)
            : item.paidMonths,
        };
      }),
      assets:
        payoff.settledImmediately && payoff.assetId
          ? prev.assets.map((a) =>
              a.id === payoff.assetId && !a.isEmergencyFund
                ? {
                    ...a,
                    amount: roundCurrency(a.amount + payoff.totalAmount),
                    updatedAt: today,
                  }
                : a
            )
          : prev.assets,
      isSampleData: false,
    }));

    setStatusToast(
      refundedAsset
        ? isEn
          ? `Undid early payoff for "${targetItem.name}" and refunded ${formatTHB(payoff.totalAmount)} to ${refundedAsset.name}`
          : `ยกเลิกปิดยอดตัดจบ "${targetItem.name}" และคืนเงิน ${formatTHB(payoff.totalAmount)} เข้า ${refundedAsset.name} แล้ว`
        : isEn
        ? `Undid early payoff for "${targetItem.name}" — normal installments resumed`
        : `ยกเลิกปิดยอดตัดจบ "${targetItem.name}" แล้ว · กลับไปผ่อนตามงวดปกติ`
    );
  };

  const handleSaveReceivable = (saved: ReceivableItem) => {
    const cleanSaved: ReceivableItem = {
      ...saved,
      principal: roundCurrency(Math.max(0, saved.principal)),
    };
    const today = getTodayDateKey();
    const prevRec = (state.receivables ?? []).find((r) => r.id === cleanSaved.id);

    mutateState((prev) => {
      const existingList = prev.receivables ?? [];
      const existing = existingList.find((r) => r.id === cleanSaved.id);
      const nextReceivables = existing
        ? existingList.map((r) => (r.id === cleanSaved.id ? cleanSaved : r))
        : [cleanSaved, ...existingList];

      const deltaByAsset = new Map<string, number>();
      // Reverse old cash deduction if editing an existing cash-linked loan
      if (existing && existing.sourceType === 'cash' && existing.sourceAssetId) {
        deltaByAsset.set(
          existing.sourceAssetId,
          roundCurrency((deltaByAsset.get(existing.sourceAssetId) ?? 0) + existing.principal)
        );
      }
      // Apply new cash deduction if lending from a cash account
      if (cleanSaved.sourceType === 'cash' && cleanSaved.sourceAssetId) {
        deltaByAsset.set(
          cleanSaved.sourceAssetId,
          roundCurrency((deltaByAsset.get(cleanSaved.sourceAssetId) ?? 0) - cleanSaved.principal)
        );
      }

      const nextAssets =
        deltaByAsset.size > 0
          ? prev.assets.map((asset) => {
              if (asset.isEmergencyFund) return asset;
              const delta = deltaByAsset.get(asset.id);
              if (delta === undefined || delta === 0) return asset;
              return {
                ...asset,
                amount: roundCurrency(asset.amount + delta),
                updatedAt: today,
              };
            })
          : prev.assets;

      return {
        ...prev,
        receivables: nextReceivables,
        assets: nextAssets,
        isSampleData: false,
      };
    });

    if (!prevRec) {
      if (cleanSaved.sourceType === 'cash' && cleanSaved.sourceAssetId) {
        const linkedAsset = state.assets.find(
          (a) => a.id === cleanSaved.sourceAssetId && !a.isEmergencyFund
        );
        if (linkedAsset) {
          setStatusToast(
            isEn
              ? `Lent ${formatTHB(cleanSaved.principal)} to ${cleanSaved.borrowerName} · Deducted from ${linkedAsset.name}`
              : `บันทึกให้ ${cleanSaved.borrowerName} ยืม ${formatTHB(cleanSaved.principal)} · หักจาก ${linkedAsset.name} แล้ว`
          );
          return;
        }
      }
      if (cleanSaved.sourceType === 'card' && cleanSaved.sourceCardId) {
        const linkedCard = state.creditCards.find((c) => c.id === cleanSaved.sourceCardId);
        if (linkedCard) {
          setStatusToast(
            isEn
              ? `Lent ${formatTHB(cleanSaved.principal)} via ${linkedCard.name} · Card limit updated`
              : `บันทึกรูด ${linkedCard.name} ให้ ${cleanSaved.borrowerName} ยืม ${formatTHB(cleanSaved.principal)} · อัปเดตวงเงินแล้ว`
          );
        }
      }
    }
  };

  const handleDeleteReceivable = (receivableId: string) => {
    const target = (state.receivables ?? []).find((r) => r.id === receivableId);
    if (!target) return;
    const today = getTodayDateKey();

    mutateState((prev) => {
      const existing = (prev.receivables ?? []).find((r) => r.id === receivableId);
      if (!existing) return prev;

      const deltaByAsset = new Map<string, number>();
      // Restore original cash deduction
      if (existing.sourceType === 'cash' && existing.sourceAssetId) {
        deltaByAsset.set(
          existing.sourceAssetId,
          roundCurrency((deltaByAsset.get(existing.sourceAssetId) ?? 0) + existing.principal)
        );
      }
      // Reverse any repayments that credited cash accounts
      for (const rep of existing.repayments) {
        if (rep.receivedToAssetId) {
          deltaByAsset.set(
            rep.receivedToAssetId,
            roundCurrency((deltaByAsset.get(rep.receivedToAssetId) ?? 0) - rep.amount)
          );
        }
      }

      const nextAssets =
        deltaByAsset.size > 0
          ? prev.assets.map((asset) => {
              if (asset.isEmergencyFund) return asset;
              const delta = deltaByAsset.get(asset.id);
              if (delta === undefined || delta === 0) return asset;
              return {
                ...asset,
                amount: roundCurrency(asset.amount + delta),
                updatedAt: today,
              };
            })
          : prev.assets;

      return {
        ...prev,
        receivables: (prev.receivables ?? []).filter((r) => r.id !== receivableId),
        assets: nextAssets,
        isSampleData: false,
      };
    });

    setStatusToast(
      isEn
        ? `Deleted loan to ${target.borrowerName} and restored linked balances`
        : `ลบรายการยืมของ ${target.borrowerName} และปรับคืนยอดบัญชีที่ผูกไว้แล้ว`
    );
  };

  const handleAddReceivableRepayment = (
    receivableId: string,
    repayment: ReceivableRepayment
  ) => {
    const cleanRepayment: ReceivableRepayment = {
      ...repayment,
      amount: roundCurrency(Math.max(0, repayment.amount)),
    };
    if (cleanRepayment.amount <= 0) return;

    const target = (state.receivables ?? []).find((r) => r.id === receivableId);
    if (!target) return;
    const today = getTodayDateKey();

    mutateState((prev) => {
      const nextReceivables = (prev.receivables ?? []).map((r) =>
        r.id === receivableId
          ? { ...r, repayments: [...r.repayments, cleanRepayment] }
          : r
      );

      const nextAssets = cleanRepayment.receivedToAssetId
        ? prev.assets.map((asset) =>
            asset.id === cleanRepayment.receivedToAssetId && !asset.isEmergencyFund
              ? {
                  ...asset,
                  amount: roundCurrency(asset.amount + cleanRepayment.amount),
                  updatedAt: today,
                }
              : asset
          )
        : prev.assets;

      return {
        ...prev,
        receivables: nextReceivables,
        assets: nextAssets,
        isSampleData: false,
      };
    });

    const destAsset = cleanRepayment.receivedToAssetId
      ? state.assets.find((a) => a.id === cleanRepayment.receivedToAssetId && !a.isEmergencyFund)
      : undefined;

    if (destAsset) {
      setStatusToast(
        isEn
          ? `Received ${formatTHB(cleanRepayment.amount)} from ${target.borrowerName} → Added to ${destAsset.name}`
          : `รับคืน ${formatTHB(cleanRepayment.amount)} จาก ${target.borrowerName} → โอนเข้า ${destAsset.name} แล้ว`
      );
    } else if (target.sourceType === 'card') {
      setStatusToast(
        isEn
          ? `Received ${formatTHB(cleanRepayment.amount)} from ${target.borrowerName} · Card limit restored`
          : `รับคืน ${formatTHB(cleanRepayment.amount)} จาก ${target.borrowerName} · คืนวงเงินบัตรอัตโนมัติแล้ว`
      );
    } else {
      setStatusToast(
        isEn
          ? `Recorded ${formatTHB(cleanRepayment.amount)} repayment from ${target.borrowerName}`
          : `บันทึกการรับคืน ${formatTHB(cleanRepayment.amount)} จาก ${target.borrowerName} แล้ว`
      );
    }
  };

  const handleDeleteReceivableRepayment = (receivableId: string, repaymentId: string) => {
    const target = (state.receivables ?? []).find((r) => r.id === receivableId);
    const targetRep = target?.repayments.find((rep) => rep.id === repaymentId);
    if (!target || !targetRep) return;
    const today = getTodayDateKey();

    mutateState((prev) => {
      const nextReceivables = (prev.receivables ?? []).map((r) =>
        r.id === receivableId
          ? { ...r, repayments: r.repayments.filter((rep) => rep.id !== repaymentId) }
          : r
      );

      const nextAssets = targetRep.receivedToAssetId
        ? prev.assets.map((asset) =>
            asset.id === targetRep.receivedToAssetId && !asset.isEmergencyFund
              ? {
                  ...asset,
                  amount: roundCurrency(asset.amount - targetRep.amount),
                  updatedAt: today,
                }
              : asset
          )
        : prev.assets;

      return {
        ...prev,
        receivables: nextReceivables,
        assets: nextAssets,
        isSampleData: false,
      };
    });

    setStatusToast(
      isEn
        ? `Reversed ${formatTHB(targetRep.amount)} repayment entry`
        : `ลบรายการรับคืน ${formatTHB(targetRep.amount)} และปรับยอดกลับแล้ว`
    );
  };

  const handleUpdateCategoryBudget = (
    category: ExpenseCategory,
    budget: number | null
  ) => {
    mutateState((prev) => {
      const nextBudgets = { ...(prev.categoryBudgets ?? {}) };
      if (budget === null || budget <= 0) {
        delete nextBudgets[category];
      } else {
        nextBudgets[category] = roundCurrency(budget);
      }
      return {
        ...prev,
        categoryBudgets: nextBudgets,
        isSampleData: false,
      };
    });
  };

  const handleToggleEmergencyFlag = (assetId: string) => {
    const today = getTodayDateKey();
    mutateState((prev) => {
      const target = prev.assets.find((a) => a.id === assetId);
      const nextIsEmergency = target ? !target.isEmergencyFund : false;
      return {
        ...prev,
        assets: prev.assets.map((a) =>
          a.id === assetId
            ? { ...a, isEmergencyFund: nextIsEmergency, updatedAt: today }
            : a
        ),
        incomes: nextIsEmergency
          ? prev.incomes.map((inc) =>
              inc.depositAssetId === assetId ? { ...inc, depositAssetId: undefined } : inc
            )
          : prev.incomes,
        defaultCashAssetId:
          nextIsEmergency && prev.defaultCashAssetId === assetId
            ? undefined
            : prev.defaultCashAssetId,
        isSampleData: false,
      };
    });
  };

  const handleChangeEmergencyTargetMonths = (months: number) => {
    mutateState((prev) => ({
      ...prev,
      emergencyTargetMonths: Math.max(1, Math.min(24, Math.round(months))),
    }));
  };

  const handleNavigateTab = (tab: AppTab, categoryFilter?: LedgerFilter) => {
    if (categoryFilter) setLedgerFilter(categoryFilter);
    if (tab === 'debts') setDebtsSubTab('debts');
    navigateToTab(tab);
  };

  const handleOpenCardManager = () => {
    setDebtsSubTab('cards');
    navigateToTab('debts');
  };

  const handleOpenLoanManager = () => {
    setDebtsSubTab('loans');
    navigateToTab('debts');
  };

  const handleOpenExpenseManager = (dateKey?: string) => {
    setDefaultExpenseDate(dateKey);
    setDebtsSubTab('expenses');
    navigateToTab('debts');
  };

  const handleOpenBillCalendar = () => {
    setTimelineSubView('calendar');
    navigateToTab('timeline');
  };

  const handleOpenAdd = (defaultCategory: DebtCategory = 'fixed', defaultCardId?: string) => {
    setEditingItem(null);
    setModalDefaultCategory(defaultCategory);
    setModalDefaultCardId(defaultCardId);
    setModalOpen(true);
  };

  const handleEditItem = (item: DebtItem) => {
    const canonical = state.items.find((i) => i.id === item.id) ?? item;
    setEditingItem(canonical);
    setModalDefaultCategory(canonical.category);
    setModalDefaultCardId(undefined);
    setModalOpen(true);
  };

  const handleSaveItem = (saved: DebtItem) => {
    const isNew = !state.items.some((i) => i.id === saved.id);
    mutateState((prev) => {
      const exists = prev.items.some((i) => i.id === saved.id);
      const nextItems = exists
        ? prev.items.map((i) => (i.id === saved.id ? saved : i))
        : [saved, ...prev.items];
      return { ...prev, items: nextItems, isSampleData: false };
    });

    if (isNew && hasRegularCashAccounts && isItemActiveInMonth(saved, activeMonth) && saved.amount > 0) {
      const nextNetAfterAll = roundCurrency(netCashAfterAllNow - saved.amount);
      setStatusToast(
        isEn
          ? `Added "${saved.name}" · Net after all debts ${nextNetAfterAll < 0 ? '-' : ''}${formatTHB(Math.abs(nextNetAfterAll))} (bank cash unchanged until paid)`
          : `เพิ่ม "${saved.name}" แล้ว · เหลือสุทธิหลังหักทุกอย่าง ${nextNetAfterAll < 0 ? '-' : ''}${formatTHB(Math.abs(nextNetAfterAll))} (เงินสดในบัญชีลดเมื่อกดจ่าย)`
      );
    }
  };

  const handleAddSimulatedDebt = (payload: SimulatedDebtPayload) => {
    const today = getTodayDateKey();
    const newItem: DebtItem = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `debt-${Date.now()}`,
      name: payload.name,
      category: 'installment',
      amount: payload.monthlyAmount,
      startMonth: activeMonth,
      startDate: today,
      dueDay: Number(today.split('-')[2]) || undefined,
      totalInstallments: payload.months,
      initialPaidInstallments: 0,
      interestType: payload.interestType,
      interestRate: payload.interestRate,
      principal: payload.principal > 0 ? payload.principal : undefined,
      paidMonths: [],
    };
    handleSaveItem(newItem);
  };

  const handleSaveSimulatedGoal = (payload: SimulatedGoalPayload) => {
    const newGoal: GoalItem = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `goal-${Date.now()}`,
      name: payload.name,
      targetAmount: payload.targetAmount,
      savedAmount: 0,
      targetDate: payload.targetDate,
      note: payload.note,
    };
    handleSaveGoal(newGoal);
  };

  const handleRestoreBackup = (restored: FinanceState) => {
    setDeletedBackup(null);
    setDefaultExpenseDate(undefined);
    mutateState(() => restored);
  };

  const handleResetWorkspace = () => {
    setDeletedBackup(null);
    setDefaultExpenseDate(undefined);
    setActiveMonth(currentMonthKey);
    mutateState((prev) => ({
      ...createEmptyState(),
      language: prev.language,
    }));
  };

  const handleTogglePaid = (itemId: string) => {
    const today = getTodayDateKey();
    const preview = applyToggleDebtPaid(
      state.items,
      state.assets,
      state.loanPayments ?? [],
      state.defaultCashAssetId,
      itemId,
      activeMonth,
      today,
      cardPayments,
      state.creditCards,
      state.expenses
    );

    if (preview.blockedByEarlyPayoff) {
      setStatusToast(
        isEn
          ? `"${preview.itemName}" was closed via Early Payoff — use Undo Early Payoff in Debts/Loans to reverse it.`
          : `"${preview.itemName}" ปิดยอดตัดจบไปแล้ว หากต้องการยกเลิกให้กด "ยกเลิกปิดยอด" เพื่อคืนเงินยอดเต็มแทนครับ`
      );
      return;
    }

    mutateState((prev) => {
      const next = applyToggleDebtPaid(
        prev.items,
        prev.assets,
        prev.loanPayments ?? [],
        prev.defaultCashAssetId,
        itemId,
        activeMonth,
        today,
        prev.cardPayments ?? [],
        prev.creditCards,
        prev.expenses
      );
      return {
        ...prev,
        isSampleData: false,
        items: next.nextItems,
        assets: next.nextAssets,
      };
    });

    if (!preview.itemName) return;

    if (preview.markedPaid) {
      if (preview.cashDelta < 0 && preview.affectedAssetName && preview.affectedAssetBalance !== undefined) {
        setStatusToast(
          isEn
            ? `Paid "${preview.itemName}" ${formatTHB(Math.abs(preview.cashDelta))} from ${preview.affectedAssetName} · Bal ${formatTHB(preview.affectedAssetBalance)}`
            : `จ่าย "${preview.itemName}" ${formatTHB(Math.abs(preview.cashDelta))} ตัดจาก ${preview.affectedAssetName} · คงเหลือ ${formatTHB(preview.affectedAssetBalance)}`
        );
      } else if (preview.cashSkipReason === 'covered_by_card') {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid (already covered by card bill payment — no extra cash deducted).`
            : `ติ๊กปิด "${preview.itemName}" แล้ว (ชำระผ่านบิลบัตรเครดิตเดือนนี้ไปแล้ว จึงไม่หักเงินสดซ้ำ)`
        );
      } else if (preview.cashSkipReason === 'covered_by_loan') {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid (already covered by loan bill payment — no extra cash deducted).`
            : `ติ๊กปิด "${preview.itemName}" แล้ว (ชำระผ่านงวดสินเชื่อเดือนนี้ไปแล้ว จึงไม่หักเงินสดซ้ำ)`
        );
      } else if (preview.cashSkipReason === 'no_cash_account' || !preview.hasRegularCashAccount) {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid (add a cash account in Wealth to auto-deduct cash).`
            : `ติ๊กจ่าย "${preview.itemName}" แล้ว — เงินสดพร้อมใช้ยังไม่ลด เพราะยังไม่มีบัญชีเงินสดปกติในแท็บสินทรัพย์`
        );
      } else {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid (no cash amount deducted).`
            : `ติ๊กจ่าย "${preview.itemName}" แล้ว (ไม่มีรายการหักเงินสดเพิ่ม)`
        );
      }
    } else if (preview.cashDelta > 0 && preview.affectedAssetName && preview.affectedAssetBalance !== undefined) {
      setStatusToast(
        isEn
          ? `Undid "${preview.itemName}" · Refunded +${formatTHB(preview.cashDelta)} to ${preview.affectedAssetName} · Bal ${formatTHB(preview.affectedAssetBalance)}`
          : `ยกเลิกจ่าย "${preview.itemName}" คืนเงิน +${formatTHB(preview.cashDelta)} เข้า ${preview.affectedAssetName} · คงเหลือ ${formatTHB(preview.affectedAssetBalance)}`
      );
    } else {
      setStatusToast(
        isEn
          ? `Marked "${preview.itemName}" unpaid (no cash deduction was linked to this month).`
          : `ยกเลิกสถานะจ่าย "${preview.itemName}" แล้ว (ไม่มีรายการตัดเงินสดผูกกับเดือนนี้)`
      );
    }
  };

  const handleConfirmQuickPayAlert = (payload: QuickAlertPayPayload) => {
    const { alert, amount, assetId, markLinkedBills } = payload;
    const cleanAmount = roundCurrency(Math.max(0, amount));
    if (cleanAmount <= 0) return;

    const today = getTodayDateKey();
    const payDate = today.startsWith(alert.monthKey) ? today : alert.dueDate;
    const genId = (prefix: string) =>
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `${prefix}-${crypto.randomUUID()}`
        : `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (alert.kind === 'card') {
      const linkedUnpaidIds = markLinkedBills
        ? state.items
            .filter(
              (item) =>
                item.cardId === alert.sourceId &&
                isItemActiveInMonth(item, alert.monthKey) &&
                !item.paidMonths.includes(alert.monthKey) &&
                !(item.category === 'installment' && item.earlyPayoff?.settledImmediately)
            )
            .map((item) => item.id)
        : [];

      handlePayCardBill(
        {
          id: genId('cpay'),
          cardId: alert.sourceId,
          amount: cleanAmount,
          date: payDate,
          monthKey: alert.monthKey,
          assetId,
          note: isEn ? 'Paid from bill alert' : 'ชำระจากแจ้งเตือนบิล',
        },
        { markLinkedBillIds: linkedUnpaidIds }
      );
      setQuickPayAlert(null);
      return;
    }

    if (alert.kind === 'loan') {
      const line = (state.loanLines ?? []).find((l) => l.id === alert.sourceId);
      if (!line) {
        setQuickPayAlert(null);
        return;
      }
      const usage = getLoanLineUsage(line, state.items, alert.monthKey, state.loanPayments ?? []);
      const unpaidDrawdowns = usage.unpaidDrawdownsThisMonth;
      const dueNow = usage.thisMonthDue;

      if (unpaidDrawdowns.length > 0 && dueNow > 0) {
        const installmentPortion = roundCurrency(Math.min(cleanAmount, dueNow));
        const overpayPortion = roundCurrency(Math.max(0, cleanAmount - dueNow));
        const highestRateTarget = [...unpaidDrawdowns].sort(
          (a, b) => (b.interestRate ?? 0) - (a.interestRate ?? 0)
        )[0];

        handlePayLoanInstallments(
          {
            id: genId('lpay'),
            loanLineId: line.id,
            debtItemIds: unpaidDrawdowns.map((d) => d.id),
            monthKey: alert.monthKey,
            amount: installmentPortion,
            date: payDate,
            assetId,
            kind: 'installment',
            note: isEn ? 'Paid from bill alert' : 'ชำระจากแจ้งเตือนบิล',
          },
          {
            markDrawdownsPaid: cleanAmount >= roundCurrency(dueNow - 0.01),
            overpayAmount: overpayPortion > 0 ? overpayPortion : undefined,
            overpayTargetItemId: overpayPortion > 0 ? highestRateTarget?.id : undefined,
          }
        );
      } else {
        // Prior unconverted loan balance payment (debtItemIds: [])
        handlePayLoanInstallments(
          {
            id: genId('lpay'),
            loanLineId: line.id,
            debtItemIds: [],
            monthKey: alert.monthKey,
            amount: cleanAmount,
            date: payDate,
            assetId,
            kind: 'installment',
            note: isEn ? 'Paid from bill alert' : 'ชำระจากแจ้งเตือนบิล',
          },
          { markDrawdownsPaid: false }
        );
      }
      setQuickPayAlert(null);
      return;
    }

    // Standalone general bill (kind === 'debt')
    const preview = applyPayStandaloneDebtAlert(
      state.items,
      state.assets,
      alert.sourceId,
      alert.monthKey,
      cleanAmount,
      assetId,
      today
    );

    mutateState((prev) => {
      const next = applyPayStandaloneDebtAlert(
        prev.items,
        prev.assets,
        alert.sourceId,
        alert.monthKey,
        cleanAmount,
        assetId,
        today
      );
      return {
        ...prev,
        items: next.nextItems,
        assets: next.nextAssets,
        defaultCashAssetId: assetId ?? prev.defaultCashAssetId,
        isSampleData: false,
      };
    });

    if (preview.itemName) {
      if (preview.cashDelta < 0 && preview.affectedAssetName && preview.affectedAssetBalance !== undefined) {
        setStatusToast(
          isEn
            ? `Paid "${preview.itemName}" ${formatTHB(Math.abs(preview.cashDelta))} from ${preview.affectedAssetName} · Bal ${formatTHB(preview.affectedAssetBalance)}`
            : `ชำระบิล "${preview.itemName}" ${formatTHB(Math.abs(preview.cashDelta))} จาก ${preview.affectedAssetName} · คงเหลือ ${formatTHB(preview.affectedAssetBalance)}`
        );
      } else if (preview.cashSkipReason === 'no_cash_account') {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid for ${alert.monthKey} (no regular cash account to deduct).`
            : `บันทึกชำระบิล "${preview.itemName}" แล้ว — เงินสดพร้อมใช้ยังไม่ลด เพราะยังไม่มีบัญชีเงินสดปกติ`
        );
      } else if (preview.cashSkipReason === 'no_selected_account') {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid for ${alert.monthKey} (status only — cash account not deducted).`
            : `บันทึกชำระบิล "${preview.itemName}" แล้ว (เลือกไม่ตัดบัญชีเงินสด ยอดเงินสดพร้อมใช้จึงไม่ลด)`
        );
      } else {
        setStatusToast(
          isEn
            ? `Marked "${preview.itemName}" paid for ${alert.monthKey}`
            : `บันทึกชำระบิล "${preview.itemName}" เรียบร้อยแล้ว`
        );
      }
    }
    setQuickPayAlert(null);
  };

  const handleDeleteItem = (itemId: string) => {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    setDeletedBackup(target);
    mutateState((prev) => ({
      ...prev,
      isSampleData: false,
      items: prev.items.filter((i) => i.id !== itemId),
    }));
  };

  const handleUndoDelete = () => {
    if (!deletedBackup) return;
    mutateState((prev) => ({
      ...prev,
      items: [deletedBackup, ...prev.items],
    }));
    setDeletedBackup(null);
  };

  const handleUnlockCover = (enterWithPrivacy: boolean) => {
    setPrivacyMode(enterWithPrivacy);
    setTabTransition('panel-enter');
    setActiveTab('overview');
    setIsCoverOpen(false);
  };

  const handleSaveWelcomeProfile = (displayName: string, greetingText: string) => {
    setCoverConfig((prev) => updateWelcomeProfile(prev, displayName, greetingText));
  };

  const handleChangePin = (newPin: string) => {
    setCoverConfig((prev) => updatePinCode(prev, newPin));
  };

  const handleTogglePinEnabled = (enabled: boolean) => {
    setCoverConfig((prev) => setPinEnabled(prev, enabled));
  };

  const handleResetPinToDefault = () => {
    setCoverConfig((prev) => resetPinToDefault(prev));
  };

  const handleChangeColorMode = (colorMode: ColorMode) => {
    const next: VisualThemeConfig = {
      ...visualTheme,
      colorMode,
      updatedAt: new Date().toISOString(),
    };
    saveVisualThemeConfig(next);
    setVisualTheme(next);
  };

  const handleSelectThemePreset = (presetId: VisualThemePresetId) => {
    const next: VisualThemeConfig = {
      ...visualTheme,
      presetId,
      customCoverImage: null,
      customBackdropImage: null,
      updatedAt: new Date().toISOString(),
    };
    saveVisualThemeConfig(next);
    setVisualTheme(next);
  };

  const handleSetCustomCover = (dataUrl: string | null): ThemeSaveResult => {
    const next: VisualThemeConfig = {
      ...visualTheme,
      customCoverImage: dataUrl,
      updatedAt: new Date().toISOString(),
    };
    const result = saveVisualThemeConfig(next);
    if (result.ok) {
      setVisualTheme(next);
    }
    return result;
  };

  const handleSetCustomBackdrop = (dataUrl: string | null): ThemeSaveResult => {
    const next: VisualThemeConfig = {
      ...visualTheme,
      customBackdropImage: dataUrl,
      updatedAt: new Date().toISOString(),
    };
    const result = saveVisualThemeConfig(next);
    if (result.ok) {
      setVisualTheme(next);
    }
    return result;
  };

  const handleResetVisualTheme = () => {
    const next = createDefaultVisualThemeConfig();
    saveVisualThemeConfig(next);
    setVisualTheme(next);
  };

  const navigateToTab = (nextTab: AppTab) => {
    if (nextTab === activeTab) return;
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const nextIdx = TAB_ORDER.indexOf(nextTab);
    setTabTransition(nextIdx >= prevIdx ? 'slide-right' : 'slide-left');
    setActiveTab(nextTab);
  };

  const transitionClassName =
    tabTransition === 'slide-right'
      ? 'animate-tab-slide-right'
      : tabTransition === 'slide-left'
      ? 'animate-tab-slide-left'
      : 'animate-panel-enter';

  if (isCoverOpen) {
    return (
      <CoverGateway
        lang={lang}
        colorMode={visualTheme.colorMode}
        config={coverConfig}
        coverImageUrl={resolvedTheme.coverUrl}
        coverImageAlt={isEn ? resolvedTheme.coverAltEn : resolvedTheme.coverAltTh}
        isCustomCover={resolvedTheme.isCustomCover}
        initialPrivacyMode={privacyMode}
        onChangeLanguage={(code) =>
          mutateState((prev) => ({
            ...prev,
            language: code,
          }))
        }
        onChangeColorMode={handleChangeColorMode}
        onUnlock={handleUnlockCover}
        onResetPinToDefault={handleResetPinToDefault}
      />
    );
  }

  const isLightMode = visualTheme.colorMode === 'light';
  const unpaidBillCount = activeSummary.entries.filter((e) => !e.isPaid).length;
  const activeReceivableCount = (state.receivables ?? []).filter(
    (r) => !getReceivableMetrics(r).isSettled
  ).length;

  return (
    <div
      className={`relative min-h-screen text-slate-900 dark:text-[#F4F4F6] flex overflow-x-clip ${
        privacyMode ? 'privacy-active' : ''
      }`}
    >
      {/* Full-Bleed Ambient Workspace Backdrop (Dark Late-Night Desk or Light Crystal Sky) */}
      <div className="no-print fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        {isLightMode ? (
          <>
            <div className="w-full h-full liquid-light-canvas" />
            {resolvedTheme.isCustomBackdrop && (
              <img
                src={resolvedTheme.backdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-16 mix-blend-luminosity"
              />
            )}
          </>
        ) : (
          <>
            <img
              src={resolvedTheme.backdropUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-[1.01] opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#09090A]/80 via-[#0A0C10]/74 to-[#09090A]/86" />
          </>
        )}
      </div>

      {/* Desktop Left Sidebar (240px) */}
      <AppSidebar
        activeTab={activeTab}
        lang={lang}
        colorMode={visualTheme.colorMode}
        displayName={coverConfig.displayName}
        unpaidCount={unpaidBillCount}
        activeReceivableCount={activeReceivableCount}
        onSelectTab={navigateToTab}
        onOpenReport={() => setReportModalOpen(true)}
        onLockCover={() => setIsCoverOpen(true)}
        onChangeLanguage={(code) =>
          mutateState((prev) => ({
            ...prev,
            language: code,
          }))
        }
        onChangeColorMode={handleChangeColorMode}
      />

      {/* Right Main Content Column */}
      <div className="no-print relative z-10 flex-1 min-w-0 flex flex-col pb-24 lg:pb-10">
        {/* Lean Single-Row Top Workspace Header */}
        <header className="sticky top-0 z-20 h-16 glass-header border-b">
          <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile Brand Wordmark / Desktop Active Page Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigateToTab('overview')}
                className="lg:hidden flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <span className="w-8 h-8 rounded-xl bg-white p-0.5 flex items-center justify-center shadow-xs ring-1 ring-slate-900/10 dark:ring-white/15 overflow-hidden">
                  <img
                    src={APP_LOGO_URL}
                    alt="Headroom"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </span>
                <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                  Headroom
                </span>
              </button>

              <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                <h1 className="font-display text-[17px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                  {t(lang, TAB_TITLE_KEY[activeTab])}
                </h1>
                {activeTab === 'overview' && coverConfig.displayName.trim() && (
                  <span className="text-xs text-slate-500 dark:text-white/40 truncate">
                    · {isEn ? `Welcome, ${coverConfig.displayName.trim()}` : `สวัสดี ${coverConfig.displayName.trim()}`}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Month Switcher · Live/Planned · Privacy · Log Spend · + Add */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Desktop Month Switcher */}
              <div className="hidden lg:inline-flex items-center bg-white/65 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.09] backdrop-blur-md rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, -1))}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/80 dark:text-white/60 dark:hover:text-white dark:hover:bg-white/[0.08] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-2.5 text-xs font-medium text-slate-900 dark:text-white whitespace-nowrap select-none">
                  {formatThaiMonthFull(activeMonth, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, 1))}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/80 dark:text-white/60 dark:hover:text-white dark:hover:bg-white/[0.08] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {activeMonth !== currentMonthKey && (
                <button
                  type="button"
                  onClick={() => setActiveMonth(currentMonthKey)}
                  className="hidden xl:inline-flex text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer px-1"
                >
                  {t(lang, 'backCurrentMonth')}
                </button>
              )}

              {/* Desktop Live / Planned Segmented Control */}
              <div
                className="hidden xl:inline-flex items-center p-0.5 rounded-xl bg-white/65 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.09] backdrop-blur-md"
                role="group"
                aria-label={isEn ? 'Headroom calculation mode' : 'โหมดคำนวณเงินเหลือใช้'}
              >
                {(
                  [
                    { id: 'live', label: t(lang, 'modeLive') },
                    { id: 'planned', label: t(lang, 'modePlanned') },
                  ] as const
                ).map((modeOpt) => {
                  const active = headroomMode === modeOpt.id;
                  return (
                    <button
                      key={modeOpt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        mutateState((prev) => ({ ...prev, headroomMode: modeOpt.id }))
                      }
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#141413]'
                          : 'text-slate-600 hover:text-slate-900 dark:text-white/55 dark:hover:text-white'
                      }`}
                    >
                      {modeOpt.label}
                    </button>
                  );
                })}
              </div>

              {/* Privacy Mode Toggle (P) */}
              <button
                type="button"
                onClick={() => setPrivacyMode((prev) => !prev)}
                aria-pressed={privacyMode}
                title={
                  isEn
                    ? privacyMode
                      ? 'Show numbers (P)'
                      : 'Hide numbers (P)'
                    : privacyMode
                    ? 'แสดงตัวเลข (P)'
                    : 'ซ่อนตัวเลข (P)'
                }
                className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  privacyMode
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-[#FAF8EC] dark:text-[#141413] dark:border-[#FAF8EC]'
                    : 'bg-white/65 text-slate-600 hover:text-slate-900 border-slate-900/10 hover:bg-white/90 dark:bg-white/[0.06] dark:text-white/65 dark:hover:text-white dark:border-white/[0.09] dark:hover:border-white/15'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {/* Secondary Quick Action: Log Spend */}
              <button
                type="button"
                onClick={() => {
                  setQuickExpenseCardId(undefined);
                  setQuickExpenseOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 hover:text-slate-950 bg-white/70 hover:bg-white/95 border border-slate-900/10 dark:text-white/85 dark:hover:text-white dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border-white/[0.1] backdrop-blur-md rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ReceiptText className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                <span>{t(lang, 'quickLogExpense')}</span>
              </button>

              {/* Primary CTA: Add Item */}
              <button
                type="button"
                onClick={() => handleOpenAdd(ledgerFilter === 'all' ? 'fixed' : ledgerFilter)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#141413] dark:hover:bg-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'addItem')}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5 animate-workspace-reveal">
          {/* Compact Non-Sticky Month & Mode Bar for Mobile / Tablet (< lg) */}
          <div className="lg:hidden flex flex-wrap items-center justify-between gap-2.5 pb-1">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center bg-white/70 dark:bg-white/[0.07] border border-slate-900/10 dark:border-white/[0.09] backdrop-blur-md rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, -1))}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-900 dark:text-white/65 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-2 text-xs font-medium text-slate-900 dark:text-white whitespace-nowrap select-none">
                  {formatThaiMonthFull(activeMonth, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, 1))}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-900 dark:text-white/65 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              {activeMonth !== currentMonthKey && (
                <button
                  type="button"
                  onClick={() => setActiveMonth(currentMonthKey)}
                  className="text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {t(lang, 'backCurrentMonth')}
                </button>
              )}
            </div>

            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-white/70 dark:bg-white/[0.07] border border-slate-900/10 dark:border-white/[0.09] backdrop-blur-md"
              role="group"
              aria-label={isEn ? 'Headroom calculation mode' : 'โหมดคำนวณเงินเหลือใช้'}
            >
              {(
                [
                  { id: 'live', label: t(lang, 'modeLive') },
                  { id: 'planned', label: t(lang, 'modePlanned') },
                ] as const
              ).map((modeOpt) => {
                const active = headroomMode === modeOpt.id;
                return (
                  <button
                    key={modeOpt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      mutateState((prev) => ({ ...prev, headroomMode: modeOpt.id }))
                    }
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#141413]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-white/55 dark:hover:text-white'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div key={activeTab} className={transitionClassName}>
            {activeTab === 'overview' && (
              <OverviewTab
                lang={lang}
                summary={activeSummary}
                items={state.items}
                incomes={state.incomes}
                creditCards={state.creditCards}
                cardPayments={cardPayments}
                loanLines={state.loanLines ?? []}
                loanPayments={state.loanPayments ?? []}
                receivables={state.receivables ?? []}
                assets={state.assets}
                defaultCashAssetId={state.defaultCashAssetId}
                wealth={overviewWealth}
                receivablesSummary={overviewReceivablesSummary}
                categoryBudgets={state.categoryBudgets ?? {}}
                goals={state.goals}
                expenses={state.expenses}
                monthlyIncome={state.monthlyIncome}
                livingExpense={state.livingExpense}
                safeDsrLimit={state.safeDsrLimit}
                cautionDsrLimit={state.cautionDsrLimit}
                headroomMode={headroomMode}
                onChangeIncome={handleChangeBaseIncome}
                onChangeLivingExpense={(val) =>
                  mutateState((prev) => ({
                    ...prev,
                    livingExpense: roundCurrency(Math.max(0, val)),
                    isSampleData: false,
                  }))
                }
                onChangeSafeLimit={(val) =>
                  mutateState((prev) => ({ ...prev, safeDsrLimit: val }))
                }
                onChangeCautionLimit={(val) =>
                  mutateState((prev) => ({ ...prev, cautionDsrLimit: val }))
                }
                onOpenIncomeManager={() => {
                  setDebtsSubTab('income');
                  navigateToTab('debts');
                }}
                onOpenCardManager={handleOpenCardManager}
                onOpenLoanManager={handleOpenLoanManager}
                onOpenExpenseManager={() => handleOpenExpenseManager()}
                onOpenQuickExpense={() => {
                  setQuickExpenseCardId(undefined);
                  setQuickExpenseOpen(true);
                }}
                onOpenBillCalendar={handleOpenBillCalendar}
                onQuickPayAlert={setQuickPayAlert}
                onTogglePaid={handleTogglePaid}
                onToggleIncomeDeposit={handleToggleIncomeDeposit}
                onEditItem={handleEditItem}
                onOpenAdd={handleOpenAdd}
                onQuickAddSavings={handleQuickAddSavings}
                onSelectMonth={setActiveMonth}
                onNavigateTab={handleNavigateTab}
              />
            )}

                {activeTab === 'debts' && (
                  <DebtsAndCardsTab
                    subTab={debtsSubTab}
                    onSubTabChange={setDebtsSubTab}
                    lang={lang}
                    activeMonth={activeMonth}
                    summary={activeSummary}
                    items={state.items}
                    creditCards={state.creditCards}
                    loanLines={state.loanLines ?? []}
                    loanPayments={state.loanPayments ?? []}
                    incomes={state.incomes}
                    expenses={state.expenses}
                    expensePresets={state.expensePresets}
                    assets={state.assets}
                    defaultCashAssetId={state.defaultCashAssetId}
                    categoryBudgets={state.categoryBudgets ?? {}}
                    cardPayments={cardPayments}
                    receivables={state.receivables ?? []}
                    livingExpense={state.livingExpense}
                    defaultExpenseDate={defaultExpenseDate}
                    ledgerFilter={ledgerFilter}
                    onLedgerFilterChange={setLedgerFilter}
                    onTogglePaid={handleTogglePaid}
                    onEditItem={handleEditItem}
                    onDeleteItem={handleDeleteItem}
                    onOpenAddDebt={handleOpenAdd}
                    onOpenQuickExpenseForCard={(cardId) => {
                      setQuickExpenseCardId(cardId);
                      setQuickExpenseOpen(true);
                    }}
                    onSaveCard={handleSaveCard}
                    onDeleteCard={handleDeleteCard}
                    onPayCardBill={handlePayCardBill}
                    hasCashAccounts={hasRegularCashAccounts}
                    spendableCash={spendableCashNow}
                    onSaveLoanLine={handleSaveLoanLine}
                    onDeleteLoanLine={handleDeleteLoanLine}
                    onSaveLoanDrawdown={handleSaveLoanDrawdown}
                    onAddExtraPrepayment={handleAddExtraPrepayment}
                    onDeleteExtraPrepayment={handleDeleteExtraPrepayment}
                    onPayLoanInstallments={handlePayLoanInstallments}
                    onDeleteLoanPayment={handleDeleteLoanPayment}
                    onConfirmEarlyPayoff={handleConfirmEarlyPayoff}
                    onUndoEarlyPayoff={handleUndoEarlyPayoff}
                    onSaveIncome={handleSaveIncome}
                    onDeleteIncome={handleDeleteIncome}
                    onToggleIncomeDeposit={handleToggleIncomeDeposit}
                    onSaveExpense={handleSaveExpense}
                    onDeleteExpense={handleDeleteExpense}
                    onAddPreset={handleAddExpensePreset}
                    onDeletePreset={handleDeleteExpensePreset}
                    onUpdateCategoryBudget={handleUpdateCategoryBudget}
                    onChangeLivingExpense={(val) =>
                      mutateState((prev) => ({
                        ...prev,
                        livingExpense: roundCurrency(Math.max(0, val)),
                        isSampleData: false,
                      }))
                    }
                  />
                )}

                {activeTab === 'receivables' && (
                  <ReceivablesTab
                    lang={lang}
                    activeMonth={activeMonth}
                    receivables={state.receivables ?? []}
                    assets={state.assets}
                    creditCards={state.creditCards}
                    defaultCashAssetId={state.defaultCashAssetId}
                    onSaveReceivable={handleSaveReceivable}
                    onDeleteReceivable={handleDeleteReceivable}
                    onAddRepayment={handleAddReceivableRepayment}
                    onDeleteRepayment={handleDeleteReceivableRepayment}
                  />
                )}

                {activeTab === 'wealth' && (
                  <WealthTab
                    lang={lang}
                    state={state}
                    summary={activeSummary}
                    coverConfig={coverConfig}
                    onSaveAsset={handleSaveAsset}
                    onDeleteAsset={handleDeleteAsset}
                    onQuickAdjustAsset={handleQuickAdjustAsset}
                    onRecordTransfer={handleRecordTransfer}
                    onDeleteTransfer={handleDeleteTransfer}
                    onToggleEmergencyFlag={handleToggleEmergencyFlag}
                    onChangeEmergencyTargetMonths={handleChangeEmergencyTargetMonths}
                    onOpenDebts={() => {
                      setDebtsSubTab('debts');
                      navigateToTab('debts');
                    }}
                  />
                )}

                {activeTab === 'simulator' && (
                  <SimulatorTab
                    lang={lang}
                    summary={activeSummary}
                    livingExpense={state.livingExpense}
                    safeDsrLimit={state.safeDsrLimit}
                    cautionDsrLimit={state.cautionDsrLimit}
                    onAddSimulatedDebt={handleAddSimulatedDebt}
                    onSaveAsGoal={handleSaveSimulatedGoal}
                    onNavigateToGoals={() => navigateToTab('goals')}
                  />
                )}

                {activeTab === 'goals' && (
                  <GoalsTab
                    goals={state.goals}
                    lang={lang}
                    activeMonth={activeMonth}
                    monthlyHeadroom={activeSummary.headroom}
                    onSaveGoal={handleSaveGoal}
                    onDeleteGoal={handleDeleteGoal}
                  />
                )}

                {activeTab === 'timeline' && (
                  <TimelineTab
                    lang={lang}
                    subView={timelineSubView}
                    onSubViewChange={setTimelineSubView}
                    summaries={timelineSummaries}
                    activeSummary={activeSummary}
                    items={state.items}
                    creditCards={state.creditCards}
                    cardPayments={state.cardPayments}
                    loanLines={state.loanLines ?? []}
                    loanPayments={state.loanPayments ?? []}
                    receivables={state.receivables}
                    expenses={state.expenses}
                    activeMonth={activeMonth}
                    safeDsrLimit={state.safeDsrLimit}
                    monthlyHeadroom={activeSummary.headroom}
                    onSelectMonth={setActiveMonth}
                    onTogglePaid={handleTogglePaid}
                    onQuickPayAlert={setQuickPayAlert}
                    onInspectMonthLedger={(monthKey) => {
                      setActiveMonth(monthKey);
                      setLedgerFilter('all');
                      setDebtsSubTab('debts');
                      navigateToTab('debts');
                    }}
                    onOpenAddDebt={handleOpenAdd}
                    onQuickLogExpenseForDate={(dateKey) => handleOpenExpenseManager(dateKey)}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsTab
                    lang={lang}
                    config={coverConfig}
                    visualTheme={visualTheme}
                    resolvedTheme={resolvedTheme}
                    onChangeColorMode={handleChangeColorMode}
                    onSelectThemePreset={handleSelectThemePreset}
                    onSetCustomCover={handleSetCustomCover}
                    onSetCustomBackdrop={handleSetCustomBackdrop}
                    onResetVisualTheme={handleResetVisualTheme}
                    onSaveWelcomeProfile={handleSaveWelcomeProfile}
                    onChangePin={handleChangePin}
                    onTogglePinEnabled={handleTogglePinEnabled}
                    onResetPinToDefault={handleResetPinToDefault}
                    onLockNow={() => setIsCoverOpen(true)}
                  />
                )}

                {activeTab === 'backup' && (
                  <BackupTab
                    lang={lang}
                    state={state}
                    onRestoreBackup={handleRestoreBackup}
                    onResetWorkspace={handleResetWorkspace}
                    onOpenReport={() => setReportModalOpen(true)}
                  />
                )}
          </div>
        </main>
      </div>

      {/* Undo Delete Bar */}
      {deletedBackup && (
        <div className="no-print fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 glass-window text-slate-900 dark:text-white text-sm rounded-full shadow-2xl flex items-center gap-4 animate-panel-enter">
          <span className="truncate max-w-[220px]">
            {t(lang, 'deletedPrefix')} “{deletedBackup.name}”{' '}
            {t(lang, 'deletedSuffix')}
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t(lang, 'undo')}
          </button>
        </div>
      )}

      {/* Non-intrusive Account / Card Balance Update Toast */}
      {!deletedBackup && statusToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-4 py-2.5 glass-window text-slate-900 dark:text-white text-xs sm:text-sm rounded-full shadow-2xl flex items-center gap-3 animate-panel-enter"
        >
          <span className="truncate font-mono tabular-nums">{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            aria-label={isEn ? 'Dismiss' : 'ปิด'}
            className="text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Fixed Mobile / Tablet Bottom Navigation Bar */}
      <nav
        aria-label={isEn ? 'Mobile navigation' : 'แถบนำทางมือถือ'}
        className="lg:hidden no-print fixed bottom-0 left-0 right-0 z-40 border-t border-slate-900/10 dark:border-white/[0.08] bg-white/75 dark:bg-[#0D0E10]/88 backdrop-blur-2xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1.5 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setMobileActionSheetOpen(false);
              navigateToTab('overview');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'overview' && !mobileMoreOpen
                ? 'text-sky-700 dark:text-[#FAF8EC]'
                : 'text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white'
            }`}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {t(lang, 'tabOverview')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setMobileActionSheetOpen(false);
              navigateToTab('debts');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'debts' && !mobileMoreOpen
                ? 'text-sky-700 dark:text-[#FAF8EC]'
                : 'text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-4 h-4" aria-hidden="true" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {t(lang, 'tabDebts')}
            </span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setMobileActionSheetOpen((prev) => !prev);
              }}
              aria-label={isEn ? 'Quick log or add' : 'จดด่วนหรือเพิ่มรายการ'}
              aria-expanded={mobileActionSheetOpen}
              className="w-11 h-11 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            >
              <Plus
                className={`w-5 h-5 transition-transform ${
                  mobileActionSheetOpen ? 'rotate-45' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setMobileActionSheetOpen(false);
              navigateToTab('timeline');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'timeline' && !mobileMoreOpen
                ? 'text-sky-700 dark:text-[#FAF8EC]'
                : 'text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white'
            }`}
          >
            <CalendarRange className="w-4 h-4" aria-hidden="true" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {t(lang, 'tabTimeline')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileActionSheetOpen(false);
              setMobileMoreOpen((prev) => !prev);
            }}
            aria-expanded={mobileMoreOpen}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              mobileMoreOpen ||
              ['receivables', 'wealth', 'simulator', 'goals', 'settings', 'backup'].includes(
                activeTab
              )
                ? 'text-sky-700 dark:text-[#FAF8EC]'
                : 'text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {t(lang, 'navMore')}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Center '+' Quick Action Sheet */}
      {mobileActionSheetOpen && (
        <ModalPortal onClose={() => setMobileActionSheetOpen(false)}>
          <div
            className="lg:hidden no-print fixed inset-0 z-50 flex items-end bg-slate-900/35 dark:bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileActionSheetOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={isEn ? 'Quick Actions' : 'เมนูลัด'}
              onClick={(e) => e.stopPropagation()}
              className="w-full glass-window rounded-t-[28px] p-5 pb-7 space-y-3 animate-panel-enter"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Quick Entry' : 'บันทึกรายการด่วน'}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileActionSheetOpen(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-full bg-slate-900/8 text-slate-600 hover:text-slate-900 dark:bg-white/10 dark:text-white/75 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileActionSheetOpen(false);
                    setQuickExpenseCardId(undefined);
                    setQuickExpenseOpen(true);
                  }}
                  className="min-h-[54px] w-full px-4 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <ReceiptText className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">{t(lang, 'quickLogExpense')}</p>
                      <p className="text-xs text-white/75 dark:text-[#181816]/70">
                        {isEn
                          ? 'Cash, PromptPay, or Credit Card swipe'
                          : 'เงินสด พร้อมเพย์ หรือรูดบัตรเครดิต'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileActionSheetOpen(false);
                    handleOpenAdd(ledgerFilter === 'all' ? 'fixed' : ledgerFilter);
                  }}
                  className="min-h-[54px] w-full px-4 py-3 rounded-2xl bg-white/70 hover:bg-white/95 border border-slate-900/10 text-slate-900 dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/15 dark:text-white flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Plus className="w-5 h-5 shrink-0 text-sky-700 dark:text-[#FAF8EC]" />
                    <div>
                      <p className="text-sm font-semibold">{t(lang, 'addItem')}</p>
                      <p className="text-xs text-slate-500 dark:text-white/65">
                        {isEn
                          ? 'Fixed bill, installment, or recurring debt'
                          : 'รายจ่ายประจำ ผ่อนชำระ หรือบิลรายเดือน'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 dark:text-white/60" />
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Mobile 'More' Drawer */}
      {mobileMoreOpen && (
        <ModalPortal onClose={() => setMobileMoreOpen(false)}>
          <div
            className="lg:hidden no-print fixed inset-0 z-50 flex items-end bg-slate-900/35 dark:bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMoreOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t(lang, 'navMore')}
              onClick={(e) => e.stopPropagation()}
              className="w-full glass-window rounded-t-[28px] p-5 pb-7 space-y-4 animate-panel-enter"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t(lang, 'navMore')}</p>
                <div className="flex items-center gap-2">
                  {/* Mobile Light / Dark Toggle */}
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/10"
                    role="group"
                    aria-label={isEn ? 'Theme mode' : 'ธีมสี'}
                  >
                    <button
                      type="button"
                      onClick={() => handleChangeColorMode('dark')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        visualTheme.colorMode === 'dark'
                          ? 'bg-[#FAF8EC] text-[#141413]'
                          : 'text-slate-600 dark:text-white/60'
                      }`}
                    >
                      <Moon className="w-3 h-3" aria-hidden="true" />
                      <span>{isEn ? 'Dark' : 'มืด'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeColorMode('light')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        visualTheme.colorMode === 'light'
                          ? 'bg-white text-sky-800 shadow-xs'
                          : 'text-slate-600 dark:text-white/60'
                      }`}
                    >
                      <Sun className="w-3 h-3" aria-hidden="true" />
                      <span>{isEn ? 'Light' : 'สว่าง'}</span>
                    </button>
                  </div>

                  {/* Mobile Language Switcher */}
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/10"
                    role="group"
                    aria-label="Language"
                  >
                    {(['th', 'en'] as AppLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() =>
                          mutateState((prev) => ({
                            ...prev,
                            language: code,
                          }))
                        }
                        className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          lang === code
                            ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#141413]'
                            : 'text-slate-600 hover:text-slate-900 dark:text-white/60 dark:hover:text-white'
                        }`}
                      >
                        {code.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMoreOpen(false)}
                    aria-label={isEn ? 'Close' : 'ปิด'}
                    className="w-9 h-9 rounded-full bg-slate-900/8 text-slate-600 hover:text-slate-900 dark:bg-white/10 dark:text-white/75 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'receivables', label: t(lang, 'tabReceivables'), Icon: HandCoins },
                    { id: 'wealth', label: t(lang, 'tabWealth'), Icon: Landmark },
                    { id: 'simulator', label: t(lang, 'tabSimulator'), Icon: SlidersHorizontal },
                    { id: 'goals', label: t(lang, 'tabGoals'), Icon: Target },
                    { id: 'settings', label: t(lang, 'tabSettings'), Icon: Settings },
                    { id: 'backup', label: t(lang, 'tabBackup'), Icon: HardDrive },
                  ] as { id: AppTab; label: string; Icon: typeof Landmark }[]
                ).map(({ id, label, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        navigateToTab(id);
                        setMobileMoreOpen(false);
                      }}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-[#FAF8EC] dark:text-[#181816] dark:border-[#FAF8EC]'
                          : 'bg-white/70 hover:bg-white/95 text-slate-800 border-slate-900/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:text-white dark:border-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setReportModalOpen(true);
                  }}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border bg-white/70 hover:bg-white/95 text-slate-800 border-slate-900/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:text-white dark:border-white/10 flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{isEn ? 'PDF Report' : 'รายงาน PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setIsCoverOpen(true);
                  }}
                  className="col-span-2 min-h-[44px] px-3.5 py-2.5 rounded-2xl border bg-white/55 hover:bg-white/85 text-slate-700 hover:text-slate-900 border-slate-900/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] dark:text-white/80 dark:hover:text-white dark:border-white/10 flex items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Lock & Return to Cover PIN' : 'ล็อกหน้าปก PIN'}</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <QuickExpenseModal
        isOpen={quickExpenseOpen}
        lang={lang}
        activeMonth={activeMonth}
        creditCards={state.creditCards}
        assets={state.assets}
        defaultCashAssetId={state.defaultCashAssetId}
        expensePresets={state.expensePresets}
        initialCardId={quickExpenseCardId}
        onClose={() => {
          setQuickExpenseOpen(false);
          setQuickExpenseCardId(undefined);
        }}
        onSave={handleSaveExpense}
      />

      <DebtModal
        isOpen={modalOpen}
        lang={lang}
        activeMonth={activeMonth}
        creditCards={state.creditCards}
        loanLines={state.loanLines ?? []}
        hasCashAccounts={hasRegularCashAccounts}
        spendableCash={spendableCashNow}
        initialCategory={modalDefaultCategory}
        initialCardId={modalDefaultCardId}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveItem}
        onOpenCardManager={() => {
          setModalOpen(false);
          handleOpenCardManager();
        }}
      />

      <MonthlyReportModal
        isOpen={reportModalOpen}
        lang={lang}
        activeMonth={activeMonth}
        state={state}
        summary={activeSummary}
        onClose={() => setReportModalOpen(false)}
      />

      {quickPayAlert && (
        <ModalPortal>
          <QuickAlertPayModal
            lang={lang}
            alert={quickPayAlert}
            assets={state.assets}
            defaultCashAssetId={state.defaultCashAssetId}
            items={state.items}
            creditCards={state.creditCards}
            loanLines={state.loanLines ?? []}
            spendableCash={liquidCashNow}
            onClose={() => setQuickPayAlert(null)}
            onConfirm={handleConfirmQuickPayAlert}
          />
        </ModalPortal>
      )}
    </div>
  );
}
