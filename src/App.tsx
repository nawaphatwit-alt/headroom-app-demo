import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HardDrive,
  Home,
  Landmark,
  LayoutGrid,
  Lock,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { BackupTab } from './components/BackupTab';
import { CoverGateway } from './components/CoverGateway';
import { LedgerFilter } from './components/DebtLedger';
import { DebtModal } from './components/DebtModal';
import { DebtsAndCardsTab, DebtsSubTab } from './components/DebtsAndCardsTab';
import { GoalsTab } from './components/GoalsTab';
import { ModalPortal } from './components/ModalPortal';
import { MonthlyReportModal } from './components/MonthlyReportModal';
import { AppTab, OverviewTab } from './components/OverviewTab';
import { QuickExpenseModal } from './components/QuickExpenseModal';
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
} from './types/debt';
import {
  addMonths,
  buildMonthSummary,
  formatTHB,
  formatThaiMonthFull,
  getCurrentMonthKey,
  getTodayDateKey,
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

import backdropImg from './assets/images/app_finance_backdrop_1798389041299.jpg';

const BACKDROP_URL = backdropImg;

const HEADER_TABS: { id: AppTab; key: TranslationKey }[] = [
  { id: 'overview', key: 'tabOverview' },
  { id: 'debts', key: 'tabDebts' },
  { id: 'wealth', key: 'tabWealth' },
  { id: 'simulator', key: 'tabSimulator' },
  { id: 'goals', key: 'tabGoals' },
  { id: 'timeline', key: 'tabTimeline' },
  { id: 'settings', key: 'tabSettings' },
];

export default function App() {
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);

  // Finance & Navigation State (initialized immediately from localStorage — zero external APIs)
  const [state, setState] = useState<FinanceState>(() => loadLocalFinanceState());
  const [coverConfig, setCoverConfig] = useState<CoverSecurityConfig>(() =>
    loadCoverSecurityConfig()
  );
  const [isCoverOpen, setIsCoverOpen] = useState<boolean>(true);
  const [privacyMode, setPrivacyMode] = useState<boolean>(() => loadPrivacyMode());
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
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

  const cardPayments = state.cardPayments ?? [];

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
        cardPayments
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
    ]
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
          cardPayments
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
    ]
  );

  const mutateState = (updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => updater(prev));
  };

  const handleChangeBaseIncome = (val: number) => {
    mutateState((prev) => {
      const nextAmount = roundCurrency(Math.max(0, val));
      const recurringIdx = prev.incomes.findIndex((inc) => inc.recurring);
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
            startMonth: currentMonthKey,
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
      const exists = prev.incomes.some((i) => i.id === saved.id);
      const nextIncomes = exists
        ? prev.incomes.map((i) => (i.id === saved.id ? saved : i))
        : [saved, ...prev.incomes];
      const primaryRecurring = nextIncomes.find((i) => i.recurring);
      return {
        ...prev,
        incomes: nextIncomes,
        monthlyIncome: primaryRecurring ? primaryRecurring.amount : prev.monthlyIncome,
        isSampleData: false,
      };
    });
  };

  const handleDeleteIncome = (incomeId: string) => {
    mutateState((prev) => {
      const nextIncomes = prev.incomes.filter((i) => i.id !== incomeId);
      const primaryRecurring = nextIncomes.find((i) => i.recurring);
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
    const normalized: DailyExpenseItem = {
      ...saved,
      amount: roundCurrency(saved.amount),
    };
    const today = getTodayDateKey();

    let toastMessage: string | null = null;
    const prevExp = state.expenses.find((e) => e.id === normalized.id);
    if (normalized.assetId) {
      const targetAsset = state.assets.find((a) => a.id === normalized.assetId);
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
      const refundedAsset = state.assets.find((a) => a.id === prevExp.assetId);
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
      const linkedAsset = state.assets.find((a) => a.id === target.assetId);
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
              asset.id === existing.assetId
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
        const hasInc = nextIncomes.some((inc) => inc.id === yieldIncomeId);
        const yieldIncome: IncomeItem = {
          id: yieldIncomeId,
          name: yieldName,
          amount: cleanYield,
          recurring: true,
          startMonth: currentMonthKey,
        };
        nextIncomes = hasInc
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

      return {
        ...prev,
        assets: nextAssets,
        incomes: nextIncomes,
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
      const nextIncomes = target?.linkedIncomeId
        ? prev.incomes.filter((inc) => inc.id !== target.linkedIncomeId)
        : prev.incomes;
      return {
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
        incomes: nextIncomes,
        expenses: prev.expenses.map((exp) =>
          exp.assetId === assetId ? { ...exp, assetId: undefined } : exp
        ),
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

  const handlePayCardBill = (payment: CardPaymentRecord) => {
    const cleanPayment: CardPaymentRecord = {
      ...payment,
      amount: roundCurrency(payment.amount),
    };
    if (cleanPayment.amount <= 0) return;

    const card = state.creditCards.find((c) => c.id === cleanPayment.cardId);
    const asset = cleanPayment.assetId
      ? state.assets.find((a) => a.id === cleanPayment.assetId)
      : undefined;
    const today = getTodayDateKey();

    mutateState((prev) => {
      const nextAssets = cleanPayment.assetId
        ? prev.assets.map((a) =>
            a.id === cleanPayment.assetId
              ? {
                  ...a,
                  amount: roundCurrency(a.amount - cleanPayment.amount),
                  updatedAt: today,
                }
              : a
          )
        : prev.assets;

      return {
        ...prev,
        cardPayments: [cleanPayment, ...(prev.cardPayments ?? [])],
        assets: nextAssets,
        defaultCashAssetId: cleanPayment.assetId ?? prev.defaultCashAssetId,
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
    mutateState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === assetId
          ? { ...a, isEmergencyFund: !a.isEmergencyFund, updatedAt: today }
          : a
      ),
      isSampleData: false,
    }));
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
    setActiveTab(tab);
  };

  const handleOpenCardManager = () => {
    setDebtsSubTab('cards');
    setActiveTab('debts');
  };

  const handleOpenExpenseManager = (dateKey?: string) => {
    setDefaultExpenseDate(dateKey);
    setDebtsSubTab('expenses');
    setActiveTab('debts');
  };

  const handleOpenBillCalendar = () => {
    setTimelineSubView('calendar');
    setActiveTab('timeline');
  };

  const handleOpenAdd = (defaultCategory: DebtCategory = 'fixed', defaultCardId?: string) => {
    setEditingItem(null);
    setModalDefaultCategory(defaultCategory);
    setModalDefaultCardId(defaultCardId);
    setModalOpen(true);
  };

  const handleEditItem = (item: DebtItem) => {
    setEditingItem(item);
    setModalDefaultCategory(item.category);
    setModalDefaultCardId(undefined);
    setModalOpen(true);
  };

  const handleSaveItem = (saved: DebtItem) => {
    mutateState((prev) => {
      const exists = prev.items.some((i) => i.id === saved.id);
      const nextItems = exists
        ? prev.items.map((i) => (i.id === saved.id ? saved : i))
        : [saved, ...prev.items];
      return { ...prev, items: nextItems, isSampleData: false };
    });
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
    mutateState(() => restored);
  };

  const handleResetWorkspace = () => {
    mutateState((prev) => ({
      ...createEmptyState(),
      language: prev.language,
    }));
  };

  const handleTogglePaid = (itemId: string) => {
    mutateState((prev) => ({
      ...prev,
      isSampleData: false,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const already = item.paidMonths.includes(activeMonth);
        return {
          ...item,
          paidMonths: already
            ? item.paidMonths.filter((m) => m !== activeMonth)
            : [...item.paidMonths, activeMonth],
        };
      }),
    }));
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

  const railItems: { id: AppTab; label: string; Icon: typeof Home }[] = [
    { id: 'overview', label: t(lang, 'tabOverview'), Icon: Home },
    { id: 'debts', label: t(lang, 'tabDebts'), Icon: Wallet },
    { id: 'wealth', label: t(lang, 'tabWealth'), Icon: Landmark },
    { id: 'simulator', label: t(lang, 'tabSimulator'), Icon: SlidersHorizontal },
    { id: 'goals', label: t(lang, 'tabGoals'), Icon: Target },
    { id: 'timeline', label: t(lang, 'tabTimeline'), Icon: CalendarRange },
    { id: 'settings', label: t(lang, 'tabSettings'), Icon: Settings },
    { id: 'backup', label: t(lang, 'tabBackup'), Icon: HardDrive },
  ];

  if (isCoverOpen) {
    return (
      <CoverGateway
        lang={lang}
        config={coverConfig}
        initialPrivacyMode={privacyMode}
        onChangeLanguage={(code) =>
          mutateState((prev) => ({
            ...prev,
            language: code,
          }))
        }
        onUnlock={handleUnlockCover}
        onResetPinToDefault={handleResetPinToDefault}
      />
    );
  }

  return (
    <div
      className={`relative min-h-screen bg-[#141311] text-white flex items-center justify-center px-3 sm:px-6 lg:px-8 pt-4 sm:pt-7 md:pt-8 pb-24 md:pb-8 overflow-x-hidden ${
        privacyMode ? 'privacy-active' : ''
      }`}
    >
      {/* Ambient Blurred Dark Architectural Backdrop */}
      <div className="no-print fixed inset-0 z-0 pointer-events-none">
        <img
          src={BACKDROP_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-105 blur-[7px] opacity-70"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#161513]/72 via-[#1D1B19]/50 to-[#11100F]/82"
          aria-hidden="true"
        />
      </div>

      {/* Spatial Stage: Floating Left Icon Rail + Main Smoked-Glass Window */}
      <div className="no-print relative z-10 w-full max-w-[1360px] flex items-center gap-5 animate-workspace-reveal">
        {/* Floating Left Vertical Glass Rail (Desktop XL) */}
        <aside
          aria-label={isEn ? 'Quick navigation' : 'แถบนำทางด่วน'}
          className="hidden xl:flex flex-col items-center gap-2 p-2 rounded-full glass-window shrink-0"
        >
          {railItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                title={label}
                aria-label={label}
                className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/20 text-[#FAF8EC] shadow-inner'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>
            );
          })}

        </aside>

        {/* Main Floating Smoked-Glass Window */}
        <div className="flex-1 min-w-0 glass-window rounded-[32px] p-5 sm:p-7 lg:p-8 flex flex-col gap-6">
          {/* Top Bar inside Glass Window (3-Zone Contract: Brand · 5 Tabs · Primary Action) */}
          <header className="flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Headroom
            </button>

            {/* Zone 2: Frosted Capsule Navigation Tabs (Desktop, 6 compact single-line items) */}
            <nav
              aria-label={isEn ? 'Primary navigation' : 'เมนูหลัก'}
              className="hidden md:flex items-center gap-0.5 lg:gap-1 p-1 rounded-full bg-white/[0.08] border border-white/10"
            >
              {HEADER_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 lg:px-3.5 py-2 text-xs sm:text-sm font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#FAF8EC] text-[#181816] shadow-xs'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {t(lang, tab.key)}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Desktop Primary Action + Mobile Quick Expense Shortcut */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickExpenseCardId(undefined);
                  setQuickExpenseOpen(true);
                }}
                className="md:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'quickLogExpense')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenAdd(ledgerFilter === 'all' ? 'fixed' : ledgerFilter)}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t(lang, 'addItem')}</span>
              </button>
            </div>
          </header>

          {/* Compact Workspace Sub-Bar: Month Switcher + Language Toggle + Local / Google Sheets Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
            <div className="flex items-center gap-2 pt-2">
              <div className="inline-flex items-center bg-black/25 border border-white/10 rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, -1))}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="p-1.5 text-white/65 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-3 text-xs sm:text-sm font-medium text-white whitespace-nowrap select-none">
                  {formatThaiMonthFull(activeMonth, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveMonth((m) => addMonths(m, 1))}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="p-1.5 text-white/65 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {activeMonth !== currentMonthKey && (
                <button
                  type="button"
                  onClick={() => setActiveMonth(currentMonthKey)}
                  className="px-2.5 py-1 text-xs text-white/65 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t(lang, 'backCurrentMonth')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 pt-2 text-xs text-white/65">
              {/* Return to Full-Screen Cover / Lock Button */}
              <button
                type="button"
                onClick={() => setIsCoverOpen(true)}
                title={isEn ? 'Lock & Return to Cover' : 'ล็อกและกลับไปหน้าปก'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 hover:border-white/25 bg-black/25 text-white/70 hover:text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{isEn ? 'Lock' : 'ล็อกหน้าปก'}</span>
              </button>

              {/* Privacy Mode Toggle (Eye / EyeOff + 'P' shortcut) */}
              <button
                type="button"
                onClick={() => setPrivacyMode((prev) => !prev)}
                aria-pressed={privacyMode}
                title={
                  isEn
                    ? privacyMode
                      ? 'Show numbers (P)'
                      : 'Hide numbers · Privacy Mode (P)'
                    : privacyMode
                    ? 'แสดงตัวเลข (P)'
                    : 'โหมดซ่อนตัวเลข (P)'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  privacyMode
                    ? 'bg-[#FAF8EC] text-[#181816] border-[#FAF8EC]'
                    : 'bg-black/25 text-white/70 hover:text-white border-white/10 hover:border-white/25'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {privacyMode
                    ? isEn
                      ? 'Hidden'
                      : 'ซ่อนเลข'
                    : isEn
                    ? 'Privacy'
                    : 'ซ่อนเลข'}
                </span>
              </button>

              {/* Printable Monthly PDF Statement Button */}
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                title={isEn ? 'Monthly Financial PDF Report' : 'รายงานสรุปประจำเดือน (พิมพ์ PDF)'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 hover:border-white/25 bg-black/25 text-white/70 hover:text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{isEn ? 'PDF Report' : 'รายงาน PDF'}</span>
              </button>

              {/* Compact TH | EN Language Switcher */}
              <div
                className="inline-flex items-center p-0.5 rounded-full bg-black/25 border border-white/10"
                role="group"
                aria-label="Language switcher"
              >
                {(['th', 'en'] as AppLanguage[]).map((code) => {
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() =>
                        mutateState((prev) => ({
                          ...prev,
                          language: code,
                        }))
                      }
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FAF8EC] text-[#181816]'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  );
                })}
              </div>

              <span aria-hidden="true" className="text-white/25 hidden sm:inline">
                ·
              </span>

              <span className="inline-flex items-center gap-1.5 text-white/60 whitespace-nowrap">
                <HardDrive className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                {t(lang, 'localSaved')}
              </span>
              {activeTab !== 'backup' && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('backup')}
                    className="inline-flex items-center gap-1.5 text-[#FAF8EC] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t(lang, 'backupAndExport')}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Active Tab Content */}
          <main className="min-h-[420px]">
            <div key={activeTab} className="animate-panel-enter">
              {activeTab === 'overview' && (
                <OverviewTab
                  lang={lang}
                  summary={activeSummary}
                  items={state.items}
                  incomes={state.incomes}
                  creditCards={state.creditCards}
                  cardPayments={cardPayments}
                  goals={state.goals}
                  expenses={state.expenses}
                  monthlyIncome={state.monthlyIncome}
                  livingExpense={state.livingExpense}
                  safeDsrLimit={state.safeDsrLimit}
                  cautionDsrLimit={state.cautionDsrLimit}
                  headroomMode={headroomMode}
                  onChangeHeadroomMode={(mode) =>
                    mutateState((prev) => ({ ...prev, headroomMode: mode }))
                  }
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
                    setActiveTab('debts');
                  }}
                  onOpenCardManager={handleOpenCardManager}
                  onOpenExpenseManager={() => handleOpenExpenseManager()}
                  onOpenQuickExpense={() => {
                    setQuickExpenseCardId(undefined);
                    setQuickExpenseOpen(true);
                  }}
                  onOpenBillCalendar={handleOpenBillCalendar}
                  onTogglePaid={handleTogglePaid}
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
                    incomes={state.incomes}
                    expenses={state.expenses}
                    expensePresets={state.expensePresets}
                    assets={state.assets}
                    defaultCashAssetId={state.defaultCashAssetId}
                    categoryBudgets={state.categoryBudgets ?? {}}
                    cardPayments={cardPayments}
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
                    onSaveIncome={handleSaveIncome}
                    onDeleteIncome={handleDeleteIncome}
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

                {activeTab === 'wealth' && (
                  <WealthTab
                    lang={lang}
                    state={state}
                    summary={activeSummary}
                    onSaveAsset={handleSaveAsset}
                    onDeleteAsset={handleDeleteAsset}
                    onQuickAdjustAsset={handleQuickAdjustAsset}
                    onToggleEmergencyFlag={handleToggleEmergencyFlag}
                    onChangeEmergencyTargetMonths={handleChangeEmergencyTargetMonths}
                    onOpenDebts={() => {
                      setDebtsSubTab('debts');
                      setActiveTab('debts');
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
                    onNavigateToGoals={() => setActiveTab('goals')}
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
                    expenses={state.expenses}
                    activeMonth={activeMonth}
                    safeDsrLimit={state.safeDsrLimit}
                    monthlyHeadroom={activeSummary.headroom}
                    onSelectMonth={setActiveMonth}
                    onTogglePaid={handleTogglePaid}
                    onInspectMonthLedger={(monthKey) => {
                      setActiveMonth(monthKey);
                      setLedgerFilter('all');
                      setDebtsSubTab('debts');
                      setActiveTab('debts');
                    }}
                    onOpenAddDebt={handleOpenAdd}
                    onQuickLogExpenseForDate={(dateKey) => handleOpenExpenseManager(dateKey)}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsTab
                    lang={lang}
                    config={coverConfig}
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
      </div>

      {/* Undo Delete Bar */}
      {deletedBackup && (
        <div className="no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 glass-window text-white text-sm rounded-full shadow-2xl flex items-center gap-4 animate-panel-enter">
          <span className="truncate max-w-[220px]">
            {t(lang, 'deletedPrefix')} “{deletedBackup.name}”{' '}
            {t(lang, 'deletedSuffix')}
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 font-medium text-[#FAF8EC] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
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
          className="no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-4 py-2.5 glass-window text-white text-xs sm:text-sm rounded-full shadow-2xl flex items-center gap-3 animate-panel-enter"
        >
          <span className="truncate font-mono tabular-nums">{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            aria-label={isEn ? 'Dismiss' : 'ปิด'}
            className="text-white/60 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label={isEn ? 'Mobile navigation' : 'แถบนำทางมือถือ'}
        className="md:hidden no-print fixed bottom-0 left-0 right-0 z-40 border-t border-white/15 bg-[#191816]/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1.5 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setMobileActionSheetOpen(false);
              setActiveTab('overview');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'overview' && !mobileMoreOpen
                ? 'text-[#FAF8EC]'
                : 'text-white/60 hover:text-white'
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
              setActiveTab('debts');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'debts' && !mobileMoreOpen
                ? 'text-[#FAF8EC]'
                : 'text-white/60 hover:text-white'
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
              className="w-11 h-11 rounded-full bg-[#FAF8EC] text-[#181816] hover:bg-white shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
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
              setActiveTab('timeline');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'timeline' && !mobileMoreOpen
                ? 'text-[#FAF8EC]'
                : 'text-white/60 hover:text-white'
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
              ['wealth', 'simulator', 'goals', 'settings', 'backup'].includes(activeTab)
                ? 'text-[#FAF8EC]'
                : 'text-white/60 hover:text-white'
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
            className="md:hidden no-print fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileActionSheetOpen(false)}
          >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Quick Actions' : 'เมนูลัด'}
            onClick={(e) => e.stopPropagation()}
            className="w-full glass-window rounded-t-[28px] p-5 pb-7 border-t border-white/15 space-y-3 animate-panel-enter"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                {isEn ? 'Quick Entry' : 'บันทึกรายการด่วน'}
              </p>
              <button
                type="button"
                onClick={() => setMobileActionSheetOpen(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-full bg-white/10 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer"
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
                className="min-h-[54px] w-full px-4 py-3 rounded-2xl bg-[#FAF8EC] text-[#181816] hover:bg-white flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <ReceiptText className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">{t(lang, 'quickLogExpense')}</p>
                    <p className="text-xs text-[#181816]/70">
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
                className="min-h-[54px] w-full px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Plus className="w-5 h-5 shrink-0 text-[#FAF8EC]" />
                  <div>
                    <p className="text-sm font-semibold">{t(lang, 'addItem')}</p>
                    <p className="text-xs text-white/65">
                      {isEn
                        ? 'Fixed bill, installment, or recurring debt'
                        : 'รายจ่ายประจำ ผ่อนชำระ หรือบิลรายเดือน'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-white/60" />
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
            className="md:hidden no-print fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMoreOpen(false)}
          >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t(lang, 'navMore')}
            onClick={(e) => e.stopPropagation()}
            className="w-full glass-window rounded-t-[28px] p-5 pb-7 border-t border-white/15 space-y-4 animate-panel-enter"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">{t(lang, 'navMore')}</p>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-full bg-white/10 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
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
                      setActiveTab(id);
                      setMobileMoreOpen(false);
                    }}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FAF8EC] text-[#181816] border-[#FAF8EC]'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-white border-white/10'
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
                className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border bg-white/[0.06] hover:bg-white/[0.12] text-white border-white/10 flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{isEn ? 'PDF Report' : 'รายงาน PDF'}</span>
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
        initialDate={defaultExpenseDate}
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
    </div>
  );
}
