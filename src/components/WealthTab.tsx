import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CheckCircle2,
  Coins,
  EyeOff,
  KeyRound,
  Landmark,
  Lock,
  LockOpen,
  Minus,
  OctagonAlert,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AccountTransferRecord,
  AppLanguage,
  AssetCategory,
  AssetItem,
  FinanceState,
  MonthSummary,
} from '../types/debt';
import {
  ASSET_CATEGORY_ORDER,
  buildWealthAnalytics,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  getAssetCategoryLabel,
  getTodayDateKey,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { CoverSecurityConfig } from '../utils/pinSecurity';
import { loadVaultPinConfig, VaultPinConfig } from '../utils/vaultPinSecurity';
import { AccountTransferModal } from './AccountTransferModal';
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';
import { ModalPortal } from './ModalPortal';
import { VaultPinModal, VaultPinModalMode } from './VaultPinModal';

interface WealthTabProps {
  lang: AppLanguage;
  state: FinanceState;
  summary: MonthSummary;
  coverConfig: CoverSecurityConfig;
  onSaveAsset: (asset: AssetItem, syncYieldToIncome?: boolean) => void;
  onDeleteAsset: (assetId: string) => void;
  onQuickAdjustAsset: (assetId: string, delta: number) => void;
  onRecordTransfer: (transfer: AccountTransferRecord) => void;
  onDeleteTransfer: (transferId: string) => void;
  onToggleEmergencyFlag: (assetId: string) => void;
  onChangeEmergencyTargetMonths: (months: number) => void;
  onOpenDebts: () => void;
}

type AssetFilter = 'all' | 'liquid' | 'invested' | 'fixed';

const TARGET_MONTH_OPTIONS = [3, 6, 9, 12];

function getAssetIcon(cat: AssetCategory) {
  if (cat === 'cash') return Banknote;
  if (cat === 'deposit') return PiggyBank;
  if (cat === 'investment') return TrendingUp;
  if (cat === 'gold_crypto') return Coins;
  return Building2;
}

export function WealthTab({
  lang,
  state,
  summary,
  coverConfig,
  onSaveAsset,
  onDeleteAsset,
  onQuickAdjustAsset,
  onRecordTransfer,
  onDeleteTransfer,
  onToggleEmergencyFlag,
  onChangeEmergencyTargetMonths,
  onOpenDebts,
}: WealthTabProps) {
  const isEn = lang === 'en';
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [hoveredCat, setHoveredCat] = useState<AssetCategory | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [vaultPinConfig, setVaultPinConfig] = useState<VaultPinConfig>(() =>
    loadVaultPinConfig()
  );
  const [vaultPinModalOpen, setVaultPinModalOpen] = useState(false);
  const [vaultPinModalMode, setVaultPinModalMode] = useState<VaultPinModalMode>('unlock');
  const [modalOpen, setModalOpen] = useState(false);

  const handleRequestOpenVault = () => {
    setVaultPinModalMode(vaultPinConfig.isConfigured ? 'unlock' : 'setup');
    setVaultPinModalOpen(true);
  };

  const handleRequestChangeVaultPin = () => {
    setVaultPinModalMode('change');
    setVaultPinModalOpen(true);
  };
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferIncludeVault, setTransferIncludeVault] = useState(false);
  const [transferInitialFromId, setTransferInitialFromId] = useState<string | undefined>(undefined);
  const [needTwoAccountsNotice, setNeedTwoAccountsNotice] = useState(false);
  const [showAllTransfers, setShowAllTransfers] = useState(false);
  const [confirmReverseId, setConfirmReverseId] = useState<string | null>(null);

  // Asset Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('cash');
  const [amountRaw, setAmountRaw] = useState('');
  const [monthlyYieldRaw, setMonthlyYieldRaw] = useState('');
  const [syncYieldToIncome, setSyncYieldToIncome] = useState(false);
  const [isEmergencyFund, setIsEmergencyFund] = useState(false);
  const [institution, setInstitution] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const analytics = useMemo(
    () => buildWealthAnalytics(state, summary, lang),
    [state, summary, lang]
  );

  const regularAssets = useMemo(
    () => state.assets.filter((a) => !a.isEmergencyFund).sort((a, b) => b.amount - a.amount),
    [state.assets]
  );

  const emergencyAssets = useMemo(
    () => state.assets.filter((a) => a.isEmergencyFund).sort((a, b) => b.amount - a.amount),
    [state.assets]
  );

  const emergencyAssetIdSet = useMemo(
    () => new Set(emergencyAssets.map((a) => a.id)),
    [emergencyAssets]
  );

  const filteredAssets = useMemo(() => {
    if (filter === 'all') return regularAssets;
    if (filter === 'liquid') {
      return regularAssets.filter((a) => a.category === 'cash' || a.category === 'deposit');
    }
    if (filter === 'invested') {
      return regularAssets.filter(
        (a) => a.category === 'investment' || a.category === 'gold_crypto'
      );
    }
    return regularAssets.filter((a) => a.category === 'property');
  }, [regularAssets, filter]);

  const sortedTransfers = useMemo(
    () =>
      [...(state.accountTransfers ?? [])].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    [state.accountTransfers]
  );

  // Strictly conceal vault-related transfers from the main public transfer history
  const publicTransfers = useMemo(
    () =>
      sortedTransfers.filter(
        (xfer) =>
          !emergencyAssetIdSet.has(xfer.fromAssetId) &&
          !emergencyAssetIdSet.has(xfer.toAssetId)
      ),
    [sortedTransfers, emergencyAssetIdSet]
  );

  const vaultTransfers = useMemo(
    () =>
      sortedTransfers.filter(
        (xfer) =>
          emergencyAssetIdSet.has(xfer.fromAssetId) ||
          emergencyAssetIdSet.has(xfer.toAssetId)
      ),
    [sortedTransfers, emergencyAssetIdSet]
  );

  const visibleTransfers = showAllTransfers
    ? publicTransfers
    : publicTransfers.slice(0, 6);

  const totalTransferredVolume = useMemo(
    () => publicTransfers.reduce((sum, item) => sum + item.amount, 0),
    [publicTransfers]
  );

  const assetNameById = useMemo(
    () => new Map<string, string>(state.assets.map((a) => [a.id, a.name])),
    [state.assets]
  );

  const handleOpenTransfer = (fromId?: string, includeVault = false) => {
    const pool = includeVault ? state.assets : regularAssets;
    if (pool.length < 2) {
      setNeedTwoAccountsNotice(true);
      window.setTimeout(() => setNeedTwoAccountsNotice(false), 4500);
      return;
    }
    setNeedTwoAccountsNotice(false);
    setTransferIncludeVault(includeVault);
    setTransferInitialFromId(fromId);
    setTransferModalOpen(true);
  };

  const openAddModal = (presetCat: AssetCategory = 'cash', presetEmergency = false) => {
    setEditingAsset(null);
    setName('');
    setCategory(presetCat);
    setAmountRaw('');
    setMonthlyYieldRaw('');
    setSyncYieldToIncome(false);
    setIsEmergencyFund(presetEmergency);
    setInstitution('');
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (asset: AssetItem) => {
    setEditingAsset(asset);
    setName(asset.name);
    setCategory(asset.category);
    setAmountRaw(formatCurrencyInputValue(asset.amount));
    setMonthlyYieldRaw(
      asset.monthlyYield && asset.monthlyYield > 0
        ? formatCurrencyInputValue(asset.monthlyYield)
        : ''
    );
    setSyncYieldToIncome(Boolean(asset.linkedIncomeId));
    setIsEmergencyFund(asset.isEmergencyFund);
    setInstitution(asset.institution ?? '');
    setNote(asset.note ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleCategoryChange = (nextCat: AssetCategory) => {
    setCategory(nextCat);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    const amount = parseCurrencyInput(amountRaw);
    const monthlyYield = parseCurrencyInput(monthlyYieldRaw);
    if (!cleanedName) {
      setFormError(isEn ? 'Please enter an asset name.' : 'กรุณากรอกชื่อสินทรัพย์หรือบัญชี');
      return;
    }

    const id =
      editingAsset?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `asset-${Date.now()}`);

    onSaveAsset(
      {
        id,
        name: cleanedName,
        category,
        amount,
        monthlyYield: monthlyYield > 0 ? monthlyYield : undefined,
        linkedIncomeId: editingAsset?.linkedIncomeId,
        isEmergencyFund,
        institution: institution.trim() || undefined,
        note: note.trim() || undefined,
        updatedAt: getTodayDateKey(),
      },
      monthlyYield > 0 && syncYieldToIncome
    );
    setModalOpen(false);
  };

  // Ring geometry: Regular Liquid Share % (for public Row 1) & Emergency Runway (for Vault Modal ONLY)
  const ringR = 34;
  const ringC = 2 * Math.PI * ringR;
  const regularLiquidSharePct =
    analytics.totalAssets > 0
      ? Math.min(100, (analytics.regularLiquidTotal / analytics.totalAssets) * 100)
      : 0;
  const regularLiquidDashOffset = ringC - (regularLiquidSharePct / 100) * ringC;

  const runwayDashOffset = ringC - (analytics.runwayProgressPct / 100) * ringC;
  const runwayStrokeColor =
    analytics.monthlyEssentialBurn <= 0
      ? '#FAF8EC'
      : analytics.runwayMonths >= analytics.targetMonths
      ? '#6EE7B7'
      : analytics.runwayMonths >= Math.min(3, analytics.targetMonths * 0.5)
      ? '#FCD34D'
      : '#FDA4AF';

  // Asset Allocation Donut SVG geometry (regular assets only)
  const donutR = 62;
  const donutC = 2 * Math.PI * donutR;
  const activeSlices = useMemo(() => {
    const nonZero = analytics.allocationByCategory.filter((r) => r.amount > 0);
    let cumulative = 0;
    return nonZero.map((row) => {
      const length = (row.sharePercent / 100) * donutC;
      const offset = -cumulative;
      cumulative += length;
      return { ...row, length, offset };
    });
  }, [analytics.allocationByCategory, donutC]);

  const focusedSlice = hoveredCat
    ? activeSlices.find((s) => s.category === hoveredCat) ?? null
    : null;

  const assetToDebtRatio =
    analytics.totalLiabilities > 0
      ? analytics.totalAssets / analytics.totalLiabilities
      : null;

  const filterButtons: { id: AssetFilter; label: string }[] = [
    { id: 'all', label: isEn ? 'All Assets' : 'สินทรัพย์ทั้งหมด' },
    { id: 'liquid', label: isEn ? 'Cash & Deposits' : 'เงินสด & เงินฝาก' },
    { id: 'invested', label: isEn ? 'Investments' : 'ลงทุน & ทอง' },
    { id: 'fixed', label: isEn ? 'Property / Other' : 'อสังหาฯ / อื่นๆ' },
  ];

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Row 1: Hero Balance Sheet + Regular Liquidity Ring + 3 Big Tabular KPIs (Emergency Vault Excluded) */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-6 sm:gap-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
              {isEn ? (
                <>
                  Net Worth &
                  <br />
                  Portfolio
                </>
              ) : (
                <>
                  สินทรัพย์สุทธิ
                  <br />
                  &amp; พอร์ตหลัก
                </>
              )}
            </h1>
            <button
              type="button"
              onClick={handleRequestOpenVault}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-[#FAF8EC]/80 hover:text-sky-700 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
              <span>
                {vaultPinConfig.isConfigured
                  ? isEn
                    ? 'Emergency Vault PIN-locked · Unlock'
                    : 'ตู้เซฟเงินสำรองล็อกด้วยรหัสแยก · กดปลดล็อก'
                  : isEn
                  ? 'Emergency Vault hidden · Set 4-digit PIN'
                  : 'แยกเงินสำรองในตู้เซฟลับ · กดตั้งรหัส 4 หลัก'}
              </span>
            </button>
          </div>

          {/* Circular Regular Cash Liquidity Gauge (Strictly Regular Assets Only) */}
          <div
            className="relative w-22 h-22 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center"
            title={
              isEn
                ? `Regular Cash & Deposits Share: ${Math.round(regularLiquidSharePct)}% of regular assets`
                : `สัดส่วนเงินสดและเงินฝากปกติ: ${Math.round(regularLiquidSharePct)}% ของสินทรัพย์หลัก`
            }
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={ringR}
                fill="none"
                stroke="var(--chart-grid)"
                strokeWidth="8"
              />
              <circle
                cx="42"
                cy="42"
                r={ringR}
                fill="none"
                stroke="var(--chart-accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={
                  analytics.totalAssets > 0 ? regularLiquidDashOffset : ringC
                }
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-none">
                {analytics.totalAssets > 0 ? `${Math.round(regularLiquidSharePct)}%` : '—'}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-white/55 mt-0.5">
                {isEn ? 'liquid' : 'สภาพคล่อง'}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Large Horizontal Balance Sheet KPIs */}
        <div className="grid grid-cols-3 gap-4 sm:gap-7 xl:gap-9">
          <div className="kpi-tile min-w-0">
            <div className="text-xs text-slate-600 dark:text-white/60 truncate">
              {isEn ? 'Net Worth' : 'ความมั่งคั่งสุทธิ'}
            </div>
            <div
              className={`mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none sensitive-value ${
                analytics.netWorth < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-white'
              }`}
            >
              {analytics.netWorth < 0 ? '-' : ''}
              <AnimatedNumber value={Math.abs(analytics.netWorth)} />
              <sup className="text-xs sm:text-sm font-normal text-slate-700 dark:text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-white/55 tabular-nums truncate">
              {assetToDebtRatio !== null
                ? isEn
                  ? `Asset/Debt ${assetToDebtRatio.toFixed(2)}×`
                  : `สินทรัพย์ต่อหนี้ ${assetToDebtRatio.toFixed(2)} เท่า`
                : isEn
                ? 'Debt-free balance sheet'
                : 'ปลอดภาระหนี้คงค้าง'}
            </div>
          </div>

          <div className="kpi-tile min-w-0">
            <div className="text-xs text-slate-600 dark:text-white/60 truncate">
              {isEn ? 'Total Assets' : 'สินทรัพย์รวม'}
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
              <AnimatedNumber value={analytics.totalAssets} />
              <sup className="text-xs sm:text-sm font-normal text-slate-700 dark:text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-white/55 tabular-nums truncate sensitive-value">
              {isEn ? 'Cash & Deposits ' : 'เงินสด/ฝากปกติ '}
              {formatTHB(analytics.regularLiquidTotal)}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDebts}
            className="kpi-tile text-left group cursor-pointer focus:outline-none min-w-0"
            title={isEn ? 'View debts and cards' : 'ดูรายการหนี้และบัตรเครดิต'}
          >
            <div className="text-xs text-slate-600 dark:text-white/60 group-hover:text-slate-950 dark:group-hover:text-white transition-colors truncate">
              {isEn ? 'Total Liabilities' : 'หนี้สินคงเหลือรวม'}
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-slate-900 dark:text-white sensitive-value">
              <AnimatedNumber value={analytics.totalLiabilities} />
              <sup className="text-xs sm:text-sm font-normal text-slate-700 dark:text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-white/50 tabular-nums truncate">
              {isEn ? 'Auto-synced from Debts & Cards' : 'คำนวณอัตโนมัติจากหนี้ & บัตร'}
            </div>
          </button>
        </div>
      </div>

      {/* Row 2: Analytical Bento Grid (7-col Allocation Donut + 5-col Warm Ivory Emergency Planner) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-stagger-1">
        {/* Left (7 cols): Interactive Asset Allocation & Liquidity Donut */}
        <SpotlightPanel className="lg:col-span-7 rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Asset Allocation & Liquidity' : 'สัดส่วนสินทรัพย์และสภาพคล่อง'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                {isEn
                  ? 'Regular portfolio breakdown (Secret Emergency Vault excluded).'
                  : 'สัดส่วนสินทรัพย์หลัก (ไม่รวมบัญชีในตู้เซฟเงินสำรองฉุกเฉิน)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAddModal('cash')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Add Asset' : 'เพิ่มสินทรัพย์'}</span>
            </button>
          </div>

          {analytics.totalAssets === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] flex items-center justify-center text-sky-700 dark:text-[#FAF8EC]">
                <Landmark className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {isEn ? 'No assets recorded yet' : 'ยังไม่มีรายการสินทรัพย์ในพอร์ต'}
              </p>
              <p className="text-xs text-slate-500 dark:text-white/55 max-w-sm mx-auto leading-relaxed">
                {isEn
                  ? 'Add your savings accounts, deposits, funds, or gold to visualize net worth and emergency runway.'
                  : 'เริ่มเพิ่มเงินฝากออมทรัพย์ บัญชีสำรองฉุกเฉิน กองทุน หรือทองคำ เพื่อดูภาพรวมความมั่งคั่งสุทธิ'}
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddModal('cash')}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? '+ Cash / Bank Savings' : '+ บัญชีออมทรัพย์ / เงินสด'}
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal('investment')}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/12 dark:border-white/12 rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? '+ Funds / Stocks' : '+ กองทุน / หุ้น'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Interactive SVG Donut */}
              <div className="sm:col-span-5 flex items-center justify-center">
                <div
                  className="relative w-44 h-44 flex items-center justify-center"
                  onMouseLeave={() => setHoveredCat(null)}
                >
                  <svg
                    className="w-full h-full -rotate-90"
                    viewBox="0 0 160 160"
                    role="img"
                    aria-label={isEn ? 'Asset allocation chart' : 'กราฟสัดส่วนสินทรัพย์'}
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r={donutR}
                      fill="none"
                      stroke="var(--chart-grid)"
                      strokeWidth="16"
                    />
                    {activeSlices.map((slice) => {
                      const dimmed = hoveredCat !== null && hoveredCat !== slice.category;
                      return (
                        <circle
                          key={slice.category}
                          cx="80"
                          cy="80"
                          r={donutR}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth={hoveredCat === slice.category ? '19' : '16'}
                          strokeDasharray={`${Math.max(2, slice.length - 2)} ${donutC}`}
                          strokeDashoffset={slice.offset}
                          onMouseEnter={() => setHoveredCat(slice.category)}
                          className="transition-all duration-200 cursor-pointer"
                          style={{ opacity: dimmed ? 0.3 : 1 }}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
                    <span className="text-[11px] text-slate-500 dark:text-white/55 truncate max-w-[110px]">
                      {focusedSlice
                        ? getAssetCategoryLabel(focusedSlice.category, lang)
                        : isEn
                        ? 'Total Assets'
                        : 'รวมทั้งหมด'}
                    </span>
                    <span className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white sensitive-value">
                      {formatTHB(focusedSlice ? focusedSlice.amount : analytics.totalAssets)}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-white/50">
                      {focusedSlice
                        ? `${Math.round(focusedSlice.sharePercent)}%`
                        : `${regularAssets.length} ${isEn ? 'items' : 'รายการ'}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Allocation Breakdown Rows */}
              <div
                className="sm:col-span-7 space-y-2.5"
                onMouseLeave={() => setHoveredCat(null)}
              >
                {analytics.allocationByCategory
                  .filter((row) => row.amount > 0)
                  .map((row) => {
                    const isFocused = hoveredCat === row.category;
                    return (
                      <div
                        key={row.category}
                        onMouseEnter={() => setHoveredCat(row.category)}
                        className={`rounded-2xl px-3 py-2 -mx-3 transition-colors cursor-default ${
                          isFocused ? 'bg-slate-900/[0.06] dark:bg-white/[0.08]' : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 text-slate-800 dark:text-white/85 font-medium truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: row.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {getAssetCategoryLabel(row.category, lang)}
                            </span>
                            <span className="text-slate-500 dark:text-white/45 font-mono">({row.count})</span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-900 dark:text-white shrink-0">
                            <span className="sensitive-value">{formatTHB(row.amount)}</span>{' '}
                            <span className="text-slate-500 dark:text-white/50">({Math.round(row.sharePercent)}%)</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/10 overflow-hidden">
                          <div
                            style={{
                              width: `${Math.max(4, row.sharePercent)}%`,
                              backgroundColor: row.color,
                            }}
                            className="h-full rounded-full transition-all duration-200"
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Liquid vs Long-term Footer Strip (Regular Assets Only) */}
          <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-white/60">
            <span className="tabular-nums">
              {isEn ? 'Cash & Deposits: ' : 'เงินสดและเงินฝากปกติ: '}
              <strong className="text-sky-700 dark:text-[#FAF8EC] font-mono sensitive-value">
                {formatTHB(analytics.regularLiquidTotal)}
              </strong>
            </span>
            <span className="tabular-nums">
              {isEn ? 'Invested / Non-liquid: ' : 'ลงทุน / สินทรัพย์ระยะยาว: '}
              <strong className="text-slate-900 dark:text-white font-mono sensitive-value">
                {formatTHB(analytics.nonLiquidTotal)}
              </strong>
            </span>
          </div>
        </SpotlightPanel>

        {/* Right (5 cols): Signature Warm Ivory — Masked Secret Emergency Vault Card */}
        <section className="lg:col-span-5 ivory-card rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs text-[#57564F]">
                  <Lock className="w-3.5 h-3.5 text-[#181816]" aria-hidden="true" />
                  <span>{isEn ? 'Secret Emergency Vault' : 'ตู้เซฟเงินสำรองฉุกเฉิน'}</span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-[#181816]">
                  {isEn ? 'Concealed from Assets' : 'ซ่อนแยกจากสินทรัพย์หลัก'}
                </h2>
              </div>

              {/* Target Months Segmented Control */}
              <div
                className="inline-flex items-center p-0.5 rounded-full bg-[#181816]/10 shrink-0"
                role="group"
                aria-label={isEn ? 'Emergency target months' : 'เลือกเป้าหมายจำนวนเดือนสำรอง'}
              >
                {TARGET_MONTH_OPTIONS.map((m) => {
                  const active = analytics.targetMonths === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeEmergencyTargetMonths(m)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-full transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#181816] text-[#FAF8EC]'
                          : 'text-[#57564F] hover:text-[#181816]'
                      }`}
                    >
                      {m}
                      {isEn ? 'm' : 'ด.'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Masked Balance Display — Zero Emergency Baht Leaked on Main Screen */}
            <div className="rounded-2xl bg-[#181816]/[0.06] border border-[#181816]/12 px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#57564F]">
                  {isEn ? 'Vault Balance (Hidden)' : 'ยอดในตู้เซฟลับ (ซ่อนไว้)'}
                </div>
                <div className="mt-0.5 font-mono text-xl font-semibold tracking-widest text-[#181816]">
                  •••••••• ฿
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#181816] text-[#FAF8EC] flex items-center justify-center shrink-0">
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>

            {/* Public Burn Rate & Target Reference (Does NOT reveal hidden vault amount) */}
            <div className="divide-y divide-[#181816]/10 border-t border-[#181816]/12 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#57564F]">
                  {isEn ? 'Vault Accounts' : 'บัญชีที่ซ่อนในตู้เซฟ'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#181816]">
                  {emergencyAssets.length > 0
                    ? isEn
                      ? `${emergencyAssets.length} hidden`
                      : `${emergencyAssets.length} บัญชี`
                    : isEn
                    ? 'None yet'
                    : 'ยังไม่มีบัญชี'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#57564F]">
                  {isEn ? 'Monthly Essential Burn' : 'รายจ่ายจำเป็นต่อเดือน'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#181816] sensitive-value">
                  {formatTHB(analytics.monthlyEssentialBurn)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#57564F]">
                  {isEn
                    ? `Target (${analytics.targetMonths} months)`
                    : `เป้าหมาย (${analytics.targetMonths} เดือน)`}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#181816] sensitive-value">
                  {formatTHB(analytics.targetFundAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Action: Reveal Vault On-Demand via Separate 4-Digit PIN */}
          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={handleRequestOpenVault}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold bg-[#181816] text-[#FAF8EC] hover:bg-[#2a2a26] rounded-full transition-colors cursor-pointer"
            >
              {vaultPinConfig.isConfigured ? (
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {vaultPinConfig.isConfigured
                  ? isEn
                    ? 'Unlock Vault with 4-Digit PIN'
                    : 'ใส่รหัส 4 หลักเปิดตู้เซฟเงินฉุกเฉิน'
                  : isEn
                  ? 'Set Separate PIN & Open Vault'
                  : 'ตั้งรหัสตู้เซฟ 4 หลักและเปิดดูยอด'}
              </span>
            </button>
            <p className="text-[11px] text-[#57564F] text-center leading-relaxed">
              {vaultPinConfig.isConfigured
                ? isEn
                  ? 'Protected by a separate 4-digit Vault PIN · Re-locks every time you close.'
                  : 'ป้องกันด้วยรหัส PIN 4 หลักแยกจากรหัสเข้าแอป · ล็อกอัตโนมัติทุกครั้งเมื่อปิด'
                : isEn
                ? 'Excluded from Total Assets, Net Worth, and daily cash pickers.'
                : 'ไม่รวมในสินทรัพย์รวม ความมั่งคั่งสุทธิ หรือตัวเลือกตัดเงินรายวัน'}
            </p>
          </div>
        </section>
      </div>

      {/* Row 3: Transparent 4-Point Financial Health Diagnostics */}
      <section className="glass-panel rounded-[28px] p-5 sm:p-6 space-y-4 animate-stagger-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Financial Health Diagnostics' : 'ตรวจเช็กสุขภาพการเงิน 4 มิติ'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
              {isEn
                ? 'Calculated directly from your real income, debts, credit limits, and daily budget.'
                : 'ประเมินจากตัวเลขจริงของรายได้ ภาระหนี้ วงเงินบัตร และวินัยการใช้จ่ายเดือนนี้'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {analytics.healthChecks.map((check) => {
            const StatusIcon =
              check.status === 'healthy'
                ? CheckCircle2
                : check.status === 'watch'
                ? AlertTriangle
                : check.status === 'action'
                ? OctagonAlert
                : ShieldCheck;

            const statusColor =
              check.status === 'healthy'
                ? 'text-emerald-700 dark:text-emerald-300'
                : check.status === 'watch'
                ? 'text-amber-700 dark:text-amber-300'
                : check.status === 'action'
                ? 'text-rose-700 dark:text-rose-300'
                : 'text-slate-500 dark:text-white/55';

            return (
              <div
                key={check.id}
                className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-600 dark:text-white/60">{check.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${statusColor}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{check.statusLabel}</span>
                    </span>
                  </div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
                    {check.valueText}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-white/55 leading-relaxed">{check.hint}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Row 4: Filterable Asset Ledger with Quick Balance Adjust */}
      <section className="glass-panel rounded-[28px] overflow-hidden animate-stagger-3">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {filterButtons.map((btn) => {
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(btn.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.05] dark:bg-white/[0.06] hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.12]'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenTransfer(undefined, false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.15] border border-slate-900/15 dark:border-white/15 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
              <span>{isEn ? 'Transfer' : 'โอนระหว่างบัญชี'}</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('cash', false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Add Asset' : 'เพิ่มสินทรัพย์'}</span>
            </button>
          </div>
        </div>

        {needTwoAccountsNotice && (
          <div className="px-5 sm:px-6 py-3 bg-amber-500/12 border-b border-amber-600/25 dark:border-amber-300/20 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200 animate-panel-enter">
            <span>
              {isEn
                ? 'Add at least 2 regular accounts to record transfers between them.'
                : 'ต้องมีบัญชีหรือสินทรัพย์หลักอย่างน้อย 2 รายการเพื่อโอนเงินระหว่างกัน'}
            </span>
            <button
              type="button"
              onClick={() => {
                setNeedTwoAccountsNotice(false);
                openAddModal('deposit', false);
              }}
              className="font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {isEn ? '+ Add Second Account' : '+ เพิ่มบัญชีที่ 2'}
            </button>
          </div>
        )}

        {filteredAssets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-white/65">
              {regularAssets.length === 0
                ? isEn
                  ? 'No regular assets yet. Emergency accounts are kept separately in your Secret Vault.'
                  : 'ยังไม่มีรายการสินทรัพย์หลัก (บัญชีเงินสำรองฉุกเฉินถูกซ่อนแยกไว้ในตู้เซฟลับ)'
                : isEn
                ? 'No assets in this filter.'
                : 'ไม่มีรายการสินทรัพย์ในหมวดที่เลือก'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
            {filteredAssets.map((asset) => {
              const Icon = getAssetIcon(asset.category);
              return (
                <div
                  key={asset.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-slate-900/[0.07] dark:bg-white/[0.09] text-sky-700 dark:text-[#FAF8EC]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{asset.name}</div>
                      <div className="text-xs text-slate-500 dark:text-white/55 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{getAssetCategoryLabel(asset.category, lang)}</span>
                        {asset.institution && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-700 dark:text-white/75">{asset.institution}</span>
                          </>
                        )}
                        {asset.monthlyYield !== undefined && asset.monthlyYield > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-700 dark:text-[#FAF8EC]/85 font-mono tabular-nums">
                              +{formatTHB(asset.monthlyYield)}/{isEn ? 'mo' : 'ด.'}
                              {asset.linkedIncomeId
                                ? isEn
                                  ? ' (in Income)'
                                  : ' (ส่งเข้ารายได้แล้ว)'
                                : ''}
                            </span>
                          </>
                        )}
                        {asset.amount < 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-rose-700 dark:text-rose-300">
                              {isEn ? 'Overdrawn' : 'ยอดติดลบจากการตัดรายจ่าย'}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatDateDisplay(asset.updatedAt, lang)}</span>
                        {asset.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[160px]">{asset.note}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    {/* Quick +/- ฿1,000 Adjust */}
                    <div className="inline-flex items-center gap-1 bg-white/65 dark:bg-black/25 border border-slate-900/10 dark:border-white/10 rounded-full p-0.5">
                      <button
                        type="button"
                        onClick={() => onQuickAdjustAsset(asset.id, -1000)}
                        title={isEn ? 'Subtract ฿1,000' : 'ลดยอด ฿1,000'}
                        aria-label={isEn ? 'Subtract 1000 baht' : 'ลดยอด 1,000 บาท'}
                        className="w-7 h-7 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span
                        className={`px-2.5 font-mono tabular-nums text-sm font-semibold sensitive-value ${
                          asset.amount < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatNumber(asset.amount)}฿
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickAdjustAsset(asset.id, 1000)}
                        title={isEn ? 'Add ฿1,000' : 'เพิ่มยอด ฿1,000'}
                        aria-label={isEn ? 'Add 1000 baht' : 'เพิ่มยอด 1,000 บาท'}
                        className="w-7 h-7 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {regularAssets.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleOpenTransfer(asset.id, false)}
                          title={isEn ? 'Transfer from this account' : 'โอนเงินออกจากบัญชีนี้'}
                          aria-label={isEn ? 'Transfer from this account' : 'โอนเงินออกจากบัญชีนี้'}
                          className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleEmergencyFlag(asset.id)}
                        title={
                          isEn
                            ? 'Hide in Secret Emergency Vault'
                            : 'ซ่อนเข้าตู้เซฟเงินสำรองฉุกเฉิน'
                        }
                        aria-label={
                          isEn
                            ? 'Move to Secret Emergency Vault'
                            : 'ย้ายเข้าตู้เซฟเงินสำรองฉุกเฉิน'
                        }
                        className="w-8 h-8 rounded-full text-slate-500 dark:text-white/45 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        aria-label={isEn ? 'Edit asset' : 'แก้ไขสินทรัพย์'}
                        className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(asset.id)}
                        aria-label={isEn ? 'Delete asset' : 'ลบสินทรัพย์'}
                        className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Row 5: Recent Internal Account Transfers (Reversible) */}
      <section className="glass-panel rounded-[28px] overflow-hidden animate-stagger-3">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Account Transfer History' : 'ประวัติการโอนระหว่างบัญชี'}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-white/55">
              <span>
                {isEn
                  ? 'Internal moves never inflate monthly expenses or DSR'
                  : 'การย้ายเงินระหว่างบัญชีไม่ถูกนับเป็นรายจ่ายหรือรายได้รายเดือน'}
              </span>
              {publicTransfers.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700 dark:text-white/75 sensitive-value">
                    {publicTransfers.length} {isEn ? 'transfers' : 'รายการ'} ({formatTHB(totalTransferredVolume)})
                  </span>
                </>
              )}
            </div>
          </div>

          {regularAssets.length >= 2 && (
            <button
              type="button"
              onClick={() => handleOpenTransfer(undefined, false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-white/85 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/12 dark:border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
              <span>{isEn ? 'New Transfer' : 'โอนเงินใหม่'}</span>
            </button>
          )}
        </div>

        {publicTransfers.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-white/60">
              {regularAssets.length >= 2
                ? isEn
                  ? 'No account transfers recorded yet. Move money between savings, cash wallets, or investments anytime.'
                  : 'ยังไม่มีประวัติการโอนระหว่างบัญชี สามารถโอนย้ายเงินระหว่างบัญชีออมทรัพย์ กระเป๋าเงินสด หรือพอร์ตลงทุนได้ทันที'
                : isEn
                ? 'Add at least 2 regular accounts above to transfer balances between them.'
                : 'เพิ่มบัญชีหรือสินทรัพย์หลักอย่างน้อย 2 รายการด้านบนเพื่อเริ่มโอนเงินระหว่างบัญชี'}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
              {visibleTransfers.map((xfer) => {
                const fromLabel = assetNameById.get(xfer.fromAssetId) ?? xfer.fromAssetName;
                const toLabel = assetNameById.get(xfer.toAssetId) ?? xfer.toAssetName;
                const isConfirming = confirmReverseId === xfer.id;

                return (
                  <div
                    key={xfer.id}
                    className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-white">
                        <span className="truncate max-w-[200px]">{fromLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-sky-600 dark:text-[#FAF8EC]/70 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[200px] text-sky-700 dark:text-[#FAF8EC]">{toLabel}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-white/55">
                        <span className="font-mono tabular-nums">
                          {formatDateDisplay(xfer.date, lang)}
                        </span>
                        {xfer.fee !== undefined && xfer.fee > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-amber-300/85 sensitive-value">
                              {isEn ? 'Fee' : 'ค่าธรรมเนียม'} {formatTHB(xfer.fee)}
                            </span>
                          </>
                        )}
                        {xfer.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[260px] text-slate-700 dark:text-white/70">{xfer.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white sensitive-value">
                        {formatTHB(xfer.amount)}
                      </span>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5 animate-panel-enter">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTransfer(xfer.id);
                              setConfirmReverseId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-800 dark:text-rose-200 border border-rose-500/30 dark:border-rose-300/30 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>{isEn ? 'Reverse' : 'ยืนยันคืนยอด'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReverseId(null)}
                            className="px-2 py-1 text-[11px] text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                          >
                            {isEn ? 'Cancel' : 'ยกเลิก'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReverseId(xfer.id)}
                          title={
                            isEn
                              ? 'Delete transfer & reverse both account balances'
                              : 'ลบรายการและคืนยอดกลับทั้งสองบัญชี'
                          }
                          aria-label={
                            isEn
                              ? 'Delete transfer and reverse balances'
                              : 'ลบรายการโอนและคืนยอดกลับ'
                          }
                          className="w-8 h-8 rounded-full text-slate-500 dark:text-white/45 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {publicTransfers.length > 6 && (
              <div className="px-5 sm:px-6 py-3 border-t border-slate-900/10 dark:border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllTransfers((v) => !v)}
                  className="text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
                >
                  {showAllTransfers
                    ? isEn
                      ? 'Show fewer'
                      : 'แสดงน้อยลง'
                    : isEn
                    ? `View all ${publicTransfers.length} transfers`
                    : `ดูประวัติการโอนทั้งหมด (${publicTransfers.length} รายการ)`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* On-Demand Secret Emergency Vault Modal (Ephemeral — Starts Closed on Reload) */}
      {vaultOpen && (
        <ModalPortal onClose={() => setVaultOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/80 backdrop-blur-md overflow-y-auto"
            onClick={() => setVaultOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="secret-vault-title"
          >
            <div
              className="w-full sm:max-w-2xl glass-window rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 space-y-5 animate-panel-enter max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Vault Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
                    <LockOpen className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 id="secret-vault-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                      {isEn ? 'Secret Emergency Vault' : 'ตู้เซฟเงินสำรองฉุกเฉิน'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                      {isEn
                        ? 'Kept completely separate from your main Total Assets & Net Worth.'
                        : 'แยกเก็บออกจากสินทรัพย์รวมและความมั่งคั่งสุทธิอย่างสมบูรณ์'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRequestChangeVaultPin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] border border-slate-900/15 dark:border-white/15 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>{isEn ? 'Change Vault PIN' : 'เปลี่ยนรหัสตู้เซฟ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultOpen(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white dark:text-[#181816] bg-slate-900 dark:bg-[#FAF8EC] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Lock & Hide' : 'ปิดและล็อกตู้เซฟ'}</span>
                  </button>
                </div>
              </div>

              {/* Revealed Runway & Target Card (Only Visible Inside Vault) */}
              <div className="rounded-[22px] bg-white/80 dark:bg-[#121315] border border-slate-900/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
                        <circle
                          cx="42"
                          cy="42"
                          r={ringR}
                          fill="none"
                          stroke="var(--chart-grid)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="42"
                          cy="42"
                          r={ringR}
                          fill="none"
                          stroke={runwayStrokeColor}
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringC}
                          strokeDashoffset={
                            analytics.monthlyEssentialBurn > 0 ? runwayDashOffset : ringC
                          }
                          className="transition-all duration-300"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white leading-none">
                          {analytics.monthlyEssentialBurn > 0
                            ? analytics.runwayMonths.toFixed(1)
                            : '—'}
                        </span>
                        <span className="text-[9px] text-slate-500 dark:text-white/55 mt-0.5">
                          {isEn ? 'mos' : 'เดือน'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-white/55">
                        {isEn ? 'Total Emergency Vault' : 'ยอดเงินสำรองในตู้เซฟรวม'}
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums text-2xl font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                        {formatTHB(analytics.liquidEmergencyTotal)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-white/55 mt-0.5 font-mono tabular-nums">
                        {analytics.monthlyEssentialBurn > 0
                          ? analytics.shortfallAmount === 0
                            ? isEn
                              ? `Exceeds ${analytics.targetMonths}-month target (${formatTHB(analytics.targetFundAmount)})`
                              : `ครบเป้า ${analytics.targetMonths} เดือนแล้ว (${formatTHB(analytics.targetFundAmount)})`
                            : isEn
                            ? `Need ${formatTHB(analytics.shortfallAmount)} more to reach ${analytics.targetMonths} mos`
                            : `ยังขาดอีก ${formatTHB(analytics.shortfallAmount)} จะครบเป้า ${analytics.targetMonths} เดือน`
                          : isEn
                          ? 'Set monthly living budget to track runway'
                          : 'ตั้งงบกินอยู่เพื่อคำนวณระยะเวลาสำรอง'}
                      </div>
                    </div>
                  </div>

                  {/* Target Months Switcher */}
                  <div
                    className="inline-flex items-center p-0.5 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08]"
                    role="group"
                    aria-label={isEn ? 'Emergency target months' : 'เลือกเป้าหมายจำนวนเดือนสำรอง'}
                  >
                    {TARGET_MONTH_OPTIONS.map((m) => {
                      const active = analytics.targetMonths === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onChangeEmergencyTargetMonths(m)}
                          className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-full transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                              : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {m}
                          {isEn ? 'm' : 'ด.'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-white/60">
                    <span className="sensitive-value">
                      {formatTHB(analytics.liquidEmergencyTotal)} /{' '}
                      {formatTHB(analytics.targetFundAmount)}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {Math.round(analytics.runwayProgressPct)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/10 overflow-hidden">
                    <div
                      style={{
                        width: `${Math.max(
                          analytics.liquidEmergencyTotal > 0 ? 4 : 0,
                          analytics.runwayProgressPct
                        )}%`,
                      }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        analytics.runwayProgressPct >= 100 ? 'bg-emerald-400' : 'bg-sky-600 dark:bg-[#FAF8EC]'
                      }`}
                    />
                  </div>
                  {analytics.monthsToTarget !== null && analytics.shortfallAmount > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-white/55 pt-1">
                      {isEn
                        ? `Saving 50% of Headroom (${formatTHB(analytics.suggestedMonthlySave)}/mo) reaches target in ~${analytics.monthsToTarget} mos.`
                        : `หากแบ่ง 50% ของ Headroom (${formatTHB(analytics.suggestedMonthlySave)}/ด.) จะสะสมครบเป้าใน ~${analytics.monthsToTarget} เดือน`}
                    </p>
                  )}
                </div>
              </div>

              {/* Vault Accounts Header + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn
                    ? `Emergency Accounts (${emergencyAssets.length})`
                    : `บัญชีในตู้เซฟลับ (${emergencyAssets.length})`}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {state.assets.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => handleOpenTransfer(emergencyAssets[0]?.id, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.15] border border-slate-900/15 dark:border-white/15 rounded-full transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                      <span>{isEn ? 'Transfer In/Out' : 'โอนเข้า / ออกตู้เซฟ'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openAddModal('deposit', true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Add Emergency Account' : 'เพิ่มบัญชีเงินสำรอง'}</span>
                  </button>
                </div>
              </div>

              {/* Vault Account List */}
              {emergencyAssets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-900/15 dark:border-white/15 px-5 py-8 text-center space-y-2">
                  <p className="text-sm text-slate-700 dark:text-white/75">
                    {isEn
                      ? 'Your Secret Vault is empty.'
                      : 'ยังไม่มีบัญชีในตู้เซฟเงินสำรองฉุกเฉิน'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-white/50">
                    {isEn
                      ? 'Add a dedicated emergency savings account here or click the lock icon on any existing asset to hide it.'
                      : 'กด “เพิ่มบัญชีเงินสำรอง” ด้านบน หรือกดไอคอนแม่กุญแจที่สินทรัพย์เดิมเพื่อย้ายมาซ่อนไว้ที่นี่'}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] overflow-hidden bg-white/45 dark:bg-white/[0.02]">
                  {emergencyAssets.map((asset) => {
                    const Icon = getAssetIcon(asset.category);
                    return (
                      <div
                        key={asset.id}
                        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/70 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {asset.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-white/55 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>{getAssetCategoryLabel(asset.category, lang)}</span>
                              {asset.institution && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-slate-700 dark:text-white/75">{asset.institution}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{formatDateDisplay(asset.updatedAt, lang)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                          <div className="inline-flex items-center gap-1 bg-white/80 dark:bg-black/30 border border-slate-900/10 dark:border-white/10 rounded-full p-0.5">
                            <button
                              type="button"
                              onClick={() => onQuickAdjustAsset(asset.id, -1000)}
                              title={isEn ? 'Subtract ฿1,000' : 'ลดยอด ฿1,000'}
                              aria-label={isEn ? 'Subtract 1000 baht' : 'ลดยอด 1,000 บาท'}
                              className="w-7 h-7 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <span className="px-2 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white sensitive-value">
                              {formatNumber(asset.amount)}฿
                            </span>
                            <button
                              type="button"
                              onClick={() => onQuickAdjustAsset(asset.id, 1000)}
                              title={isEn ? 'Add ฿1,000' : 'เพิ่มยอด ฿1,000'}
                              aria-label={isEn ? 'Add 1000 baht' : 'เพิ่มยอด 1,000 บาท'}
                              className="w-7 h-7 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            {state.assets.length >= 2 && (
                              <button
                                type="button"
                                onClick={() => handleOpenTransfer(asset.id, true)}
                                title={isEn ? 'Transfer' : 'โอนเงิน'}
                                aria-label={isEn ? 'Transfer from emergency account' : 'โอนจากบัญชีเงินสำรอง'}
                                className="w-8 h-8 rounded-full text-slate-600 dark:text-white/60 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleEmergencyFlag(asset.id)}
                              title={
                                isEn
                                  ? 'Move back to Regular Assets'
                                  : 'ย้ายกลับไปแสดงในสินทรัพย์หลัก'
                              }
                              aria-label={
                                isEn
                                  ? 'Move back to Regular Assets'
                                  : 'ย้ายกลับไปแสดงในสินทรัพย์หลัก'
                              }
                              className="w-8 h-8 rounded-full text-emerald-700 dark:text-emerald-300/85 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(asset)}
                              aria-label={isEn ? 'Edit emergency account' : 'แก้ไขบัญชีเงินสำรอง'}
                              className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAsset(asset.id)}
                              aria-label={isEn ? 'Delete emergency account' : 'ลบบัญชีเงินสำรอง'}
                              className="w-8 h-8 rounded-full text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Vault-Specific Transfer History (Hidden from Main Screen) */}
              {vaultTransfers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                  <div className="text-xs font-semibold text-slate-700 dark:text-white/75">
                    {isEn
                      ? `Vault Transfers (${vaultTransfers.length})`
                      : `ประวัติโอนเข้า/ออกตู้เซฟ (${vaultTransfers.length})`}
                  </div>
                  <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] overflow-hidden bg-white/45 dark:bg-white/[0.02]">
                    {vaultTransfers.slice(0, 5).map((xfer) => {
                      const fromLabel = assetNameById.get(xfer.fromAssetId) ?? xfer.fromAssetName;
                      const toLabel = assetNameById.get(xfer.toAssetId) ?? xfer.toAssetName;
                      return (
                        <div
                          key={xfer.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-slate-800 dark:text-white/90">
                              <span className="truncate max-w-[140px]">{fromLabel}</span>
                              <ArrowRight className="w-3 h-3 text-sky-600 dark:text-[#FAF8EC]/70 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[140px] text-sky-700 dark:text-[#FAF8EC]">{toLabel}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-white/45 font-mono">
                              {formatDateDisplay(xfer.date, lang)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white sensitive-value">
                              {formatTHB(xfer.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteTransfer(xfer.id)}
                              title={isEn ? 'Reverse transfer' : 'ลบและคืนยอดโอน'}
                              aria-label={isEn ? 'Reverse vault transfer' : 'ลบและคืนยอดโอนตู้เซฟ'}
                              className="w-7 h-7 rounded-full text-slate-500 dark:text-white/45 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Separate 4-Digit Vault PIN Gate (Setup / Unlock / Change / Reset) */}
      <VaultPinModal
        isOpen={vaultPinModalOpen}
        mode={vaultPinModalMode}
        lang={lang}
        vaultPinConfig={vaultPinConfig}
        coverConfig={coverConfig}
        onClose={() => setVaultPinModalOpen(false)}
        onConfigChange={setVaultPinConfig}
        onUnlocked={(next) => {
          setVaultPinConfig(next);
          setVaultPinModalOpen(false);
          setVaultOpen(true);
        }}
      />

      {/* Account-to-Account Transfer Modal (Vault accounts included ONLY when launched from inside Vault) */}
      <AccountTransferModal
        isOpen={transferModalOpen}
        lang={lang}
        assets={transferIncludeVault ? state.assets : regularAssets}
        initialFromAssetId={transferInitialFromId}
        onClose={() => setTransferModalOpen(false)}
        onSubmit={onRecordTransfer}
      />

      {/* Add / Edit Asset Modal */}
      {modalOpen && (
        <ModalPortal onClose={() => setModalOpen(false)}>
          <div
            className="no-print fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-md overflow-y-auto"
            onClick={() => setModalOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-modal-title"
          >
            <div
              className="w-full sm:max-w-lg glass-window rounded-t-[28px] sm:rounded-[28px] p-6 space-y-5 animate-panel-enter max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="asset-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                  {editingAsset
                    ? isEn
                      ? 'Edit Asset'
                      : 'แก้ไขรายการสินทรัพย์'
                    : isEn
                    ? 'Add Asset / Savings Account'
                    : 'เพิ่มสินทรัพย์ / บัญชีเงินเก็บ'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category Selector */}
              <div>
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-2">
                  {isEn ? 'Asset Category' : 'ประเภทสินทรัพย์'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ASSET_CATEGORY_ORDER.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleCategoryChange(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                            : 'bg-slate-900/[0.06] dark:bg-white/[0.07] text-slate-700 dark:text-white/75 border border-slate-900/10 dark:border-white/10 hover:bg-slate-900/12 dark:hover:bg-white/[0.13]'
                        }`}
                      >
                        {getAssetCategoryLabel(cat, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Asset Name' : 'ชื่อบัญชี / สินทรัพย์'}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder={isEn ? 'e.g. KBank Emergency' : 'เช่น ออมทรัพย์สำรองฉุกเฉิน'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Current Value (THB)' : 'มูลค่าปัจจุบัน (บาท)'}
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
                        if (formError) setFormError('');
                      }}
                      placeholder="100000.00"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Bank / Broker (optional)' : 'ธนาคาร / แพลตฟอร์ม (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder={isEn ? 'e.g. K PLUS, Dime, SCB' : 'เช่น K PLUS, SCB, Dime'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Monthly Passive Yield (optional)' : 'ดอกผล/ปันผลต่อเดือน (ไม่บังคับ)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={monthlyYieldRaw}
                      onChange={(e) => setMonthlyYieldRaw(sanitizeDecimalInput(e.target.value))}
                      placeholder={isEn ? 'e.g. 450.00' : 'เช่น 450.00'}
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              </div>

              {parseCurrencyInput(monthlyYieldRaw) > 0 && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-400/10 border border-emerald-600/25 dark:border-emerald-300/25 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncYieldToIncome}
                    onChange={(e) => setSyncYieldToIncome(e.target.checked)}
                    className="mt-0.5 accent-sky-600 dark:accent-[#FAF8EC] w-4 h-4 cursor-pointer"
                  />
                  <div className="text-xs">
                    <div className="font-medium text-emerald-100">
                      {isEn
                        ? 'Send monthly yield to recurring Income'
                        : 'ส่งยอดดอกผลนี้เข้าแหล่งรายได้ประจำอัตโนมัติ'}
                    </div>
                    <div className="text-emerald-200/75 mt-0.5">
                      {isEn
                        ? 'Adds only this passive cashflow (never the asset principal) to your monthly income.'
                        : 'เพิ่มเฉพาะยอดดอกเบี้ย/ค่าเช่า/ปันผลนี้เข้ารายได้รายเดือน โดยไม่รวมเงินต้น'}
                    </div>
                  </div>
                </label>
              )}

              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={isEn ? 'e.g. 1.5% e-savings' : 'เช่น ดอกเบี้ย 1.5% ต่อปี'}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              {/* Secret Emergency Vault Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/60 dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergencyFund}
                  onChange={(e) => setIsEmergencyFund(e.target.checked)}
                  className="mt-0.5 accent-sky-600 dark:accent-[#FAF8EC] w-4 h-4 cursor-pointer"
                />
                <div className="text-xs">
                  <div className="font-medium text-slate-900 dark:text-white">
                    {isEn
                      ? 'Hide in Secret Emergency Vault'
                      : 'เก็บซ่อนในตู้เซฟเงินสำรองฉุกเฉิน (ไม่โชว์ในสินทรัพย์)'}
                  </div>
                  <div className="text-slate-500 dark:text-white/55 mt-0.5">
                    {isEn
                      ? 'Conceals this account from Total Assets, Net Worth, and daily spending pickers.'
                      : 'ซ่อนบัญชีนี้ออกจากยอดสินทรัพย์รวม ความมั่งคั่งสุทธิ และตัวเลือกตัดเงินรายวัน เปิดดูได้เฉพาะตอนกดเปิดตู้เซฟ'}
                  </div>
                </div>
              </label>

              {formError && <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{formError}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  {editingAsset
                    ? isEn
                      ? 'Save Changes'
                      : 'บันทึกการแก้ไข'
                    : isEn
                    ? 'Add Asset'
                    : 'บันทึกสินทรัพย์'}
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
