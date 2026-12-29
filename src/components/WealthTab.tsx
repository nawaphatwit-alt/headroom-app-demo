import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Coins,
  Landmark,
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
  defaultIsEmergencyAsset,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  getAssetCategoryLabel,
  getTodayDateKey,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { AccountTransferModal } from './AccountTransferModal';
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';
import { ModalPortal } from './ModalPortal';

interface WealthTabProps {
  lang: AppLanguage;
  state: FinanceState;
  summary: MonthSummary;
  onSaveAsset: (asset: AssetItem, syncYieldToIncome?: boolean) => void;
  onDeleteAsset: (assetId: string) => void;
  onQuickAdjustAsset: (assetId: string, delta: number) => void;
  onRecordTransfer: (transfer: AccountTransferRecord) => void;
  onDeleteTransfer: (transferId: string) => void;
  onToggleEmergencyFlag: (assetId: string) => void;
  onChangeEmergencyTargetMonths: (months: number) => void;
  onOpenDebts: () => void;
}

type AssetFilter = 'all' | 'emergency' | 'invested' | 'fixed';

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
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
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
  const [isEmergencyFund, setIsEmergencyFund] = useState(true);
  const [institution, setInstitution] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const analytics = useMemo(
    () => buildWealthAnalytics(state, summary, lang),
    [state, summary, lang]
  );

  const filteredAssets = useMemo(() => {
    const sorted = [...state.assets].sort((a, b) => b.amount - a.amount);
    if (filter === 'all') return sorted;
    if (filter === 'emergency') return sorted.filter((a) => a.isEmergencyFund);
    if (filter === 'invested') {
      return sorted.filter((a) => a.category === 'investment' || a.category === 'gold_crypto');
    }
    return sorted.filter((a) => a.category === 'property');
  }, [state.assets, filter]);

  const sortedTransfers = useMemo(
    () =>
      [...(state.accountTransfers ?? [])].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    [state.accountTransfers]
  );

  const visibleTransfers = showAllTransfers
    ? sortedTransfers
    : sortedTransfers.slice(0, 6);

  const totalTransferredVolume = useMemo(
    () => sortedTransfers.reduce((sum, item) => sum + item.amount, 0),
    [sortedTransfers]
  );

  const assetNameById = useMemo(
    () => new Map<string, string>(state.assets.map((a) => [a.id, a.name])),
    [state.assets]
  );

  const handleOpenTransfer = (fromId?: string) => {
    if (state.assets.length < 2) {
      setNeedTwoAccountsNotice(true);
      window.setTimeout(() => setNeedTwoAccountsNotice(false), 4500);
      return;
    }
    setNeedTwoAccountsNotice(false);
    setTransferInitialFromId(fromId);
    setTransferModalOpen(true);
  };

  const openAddModal = (presetCat: AssetCategory = 'cash') => {
    setEditingAsset(null);
    setName('');
    setCategory(presetCat);
    setAmountRaw('');
    setMonthlyYieldRaw('');
    setSyncYieldToIncome(false);
    setIsEmergencyFund(defaultIsEmergencyAsset(presetCat));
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
    if (!editingAsset) {
      setIsEmergencyFund(defaultIsEmergencyAsset(nextCat));
    }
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

  // Emergency Runway Ring SVG geometry
  const ringR = 34;
  const ringC = 2 * Math.PI * ringR;
  const runwayDashOffset = ringC - (analytics.runwayProgressPct / 100) * ringC;
  const runwayStrokeColor =
    analytics.monthlyEssentialBurn <= 0
      ? '#FAF8EC'
      : analytics.runwayMonths >= analytics.targetMonths
      ? '#6EE7B7'
      : analytics.runwayMonths >= Math.min(3, analytics.targetMonths * 0.5)
      ? '#FCD34D'
      : '#FDA4AF';

  // Asset Allocation Donut SVG geometry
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
    { id: 'emergency', label: isEn ? 'Emergency Cash' : 'เงินสำรองฉุกเฉิน' },
    { id: 'invested', label: isEn ? 'Investments' : 'ลงทุน & ทอง' },
    { id: 'fixed', label: isEn ? 'Property / Other' : 'อสังหาฯ / อื่นๆ' },
  ];

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Row 1: Hero Balance Sheet + Circular Emergency Runway Ring + 3 Big Tabular KPIs */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-6 sm:gap-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-white">
              {isEn ? (
                <>
                  Net Worth &
                  <br />
                  Safety Net
                </>
              ) : (
                <>
                  สินทรัพย์สุทธิ
                  <br />
                  &amp; สำรองฉุกเฉิน
                </>
              )}
            </h1>
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#FAF8EC]/85">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>
                {analytics.monthlyEssentialBurn > 0
                  ? isEn
                    ? `${analytics.runwayMonths.toFixed(1)} of ${analytics.targetMonths} mos emergency target`
                    : `เงินสำรองรองรับได้ ${analytics.runwayMonths.toFixed(1)} จากเป้า ${analytics.targetMonths} เดือน`
                  : isEn
                  ? 'Add assets & living budget to track runway'
                  : 'เพิ่มสินทรัพย์และงบกินอยู่เพื่อดูระยะสำรองฉุกเฉิน'}
              </span>
            </div>
          </div>

          {/* Circular Emergency Runway Gauge */}
          <div
            className="relative w-22 h-22 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center"
            title={
              isEn
                ? `Emergency Runway: ${analytics.runwayMonths.toFixed(1)} months (Target ${analytics.targetMonths}m)`
                : `เงินสำรองฉุกเฉิน: ${analytics.runwayMonths.toFixed(1)} เดือน (เป้า ${analytics.targetMonths} เดือน)`
            }
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={ringR}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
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
              <span className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-white leading-none">
                {analytics.monthlyEssentialBurn > 0
                  ? `${analytics.runwayMonths.toFixed(1)}`
                  : '—'}
              </span>
              <span className="text-[10px] text-white/55 mt-0.5">
                {isEn ? 'mos' : 'เดือน'}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Large Horizontal Balance Sheet KPIs */}
        <div className="grid grid-cols-3 gap-4 sm:gap-7 xl:gap-9">
          <div className="kpi-tile min-w-0">
            <div className="text-xs text-white/60 truncate">
              {isEn ? 'Net Worth' : 'ความมั่งคั่งสุทธิ'}
            </div>
            <div
              className={`mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none sensitive-value ${
                analytics.netWorth < 0 ? 'text-rose-300' : 'text-white'
              }`}
            >
              {analytics.netWorth < 0 ? '-' : ''}
              <AnimatedNumber value={Math.abs(analytics.netWorth)} />
              <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-white/55 tabular-nums truncate">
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
            <div className="text-xs text-white/60 truncate">
              {isEn ? 'Total Assets' : 'สินทรัพย์รวม'}
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-white sensitive-value">
              <AnimatedNumber value={analytics.totalAssets} />
              <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-emerald-300/90 tabular-nums truncate sensitive-value">
              {isEn ? 'Liquid ' : 'สภาพคล่อง '}
              {formatTHB(analytics.liquidEmergencyTotal)}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDebts}
            className="kpi-tile text-left group cursor-pointer focus:outline-none min-w-0"
            title={isEn ? 'View debts and cards' : 'ดูรายการหนี้และบัตรเครดิต'}
          >
            <div className="text-xs text-white/60 group-hover:text-white transition-colors truncate">
              {isEn ? 'Total Liabilities' : 'หนี้สินคงเหลือรวม'}
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl xl:text-[2.1rem] font-semibold tracking-tight leading-none text-white sensitive-value">
              <AnimatedNumber value={analytics.totalLiabilities} />
              <sup className="text-xs sm:text-sm font-normal text-white/70 ml-0.5">฿</sup>
            </div>
            <div className="mt-1 text-[11px] text-white/50 tabular-nums truncate">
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
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'Asset Allocation & Liquidity' : 'สัดส่วนสินทรัพย์และสภาพคล่อง'}
              </h2>
              <p className="text-xs text-white/55 mt-0.5">
                {isEn
                  ? 'Hover any category to inspect share and emergency liquidity.'
                  : 'ชี้ที่หมวดสินทรัพย์เพื่อดูมูลค่าและสัดส่วนเงินสำรองฉุกเฉิน'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAddModal('cash')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Add Asset' : 'เพิ่มสินทรัพย์'}</span>
            </button>
          </div>

          {analytics.totalAssets === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-white/[0.08] flex items-center justify-center text-[#FAF8EC]">
                <Landmark className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-white">
                {isEn ? 'No assets recorded yet' : 'ยังไม่มีรายการสินทรัพย์ในพอร์ต'}
              </p>
              <p className="text-xs text-white/55 max-w-sm mx-auto leading-relaxed">
                {isEn
                  ? 'Add your savings accounts, deposits, funds, or gold to visualize net worth and emergency runway.'
                  : 'เริ่มเพิ่มเงินฝากออมทรัพย์ บัญชีสำรองฉุกเฉิน กองทุน หรือทองคำ เพื่อดูภาพรวมความมั่งคั่งสุทธิ'}
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddModal('cash')}
                  className="px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? '+ Cash / Bank Savings' : '+ บัญชีออมทรัพย์ / เงินสด'}
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal('investment')}
                  className="px-4 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 rounded-full transition-colors cursor-pointer"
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
                      stroke="rgba(255,255,255,0.08)"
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
                    <span className="text-[11px] text-white/55 truncate max-w-[110px]">
                      {focusedSlice
                        ? getAssetCategoryLabel(focusedSlice.category, lang)
                        : isEn
                        ? 'Total Assets'
                        : 'รวมทั้งหมด'}
                    </span>
                    <span className="mt-0.5 font-mono tabular-nums text-base font-semibold text-white sensitive-value">
                      {formatTHB(focusedSlice ? focusedSlice.amount : analytics.totalAssets)}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-white/50">
                      {focusedSlice
                        ? `${Math.round(focusedSlice.sharePercent)}%`
                        : `${state.assets.length} ${isEn ? 'items' : 'รายการ'}`}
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
                          isFocused ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 text-white/85 font-medium truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: row.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {getAssetCategoryLabel(row.category, lang)}
                            </span>
                            <span className="text-white/45 font-mono">({row.count})</span>
                          </span>
                          <span className="font-mono tabular-nums text-white shrink-0">
                            <span className="sensitive-value">{formatTHB(row.amount)}</span>{' '}
                            <span className="text-white/50">({Math.round(row.sharePercent)}%)</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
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

          {/* Liquid vs Long-term Footer Strip */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
            <span className="tabular-nums">
              {isEn ? 'Emergency Liquid: ' : 'เงินสำรองสภาพคล่อง: '}
              <strong className="text-emerald-300 font-mono sensitive-value">
                {formatTHB(analytics.liquidEmergencyTotal)}
              </strong>
            </span>
            <span className="tabular-nums">
              {isEn ? 'Invested / Non-liquid: ' : 'ลงทุน / สินทรัพย์ระยะยาว: '}
              <strong className="text-white font-mono sensitive-value">
                {formatTHB(analytics.nonLiquidTotal)}
              </strong>
            </span>
          </div>
        </SpotlightPanel>

        {/* Right (5 cols): Signature Warm Ivory Emergency Cushion Planner */}
        <section className="lg:col-span-5 ivory-card rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs text-[#57564F]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#181816]" aria-hidden="true" />
                  <span>{isEn ? 'Emergency Cushion Planner' : 'แผนสร้างเงินสำรองฉุกเฉิน'}</span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-[#181816]">
                  {analytics.monthlyEssentialBurn > 0 ? (
                    analytics.shortfallAmount === 0 ? (
                      isEn ? (
                        'Emergency target funded!'
                      ) : (
                        'เงินสำรองครบเป้าหมายแล้ว!'
                      )
                    ) : isEn ? (
                      <>
                        Need{' '}
                        <span className="font-mono tabular-nums sensitive-value">
                          {formatTHB(analytics.shortfallAmount)}
                        </span>{' '}
                        more
                      </>
                    ) : (
                      <>
                        ยังต้องเติมอีก{' '}
                        <span className="font-mono tabular-nums sensitive-value">
                          {formatTHB(analytics.shortfallAmount)}
                        </span>
                      </>
                    )
                  ) : isEn ? (
                    'Set living budget to plan'
                  ) : (
                    'ตั้งงบกินอยู่เพื่อเริ่มวางแผน'
                  )}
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

            {/* Progress Track */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#57564F]">
                <span className="sensitive-value">
                  {formatTHB(analytics.liquidEmergencyTotal)} /{' '}
                  {formatTHB(analytics.targetFundAmount)}
                </span>
                <span className="font-semibold text-[#181816]">
                  {Math.round(analytics.runwayProgressPct)}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#181816]/12 overflow-hidden">
                <div
                  style={{ width: `${Math.max(analytics.liquidEmergencyTotal > 0 ? 4 : 0, analytics.runwayProgressPct)}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${
                    analytics.runwayProgressPct >= 100 ? 'bg-emerald-700' : 'bg-[#181816]'
                  }`}
                />
              </div>
            </div>

            {/* Burn Rate Breakdown */}
            <div className="divide-y divide-[#181816]/10 border-t border-[#181816]/12 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#57564F]">
                  {isEn ? 'Monthly Essential Burn' : 'รายจ่ายจำเป็นต่อเดือน'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#181816] sensitive-value">
                  {formatTHB(analytics.monthlyEssentialBurn)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2 text-[11px] text-[#57564F]">
                <span>
                  {isEn ? 'Living Budget + Monthly Debt' : 'งบกินอยู่ + ภาระหนี้เดือนนี้'}
                </span>
                <span className="font-mono tabular-nums sensitive-value">
                  {formatTHB(state.livingExpense)} + {formatTHB(summary.totalDebt)}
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

          {/* Actionable Headroom Projection Footer */}
          <div className="pt-3 border-t border-[#181816]/12 text-xs text-[#57564F] leading-relaxed">
            {analytics.shortfallAmount === 0 && analytics.monthlyEssentialBurn > 0 ? (
              <span className="font-medium text-emerald-800">
                {isEn
                  ? 'Your liquid cash covers your safety target. Extra Headroom can safely go to goals or investments.'
                  : 'เงินสำรองสภาพคล่องครบตามเป้าแล้ว สามารถนำ Headroom ส่วนเกินไปเก็บเป้าหมายหรือลงทุนต่อได้อย่างสบายใจ'}
              </span>
            ) : analytics.monthsToTarget !== null ? (
              <span>
                {isEn ? (
                  <>
                    Saving 50% of Headroom (
                    <strong className="font-mono text-[#181816] sensitive-value">
                      {formatTHB(analytics.suggestedMonthlySave)}/mo
                    </strong>
                    ) reaches your {analytics.targetMonths}-month cushion in{' '}
                    <strong className="font-mono text-[#181816]">
                      ~{analytics.monthsToTarget} mos
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    หากแบ่ง 50% ของ Headroom (
                    <strong className="font-mono text-[#181816] sensitive-value">
                      {formatTHB(analytics.suggestedMonthlySave)}/ด.
                    </strong>
                    ) จะสะสมครบเป้า {analytics.targetMonths} เดือนภายใน{' '}
                    <strong className="font-mono text-[#181816]">
                      ~{analytics.monthsToTarget} เดือน
                    </strong>
                  </>
                )}
              </span>
            ) : (
              <span>
                {isEn
                  ? 'Mark savings accounts as "Emergency Fund" to count them toward your safety runway.'
                  : 'ติ๊กเลือก “นับเป็นเงินสำรองฉุกเฉิน” ให้บัญชีออมทรัพย์หรือเงินสดที่ถอนใช้ได้ทันที'}
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Row 3: Transparent 4-Point Financial Health Diagnostics */}
      <section className="glass-panel rounded-[28px] p-5 sm:p-6 space-y-4 animate-stagger-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              {isEn ? 'Financial Health Diagnostics' : 'ตรวจเช็กสุขภาพการเงิน 4 มิติ'}
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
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
                ? 'text-emerald-300'
                : check.status === 'watch'
                ? 'text-amber-300'
                : check.status === 'action'
                ? 'text-rose-300'
                : 'text-white/55';

            return (
              <div
                key={check.id}
                className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-white/60">{check.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${statusColor}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{check.statusLabel}</span>
                    </span>
                  </div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-white">
                    {check.valueText}
                  </div>
                </div>
                <p className="text-[11px] text-white/55 leading-relaxed">{check.hint}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Row 4: Filterable Asset Ledger with Quick Balance Adjust */}
      <section className="glass-panel rounded-[28px] overflow-hidden animate-stagger-3">
        <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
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
                      ? 'bg-[#FAF8EC] text-[#181816]'
                      : 'text-white/70 hover:text-white bg-white/[0.06] hover:bg-white/[0.12]'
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
              onClick={() => handleOpenTransfer()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#FAF8EC]" aria-hidden="true" />
              <span>{isEn ? 'Transfer' : 'โอนระหว่างบัญชี'}</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('cash')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Add Asset' : 'เพิ่มสินทรัพย์'}</span>
            </button>
          </div>
        </div>

        {needTwoAccountsNotice && (
          <div className="px-5 sm:px-6 py-3 bg-amber-500/12 border-b border-amber-300/20 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200 animate-panel-enter">
            <span>
              {isEn
                ? 'Add at least 2 accounts or assets to record transfers between them.'
                : 'ต้องมีบัญชีหรือสินทรัพย์อย่างน้อย 2 รายการเพื่อโอนเงินระหว่างกัน'}
            </span>
            <button
              type="button"
              onClick={() => {
                setNeedTwoAccountsNotice(false);
                openAddModal('deposit');
              }}
              className="font-medium text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {isEn ? '+ Add Second Account' : '+ เพิ่มบัญชีที่ 2'}
            </button>
          </div>
        )}

        {filteredAssets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm text-white/65">
              {state.assets.length === 0
                ? isEn
                  ? 'Start logging your bank accounts, savings, or investments to track Net Worth.'
                  : 'เริ่มเพิ่มบัญชีเงินฝาก เงินสด หรือสินทรัพย์ลงทุนเพื่อติดตามความมั่งคั่งสุทธิ'
                : isEn
                ? 'No assets in this filter.'
                : 'ไม่มีรายการสินทรัพย์ในหมวดที่เลือก'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {filteredAssets.map((asset) => {
              const Icon = getAssetIcon(asset.category);
              return (
                <div
                  key={asset.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        asset.isEmergencyFund
                          ? 'bg-[#FAF8EC] text-[#181816]'
                          : 'bg-white/[0.09] text-[#FAF8EC]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{asset.name}</div>
                      <div className="text-xs text-white/55 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{getAssetCategoryLabel(asset.category, lang)}</span>
                        {asset.institution && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-white/75">{asset.institution}</span>
                          </>
                        )}
                        {asset.isEmergencyFund && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-300">
                              {isEn ? 'Emergency Fund' : 'นับเป็นเงินสำรอง'}
                            </span>
                          </>
                        )}
                        {asset.monthlyYield !== undefined && asset.monthlyYield > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FAF8EC]/85 font-mono tabular-nums">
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
                            <span className="text-rose-300">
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
                    <div className="inline-flex items-center gap-1 bg-black/25 border border-white/10 rounded-full p-0.5">
                      <button
                        type="button"
                        onClick={() => onQuickAdjustAsset(asset.id, -1000)}
                        title={isEn ? 'Subtract ฿1,000' : 'ลดยอด ฿1,000'}
                        aria-label={isEn ? 'Subtract 1000 baht' : 'ลดยอด 1,000 บาท'}
                        className="w-7 h-7 rounded-full text-white/65 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span
                        className={`px-2.5 font-mono tabular-nums text-sm font-semibold sensitive-value ${
                          asset.amount < 0 ? 'text-rose-300' : 'text-white'
                        }`}
                      >
                        {formatNumber(asset.amount)}฿
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickAdjustAsset(asset.id, 1000)}
                        title={isEn ? 'Add ฿1,000' : 'เพิ่มยอด ฿1,000'}
                        aria-label={isEn ? 'Add 1000 baht' : 'เพิ่มยอด 1,000 บาท'}
                        className="w-7 h-7 rounded-full text-white/65 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {state.assets.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleOpenTransfer(asset.id)}
                          title={isEn ? 'Transfer from this account' : 'โอนเงินออกจากบัญชีนี้'}
                          aria-label={isEn ? 'Transfer from this account' : 'โอนเงินออกจากบัญชีนี้'}
                          className="w-8 h-8 rounded-full text-white/60 hover:text-[#FAF8EC] hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleEmergencyFlag(asset.id)}
                        title={
                          asset.isEmergencyFund
                            ? isEn
                              ? 'Remove from emergency fund'
                              : 'นำออกจากเงินสำรองฉุกเฉิน'
                            : isEn
                            ? 'Count as emergency fund'
                            : 'นับเป็นเงินสำรองฉุกเฉิน'
                        }
                        aria-label={
                          isEn ? 'Toggle emergency fund status' : 'สลับสถานะเงินสำรองฉุกเฉิน'
                        }
                        className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                          asset.isEmergencyFund
                            ? 'text-emerald-300 bg-emerald-400/15 hover:bg-emerald-400/25'
                            : 'text-white/45 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        aria-label={isEn ? 'Edit asset' : 'แก้ไขสินทรัพย์'}
                        className="w-8 h-8 rounded-full text-white/55 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(asset.id)}
                        aria-label={isEn ? 'Delete asset' : 'ลบสินทรัพย์'}
                        className="w-8 h-8 rounded-full text-white/55 hover:text-rose-300 hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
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
        <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              {isEn ? 'Account Transfer History' : 'ประวัติการโอนระหว่างบัญชี'}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/55">
              <span>
                {isEn
                  ? 'Internal moves never inflate monthly expenses or DSR'
                  : 'การย้ายเงินระหว่างบัญชีไม่ถูกนับเป็นรายจ่ายหรือรายได้รายเดือน'}
              </span>
              {sortedTransfers.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white/75 sensitive-value">
                    {sortedTransfers.length} {isEn ? 'transfers' : 'รายการ'} ({formatTHB(totalTransferredVolume)})
                  </span>
                </>
              )}
            </div>
          </div>

          {state.assets.length >= 2 && (
            <button
              type="button"
              onClick={() => handleOpenTransfer()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white/85 hover:text-white bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#FAF8EC]" aria-hidden="true" />
              <span>{isEn ? 'New Transfer' : 'โอนเงินใหม่'}</span>
            </button>
          )}
        </div>

        {sortedTransfers.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <p className="text-sm text-white/60">
              {state.assets.length >= 2
                ? isEn
                  ? 'No account transfers recorded yet. Move money between savings, cash wallets, or investments anytime.'
                  : 'ยังไม่มีประวัติการโอนระหว่างบัญชี สามารถโอนย้ายเงินระหว่างบัญชีออมทรัพย์ กระเป๋าเงินสด หรือพอร์ตลงทุนได้ทันที'
                : isEn
                ? 'Add at least 2 accounts above to transfer balances between them.'
                : 'เพิ่มบัญชีหรือสินทรัพย์อย่างน้อย 2 รายการด้านบนเพื่อเริ่มโอนเงินระหว่างบัญชี'}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/[0.08]">
              {visibleTransfers.map((xfer) => {
                const fromLabel = assetNameById.get(xfer.fromAssetId) ?? xfer.fromAssetName;
                const toLabel = assetNameById.get(xfer.toAssetId) ?? xfer.toAssetName;
                const isConfirming = confirmReverseId === xfer.id;

                return (
                  <div
                    key={xfer.id}
                    className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-white">
                        <span className="truncate max-w-[200px]">{fromLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#FAF8EC]/70 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[200px] text-[#FAF8EC]">{toLabel}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/55">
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
                            <span className="truncate max-w-[260px] text-white/70">{xfer.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-white sensitive-value">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-300/30 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>{isEn ? 'Reverse' : 'ยืนยันคืนยอด'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReverseId(null)}
                            className="px-2 py-1 text-[11px] text-white/60 hover:text-white cursor-pointer"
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
                          className="w-8 h-8 rounded-full text-white/45 hover:text-rose-300 hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {sortedTransfers.length > 6 && (
              <div className="px-5 sm:px-6 py-3 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllTransfers((v) => !v)}
                  className="text-xs font-medium text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer"
                >
                  {showAllTransfers
                    ? isEn
                      ? 'Show fewer'
                      : 'แสดงน้อยลง'
                    : isEn
                    ? `View all ${sortedTransfers.length} transfers`
                    : `ดูประวัติการโอนทั้งหมด (${sortedTransfers.length} รายการ)`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Account-to-Account Transfer Modal */}
      <AccountTransferModal
        isOpen={transferModalOpen}
        lang={lang}
        assets={state.assets}
        initialFromAssetId={transferInitialFromId}
        onClose={() => setTransferModalOpen(false)}
        onSubmit={onRecordTransfer}
      />

      {/* Add / Edit Asset Modal */}
      {modalOpen && (
        <ModalPortal onClose={() => setModalOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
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
                <h2 id="asset-modal-title" className="text-lg font-semibold text-white">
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
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category Selector */}
              <div>
                <span className="block text-xs text-white/65 mb-2">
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
                            ? 'bg-[#FAF8EC] text-[#181816]'
                            : 'bg-white/[0.07] text-white/75 border border-white/10 hover:bg-white/[0.13]'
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
                  <span className="block text-xs text-white/65 mb-1.5">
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
                    className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-white/65 mb-1.5">
                    {isEn ? 'Current Value (THB)' : 'มูลค่าปัจจุบัน (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-white/45 pointer-events-none">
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
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="block text-xs text-white/65 mb-1.5">
                    {isEn ? 'Bank / Broker (optional)' : 'ธนาคาร / แพลตฟอร์ม (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder={isEn ? 'e.g. K PLUS, Dime, SCB' : 'เช่น K PLUS, SCB, Dime'}
                    className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-white/65 mb-1.5">
                    {isEn ? 'Monthly Passive Yield (optional)' : 'ดอกผล/ปันผลต่อเดือน (ไม่บังคับ)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={monthlyYieldRaw}
                      onChange={(e) => setMonthlyYieldRaw(sanitizeDecimalInput(e.target.value))}
                      placeholder={isEn ? 'e.g. 450.00' : 'เช่น 450.00'}
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                    />
                  </div>
                </label>
              </div>

              {parseCurrencyInput(monthlyYieldRaw) > 0 && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-400/10 border border-emerald-300/25 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncYieldToIncome}
                    onChange={(e) => setSyncYieldToIncome(e.target.checked)}
                    className="mt-0.5 accent-[#FAF8EC] w-4 h-4 cursor-pointer"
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
                <span className="block text-xs text-white/65 mb-1.5">
                  {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={isEn ? 'e.g. 1.5% e-savings' : 'เช่น ดอกเบี้ย 1.5% ต่อปี'}
                  className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
              </label>

              {/* Liquid Emergency Fund Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergencyFund}
                  onChange={(e) => setIsEmergencyFund(e.target.checked)}
                  className="mt-0.5 accent-[#FAF8EC] w-4 h-4 cursor-pointer"
                />
                <div className="text-xs">
                  <div className="font-medium text-white">
                    {isEn ? 'Count toward Liquid Emergency Fund' : 'นับเป็นเงินสำรองฉุกเฉินสภาพคล่องสูง'}
                  </div>
                  <div className="text-white/55 mt-0.5">
                    {isEn
                      ? 'Include this balance when calculating how many months of essential expenses you can cover.'
                      : 'นำยอดนี้มารวมคำนวณว่าคุณมีเงินสำรองรองรับค่าใช้จ่ายจำเป็นได้กี่เดือน'}
                  </div>
                </div>
              </label>

              {formError && <p className="text-xs text-rose-300 font-medium">{formError}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-white/75 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer"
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
