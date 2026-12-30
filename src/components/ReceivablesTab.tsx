import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  HandCoins,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AssetItem,
  CreditCardItem,
  ReceivableItem,
  ReceivableRepayment,
  ReceivableRepaymentMode,
  ReceivableSourceType,
} from '../types/debt';
import {
  buildReceivablesSummary,
  formatCurrencyInputValue,
  formatDateDisplay,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getReceivableMetrics,
  getTodayDateKey,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import { compressImageFile } from '../utils/imageUpload';
import { ModalPortal } from './ModalPortal';
import { ThaiDatePicker } from './ThaiDatePicker';

interface ReceivablesTabProps {
  lang: AppLanguage;
  activeMonth: string;
  receivables: ReceivableItem[];
  assets: AssetItem[];
  creditCards: CreditCardItem[];
  defaultCashAssetId?: string;
  onSaveReceivable: (item: ReceivableItem) => void;
  onDeleteReceivable: (receivableId: string) => void;
  onAddRepayment: (receivableId: string, repayment: ReceivableRepayment) => void;
  onDeleteRepayment: (receivableId: string, repaymentId: string) => void;
}

type StatusFilter = 'all' | 'active' | 'overdue' | 'settled';

export function ReceivablesTab({
  lang,
  activeMonth,
  receivables,
  assets,
  creditCards,
  defaultCashAssetId,
  onSaveReceivable,
  onDeleteReceivable,
  onAddRepayment,
  onDeleteRepayment,
}: ReceivablesTabProps) {
  const isEn = lang === 'en';
  const todayKey = getTodayDateKey();

  // Strictly exclude Emergency Vault accounts from all cash pickers
  const regularCashAssets = useMemo(
    () =>
      assets.filter(
        (a) => !a.isEmergencyFund && (a.category === 'cash' || a.category === 'deposit')
      ),
    [assets]
  );

  const assetNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of regularCashAssets) map.set(a.id, a.name);
    return map;
  }, [regularCashAssets]);

  const cardNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of creditCards) map.set(c.id, c.name);
    return map;
  }, [creditCards]);

  const summary = useMemo(
    () => buildReceivablesSummary(receivables, activeMonth, todayKey),
    [receivables, activeMonth, todayKey]
  );

  const knownBorrowers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of receivables) {
      const trimmed = r.borrowerName.trim();
      if (trimmed) {
        seen.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  }, [receivables]);

  // Filter & UI state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedBorrower, setSelectedBorrower] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewSlip, setPreviewSlip] = useState<{ url: string; title: string } | null>(null);

  // Add / Edit Receivable Modal State
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReceivableItem | null>(null);
  const [borrowerName, setBorrowerName] = useState('');
  const [title, setTitle] = useState('');
  const [principalRaw, setPrincipalRaw] = useState('');
  const [lendDate, setLendDate] = useState<string>(() => getTodayDateKey());
  const [sourceType, setSourceType] = useState<ReceivableSourceType>('cash');
  const [sourceAssetId, setSourceAssetId] = useState('');
  const [sourceCardId, setSourceCardId] = useState('');
  const [repaymentMode, setRepaymentMode] = useState<ReceivableRepaymentMode>('flexible');
  const [dueDate, setDueDate] = useState<string | undefined>(undefined);
  const [totalInstallmentsRaw, setTotalInstallmentsRaw] = useState('3');
  const [dueDayRaw, setDueDayRaw] = useState('25');
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  // Record Repayment Modal State
  const [repayingItem, setRepayingItem] = useState<ReceivableItem | null>(null);
  const [repayAmountRaw, setRepayAmountRaw] = useState('');
  const [repayDate, setRepayDate] = useState<string>(() => getTodayDateKey());
  const [repayAssetId, setRepayAssetId] = useState('');
  const [repayNote, setRepayNote] = useState('');
  const [repayError, setRepayError] = useState('');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receivables
      .map((item) => ({
        item,
        metrics: getReceivableMetrics(item, todayKey),
      }))
      .filter(({ item, metrics }) => {
        if (selectedBorrower) {
          if (item.borrowerName.trim().toLowerCase() !== selectedBorrower.toLowerCase()) {
            return false;
          }
        }
        if (statusFilter === 'active' && metrics.isSettled) return false;
        if (statusFilter === 'overdue' && !metrics.isOverdue) return false;
        if (statusFilter === 'settled' && !metrics.isSettled) return false;
        if (q) {
          const hay = `${item.borrowerName} ${item.title} ${item.note ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Order: overdue -> active -> settled, then newest lendDate first
        const rank = (s: 'overdue' | 'active' | 'settled') =>
          s === 'overdue' ? 0 : s === 'active' ? 1 : 2;
        const rDiff = rank(a.metrics.status) - rank(b.metrics.status);
        if (rDiff !== 0) return rDiff;
        return b.item.lendDate.localeCompare(a.item.lendDate);
      });
  }, [receivables, selectedBorrower, statusFilter, searchQuery, todayKey]);

  const preferredCashId = useMemo(() => {
    if (defaultCashAssetId && regularCashAssets.some((a) => a.id === defaultCashAssetId)) {
      return defaultCashAssetId;
    }
    return regularCashAssets[0]?.id ?? '';
  }, [defaultCashAssetId, regularCashAssets]);

  const openAddModal = () => {
    setEditingItem(null);
    setBorrowerName(selectedBorrower ?? '');
    setTitle('');
    setPrincipalRaw('');
    setLendDate(todayKey);
    if (regularCashAssets.length > 0) {
      setSourceType('cash');
      setSourceAssetId(preferredCashId);
      setSourceCardId(creditCards[0]?.id ?? '');
    } else if (creditCards.length > 0) {
      setSourceType('card');
      setSourceAssetId('');
      setSourceCardId(creditCards[0].id);
    } else {
      setSourceType('unlinked');
      setSourceAssetId('');
      setSourceCardId('');
    }
    setRepaymentMode('flexible');
    setDueDate(undefined);
    setTotalInstallmentsRaw('3');
    setDueDayRaw(String(Number(todayKey.slice(8, 10)) || 25));
    setNote('');
    setImageUrl(undefined);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (item: ReceivableItem) => {
    setEditingItem(item);
    setBorrowerName(item.borrowerName);
    setTitle(item.title);
    setPrincipalRaw(formatCurrencyInputValue(item.principal));
    setLendDate(item.lendDate);
    setSourceType(item.sourceType);
    setSourceAssetId(item.sourceAssetId ?? preferredCashId);
    setSourceCardId(item.sourceCardId ?? creditCards[0]?.id ?? '');
    setRepaymentMode(item.repaymentMode);
    setDueDate(item.dueDate);
    setTotalInstallmentsRaw(String(item.totalInstallments ?? 3));
    setDueDayRaw(String(item.dueDay ?? 25));
    setNote(item.note ?? '');
    setImageUrl(item.imageUrl);
    setFormError('');
    setFormOpen(true);
  };

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      setImageUrl(compressed);
      setFormError('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
          ? 'Could not read image.'
          : 'ไม่สามารถอ่านไฟล์รูปภาพได้'
      );
    }
    e.target.value = '';
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedBorrower = borrowerName.trim();
    const cleanedTitle = title.trim();
    const principal = parseCurrencyInput(principalRaw);

    if (!cleanedBorrower) {
      setFormError(isEn ? 'Please enter the borrower name.' : 'กรุณากรอกชื่อผู้ยืม');
      return;
    }
    if (!cleanedTitle) {
      setFormError(isEn ? 'Please enter a short description.' : 'กรุณากรอกรายการหรือเหตุผลที่ยืม');
      return;
    }
    if (principal <= 0) {
      setFormError(isEn ? 'Amount must be greater than 0.' : 'กรุณากรอกจำนวนเงินที่ให้ยืม');
      return;
    }

    let resolvedSourceType: ReceivableSourceType = sourceType;
    let resolvedAssetId: string | undefined;
    let resolvedCardId: string | undefined;

    if (sourceType === 'cash') {
      if (!sourceAssetId || !regularCashAssets.some((a) => a.id === sourceAssetId)) {
        setFormError(
          isEn
            ? 'Please choose a cash or deposit account (or switch to Unlinked).'
            : 'กรุณาเลือกบัญชีเงินสด/ฝาก หรือเปลี่ยนเป็นไม่ผูกบัญชี'
        );
        return;
      }
      resolvedAssetId = sourceAssetId;
    } else if (sourceType === 'card') {
      if (!sourceCardId || !creditCards.some((c) => c.id === sourceCardId)) {
        setFormError(
          isEn
            ? 'Please choose a credit card (or switch to Unlinked).'
            : 'กรุณาเลือกบัตรเครดิต หรือเปลี่ยนเป็นไม่ผูกบัญชี'
        );
        return;
      }
      resolvedCardId = sourceCardId;
    } else {
      resolvedSourceType = 'unlinked';
    }

    const totalInstallments =
      repaymentMode === 'installment'
        ? Math.min(120, Math.max(2, Math.round(Number(totalInstallmentsRaw) || 3)))
        : undefined;
    const dueDay =
      repaymentMode === 'installment'
        ? Math.min(31, Math.max(1, Math.round(Number(dueDayRaw) || 25)))
        : undefined;

    const id =
      editingItem?.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `rec-${Date.now()}`);

    onSaveReceivable({
      id,
      borrowerName: cleanedBorrower,
      title: cleanedTitle,
      principal,
      lendDate: lendDate || todayKey,
      sourceType: resolvedSourceType,
      sourceAssetId: resolvedAssetId,
      sourceCardId: resolvedCardId,
      repaymentMode,
      dueDate: repaymentMode === 'flexible' ? dueDate || undefined : undefined,
      totalInstallments,
      dueDay,
      note: note.trim() || undefined,
      imageUrl,
      repayments: editingItem?.repayments ?? [],
    });

    setFormOpen(false);
  };

  const openRepayModal = (item: ReceivableItem) => {
    const m = getReceivableMetrics(item, todayKey);
    const suggested =
      item.repaymentMode === 'installment' && m.perInstallmentAmount
        ? Math.min(m.remainingAmount, m.perInstallmentAmount)
        : m.remainingAmount;

    setRepayingItem(item);
    setRepayAmountRaw(suggested > 0 ? formatCurrencyInputValue(suggested) : '');
    setRepayDate(todayKey);
    if (
      item.sourceType === 'cash' &&
      item.sourceAssetId &&
      regularCashAssets.some((a) => a.id === item.sourceAssetId)
    ) {
      setRepayAssetId(item.sourceAssetId);
    } else if (item.sourceType === 'cash') {
      setRepayAssetId(preferredCashId);
    } else {
      // For card loans, credit limit is freed automatically; user can still optionally credit a cash account
      setRepayAssetId('');
    }
    setRepayNote('');
    setRepayError('');
  };

  const handleRepaySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!repayingItem) return;
    const amount = parseCurrencyInput(repayAmountRaw);
    if (amount <= 0) {
      setRepayError(isEn ? 'Please enter repayment amount.' : 'กรุณากรอกจำนวนเงินที่รับคืน');
      return;
    }

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `rep-${Date.now()}`;

    onAddRepayment(repayingItem.id, {
      id,
      date: repayDate || todayKey,
      amount,
      receivedToAssetId: repayAssetId || undefined,
      note: repayNote.trim() || undefined,
    });
    setRepayingItem(null);
  };

  const handleCopyReminder = async (item: ReceivableItem) => {
    const m = getReceivableMetrics(item, todayKey);
    const installmentLine =
      item.repaymentMode === 'installment' && m.totalInstallments && m.perInstallmentAmount
        ? isEn
          ? `Installment ${Math.min(m.totalInstallments, m.paidInstallments + 1)}/${m.totalInstallments}: ${formatTHB(Math.min(m.remainingAmount, m.perInstallmentAmount))}`
          : `งวดที่ ${Math.min(m.totalInstallments, m.paidInstallments + 1)}/${m.totalInstallments}: ${formatTHB(Math.min(m.remainingAmount, m.perInstallmentAmount))}`
        : '';

    const dueLine = m.nextDueDate
      ? isEn
        ? `Due: ${formatDateDisplay(m.nextDueDate, 'en')}`
        : `ครบกำหนด: ${formatDateDisplay(m.nextDueDate, 'th')}`
      : '';

    const text = isEn
      ? [
          `Hi ${item.borrowerName}, gentle reminder for "${item.title}".`,
          installmentLine,
          `Remaining balance: ${formatTHB(m.remainingAmount)} (of ${formatTHB(item.principal)})`,
          dueLine,
          'Thank you!',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `สวัสดีครับ/ค่ะ คุณ${item.borrowerName} ขออนุญาตแจ้งยอด "${item.title}" นะครับ/คะ`,
          installmentLine,
          `ยอดคงค้างทั้งหมด: ${formatTHB(m.remainingAmount)} (จากยอดเดิม ${formatTHB(item.principal)})`,
          dueLine,
          'ขอบคุณมากครับ/ค่ะ',
        ]
          .filter(Boolean)
          .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === item.id ? null : cur));
      }, 2200);
    } catch {
      // Fallback for restricted clipboard environments
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === item.id ? null : cur));
      }, 2200);
    }
  };

  const toggleHistory = (id: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalBreakdown = Math.max(
    1,
    summary.cashLentOutstanding + summary.cardLentOutstanding + summary.unlinkedOutstanding
  );
  const cashShare = (summary.cashLentOutstanding / totalBreakdown) * 100;
  const cardShare = (summary.cardLentOutstanding / totalBreakdown) * 100;
  const unlinkedShare = (summary.unlinkedOutstanding / totalBreakdown) * 100;

  // Live preview for installment form
  const formPrincipalNum = parseCurrencyInput(principalRaw);
  const formInstallmentsNum = Math.min(120, Math.max(2, Math.round(Number(totalInstallmentsRaw) || 3)));
  const formPerInstallment =
    formPrincipalNum > 0 ? roundCurrency(formPrincipalNum / formInstallmentsNum) : 0;

  // Live preview for repayment modal
  const repayMetrics = repayingItem ? getReceivableMetrics(repayingItem, todayKey) : null;
  const repayAmountNum = parseCurrencyInput(repayAmountRaw);
  const repayNextRemaining = repayMetrics
    ? roundCurrency(Math.max(0, repayMetrics.remainingAmount - repayAmountNum))
    : 0;

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Row 1: Hero Header + 3 Executive KPIs */}
      <section className="glass-panel rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-white/55">
              <HandCoins className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Receivables & Friend Card Favors'
                  : 'เงินให้ยืม & ลูกหนี้ส่วนตัว'}
              </span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {isEn ? 'Track Money Lent to Others' : 'ติดตามยอดคนอื่นยืมเงินและรูดบัตรแทน'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-white/55 max-w-2xl leading-relaxed">
              {isEn
                ? 'Link loans to cash accounts or credit cards so your real balances and card limits stay accurate without distorting personal DSR.'
                : 'ผูกยอดให้ยืมกับบัญชีเงินสดหรือบัตรเครดิตได้ทันที ยอดวงเงินและเงินสดจริงอัปเดตอัตโนมัติ โดยไม่กวนค่า DSR และหนี้ส่วนตัวของคุณ'}
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isEn ? 'Log Lent Money' : 'บันทึกเงินให้ยืม'}</span>
          </button>
        </div>

        {/* 3 Horizontal KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
          <div className="space-y-1">
            <div className="text-xs text-slate-500 dark:text-white/55">
              {isEn ? 'Total Outstanding' : 'ยอดค้างรับรวมทั้งหมด'}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-[1.85rem] font-semibold text-sky-700 dark:text-[#FAF8EC] leading-none sensitive-value">
              {formatTHB(summary.totalOutstanding)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-white/45 tabular-nums">
              {summary.activeCount > 0
                ? isEn
                  ? `${summary.activeCount} active item(s) across ${summary.borrowers.length} borrower(s)`
                  : `ค้างอยู่ ${summary.activeCount} รายการ จาก ${summary.borrowers.length} คน`
                : isEn
                ? 'No active balances owed to you'
                : 'ยังไม่มีรายการค้างรับ'}
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/[0.08] sm:pl-5">
            <div className="text-xs text-slate-500 dark:text-white/55">
              {isEn
                ? `Repaid in ${formatThaiMonthShort(activeMonth, lang)}`
                : `รับคืนแล้วเดือน ${formatThaiMonthShort(activeMonth, lang)}`}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-[1.85rem] font-semibold text-emerald-700 dark:text-emerald-300 leading-none sensitive-value">
              {formatTHB(summary.repaidThisMonth)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-white/45 tabular-nums sensitive-value">
              {isEn
                ? `All-time repaid ${formatTHB(summary.totalRepaidAllTime)}`
                : `รับคืนสะสมทั้งหมด ${formatTHB(summary.totalRepaidAllTime)}`}
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/[0.08] sm:pl-5">
            <div className="text-xs text-slate-500 dark:text-white/55">
              {isEn ? 'Overdue & Settled' : 'เกินกำหนด & ปิดยอดแล้ว'}
            </div>
            <div
              className={`font-mono tabular-nums text-2xl sm:text-[1.85rem] font-semibold leading-none ${
                summary.overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {summary.overdueCount}{' '}
              <span className="text-sm font-sans font-normal text-slate-500 dark:text-white/50">
                {isEn ? 'overdue' : 'รายการเกินกำหนด'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-white/45 tabular-nums">
              {isEn
                ? `${summary.settledCount} loan(s) fully repaid`
                : `คืนครบเรียบร้อยแล้ว ${summary.settledCount} รายการ`}
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Bento Split — Left: By Borrower (7 cols) · Right: Warm Ivory Source Breakdown (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 7 Cols: Borrower Summary */}
        <section className="lg:col-span-7 glass-panel rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Outstanding by Borrower' : 'สรุปยอดค้างแยกตามรายชื่อ'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-white/50 mt-0.5">
                  {isEn
                    ? 'Click any person to filter their loans below.'
                    : 'คลิกที่ชื่อผู้ยืมเพื่อกรองดูรายการทั้งหมดของคนนั้น'}
                </p>
              </div>
              {selectedBorrower && (
                <button
                  type="button"
                  onClick={() => setSelectedBorrower(null)}
                  className="text-xs font-medium text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Show all' : 'แสดงทุกคน'}
                </button>
              )}
            </div>

            {summary.borrowers.length === 0 ? (
              <div className="py-8 text-center border-t border-slate-900/[0.08] dark:border-white/[0.07] space-y-2">
                <UserRound className="w-6 h-6 text-slate-400 dark:text-white/30 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-500 dark:text-white/50">
                  {isEn
                    ? 'No active borrowers right now. Record a loan to group balances by person.'
                    : 'ยังไม่มีผู้ยืมที่ค้างยอด เมื่อบันทึกรายการ ระบบจะรวมยอดตามชื่อแต่ละคนให้ที่นี่'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.07] border-t border-slate-900/[0.08] dark:border-white/[0.07]">
                {summary.borrowers.map((b) => {
                  const isSelected =
                    selectedBorrower?.toLowerCase() === b.borrowerName.toLowerCase();
                  const sharePct =
                    summary.totalOutstanding > 0
                      ? Math.min(100, (b.totalRemaining / summary.totalOutstanding) * 100)
                      : 0;
                  return (
                    <button
                      key={b.borrowerName}
                      type="button"
                      onClick={() =>
                        setSelectedBorrower(isSelected ? null : b.borrowerName)
                      }
                      className={`w-full py-3 px-2.5 -mx-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-sky-500/10 dark:bg-[#FAF8EC]/12' : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                                : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-sky-700 dark:text-[#FAF8EC]'
                            }`}
                          >
                            {b.borrowerName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {b.borrowerName}
                              </span>
                              {b.hasOverdue && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 shrink-0">
                                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                  {isEn ? 'Overdue' : 'เลยกำหนด'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-white/45 tabular-nums">
                              {b.activeItemCount}{' '}
                              {isEn ? 'active loan(s)' : 'รายการที่ยังค้าง'}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-semibold text-sky-700 dark:text-[#FAF8EC] sensitive-value">
                            {formatTHB(b.totalRemaining)}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-white/45">
                            {Math.round(sharePct)}%
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 h-1 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, sharePct)}%` }}
                          className={`h-full rounded-full transition-all duration-200 ${
                            b.hasOverdue ? 'bg-rose-400' : 'bg-sky-600 dark:bg-[#FAF8EC]'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right 5 Cols: Signature Warm Ivory Source Breakdown Card */}
        <section className="lg:col-span-5 ivory-card rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-[#57564F]">
                {isEn ? 'Funding Source Breakdown' : 'แยกตามแหล่งเงินที่ให้ยืม'}
              </div>
              <h2 className="mt-1 text-lg font-semibold text-[#181816]">
                {isEn ? 'Cash vs. Credit Limit Lent' : 'เงินสดออกให้ vs วงเงินบัตรที่ถูกใช้'}
              </h2>
            </div>

            {/* Proportion Bar */}
            <div className="h-2.5 w-full rounded-full bg-[#181816]/12 overflow-hidden flex gap-0.5 p-0.5">
              {summary.totalOutstanding > 0 ? (
                <>
                  {cashShare > 0 && (
                    <div
                      style={{ width: `${cashShare}%` }}
                      className="h-full rounded-full bg-[#181816]"
                    />
                  )}
                  {cardShare > 0 && (
                    <div
                      style={{ width: `${cardShare}%` }}
                      className="h-full rounded-full bg-amber-600"
                    />
                  )}
                  {unlinkedShare > 0 && (
                    <div
                      style={{ width: `${unlinkedShare}%` }}
                      className="h-full rounded-full bg-[#181816]/35"
                    />
                  )}
                </>
              ) : (
                <div className="h-full w-full rounded-full bg-[#181816]/10" />
              )}
            </div>

            {/* 3 Breakdown Rows */}
            <div className="divide-y divide-[#181816]/10 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#181816] font-medium">
                  <Wallet className="w-3.5 h-3.5 text-[#181816]" aria-hidden="true" />
                  <span>{isEn ? 'Cash / Bank Accounts' : 'เงินสด / บัญชีธนาคาร'}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#181816] sensitive-value">
                  {formatTHB(summary.cashLentOutstanding)}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#181816] font-medium">
                  <CreditCard className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                  <span>{isEn ? 'Credit Card Limit Used' : 'รูดบัตรเครดิตให้ยืม'}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-amber-900 sensitive-value">
                  {formatTHB(summary.cardLentOutstanding)}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#57564F]">
                  <HandCoins className="w-3.5 h-3.5 text-[#57564F]" aria-hidden="true" />
                  <span>{isEn ? 'Unlinked / Memo Only' : 'ไม่ผูกบัญชี (จดแยก)'}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#57564F] sensitive-value">
                  {formatTHB(summary.unlinkedOutstanding)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#57564F] pt-3 border-t border-[#181816]/12">
            {isEn
              ? 'Tip: Card loans reduce your available credit limit in real time without inflating personal DSR. When they pay you back, your limit or cash balance restores automatically.'
              : 'แนะนำ: ยอดรูดบัตรให้เพื่อนยืมจะไปหักวงเงินคงเหลือของบัตรจริงให้อัตโนมัติโดยไม่ทำให้ DSR ส่วนตัวเพี้ยน และเมื่อกดรับคืน วงเงินบัตรหรือยอดบัญชีเงินสดจะคืนกลับทันที'}
          </p>
        </section>
      </div>

      {/* Row 3: Filterable Receivables Ledger */}
      <section className="glass-panel rounded-[26px] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/85 dark:bg-[#09090A] border border-slate-900/[0.08] dark:border-white/[0.08]">
            {(
              [
                { id: 'all', label: isEn ? 'All' : 'ทั้งหมด', count: receivables.length },
                { id: 'active', label: isEn ? 'Unpaid' : 'ยังค้างคืน', count: summary.activeCount },
                { id: 'overdue', label: isEn ? 'Overdue' : 'เกินกำหนด', count: summary.overdueCount },
                { id: 'settled', label: isEn ? 'Settled' : 'คืนครบแล้ว', count: summary.settledCount },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                      : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active ? 'text-[#57564F]' : 'text-slate-400 dark:text-white/40'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Active Borrower Clear */}
          <div className="flex items-center gap-2 flex-1 sm:flex-initial sm:min-w-[230px]">
            <div className="relative flex-1">
              <Search
                className="w-3.5 h-3.5 text-slate-400 dark:text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search borrower or item...' : 'ค้นหาชื่อผู้ยืมหรือรายการ...'}
                className="w-full pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/85 dark:bg-[#09090A] border border-slate-900/10 dark:border-white/10 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
            </div>
          </div>
        </div>

        {/* Selected Borrower Filter Banner */}
        {selectedBorrower && (
          <div className="px-5 sm:px-6 py-2.5 bg-white/55 dark:bg-white/[0.04] border-b border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-700 dark:text-white/75">
              {isEn ? 'Showing loans for:' : 'กำลังกรองเฉพาะผู้ยืม:'}{' '}
              <strong className="text-sky-700 dark:text-[#FAF8EC]">{selectedBorrower}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSelectedBorrower(null)}
              className="text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Clear' : 'ล้างตัวกรอง'}</span>
            </button>
          </div>
        )}

        {/* List / Empty State */}
        {receivables.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/10 dark:bg-[#FAF8EC]/12 text-sky-700 dark:text-[#FAF8EC] mx-auto flex items-center justify-center">
              <HandCoins className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium text-slate-900 dark:text-white">
                {isEn ? 'No lent money recorded yet' : 'ยังไม่มีรายการเงินให้ยืม'}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-white/55 max-w-md mx-auto leading-relaxed">
                {isEn
                  ? 'Record when someone borrows cash or uses your credit card. Track partial or monthly repayments and keep balances synced automatically.'
                  : 'จดบันทึกเวลาเพื่อนหรือคนรู้จักยืมเงินสดหรือฝากซื้อของผ่านบัตรเครดิต รองรับทั้งทยอยคืนและผ่อนเป็นงวด พร้อมคืนยอดบัญชีและวงเงินอัตโนมัติ'}
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{isEn ? 'Log First Lent Item' : 'บันทึกรายการแรก'}</span>
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-white/50">
            {isEn ? 'No matching loans for this filter.' : 'ไม่พบรายการที่ตรงกับเงื่อนไขที่เลือก'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.07]">
            {filteredItems.map(({ item, metrics }) => {
              const sourceLabel =
                item.sourceType === 'cash'
                  ? item.sourceAssetId && assetNameMap.has(item.sourceAssetId)
                    ? `${isEn ? 'Cash' : 'เงินสด'}: ${assetNameMap.get(item.sourceAssetId)}`
                    : isEn
                    ? 'Cash Account'
                    : 'บัญชีเงินสด'
                  : item.sourceType === 'card'
                  ? item.sourceCardId && cardNameMap.has(item.sourceCardId)
                    ? `${isEn ? 'Card' : 'บัตร'}: ${cardNameMap.get(item.sourceCardId)}`
                    : isEn
                    ? 'Credit Card'
                    : 'บัตรเครดิต'
                  : isEn
                  ? 'Unlinked'
                  : 'ไม่ผูกบัญชี';

              const isHistoryOpen = Boolean(expandedHistoryIds[item.id]);
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <li key={item.id} className="px-5 sm:px-6 py-5 space-y-3.5 hover:bg-white/70 dark:hover:bg-white/[0.02] transition-colors">
                  {/* Top Row: Borrower + Title + Remaining Amount */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {item.imageUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSlip({
                              url: item.imageUrl!,
                              title: `${item.borrowerName} · ${item.title}`,
                            })
                          }
                          className="w-11 h-11 rounded-xl overflow-hidden border border-slate-900/15 dark:border-white/15 shrink-0 cursor-pointer hover:opacity-90"
                          title={isEn ? 'View slip' : 'ดูสลิป/รูปแนบ'}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold ${
                            metrics.isSettled
                              ? 'bg-emerald-400/15 text-emerald-700 dark:text-emerald-300'
                              : metrics.isOverdue
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-sky-700 dark:text-[#FAF8EC]'
                          }`}
                        >
                          {metrics.isSettled ? (
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            item.borrowerName.slice(0, 1).toUpperCase()
                          )}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            {item.borrowerName}
                          </span>
                          <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                            ·
                          </span>
                          <span className="text-sm text-slate-700 dark:text-white/80 truncate">{item.title}</span>
                          {metrics.isSettled && (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              {isEn ? 'Settled' : 'คืนครบแล้ว'}
                            </span>
                          )}
                          {metrics.isOverdue && (
                            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              {isEn
                                ? `Overdue ${metrics.daysOverdue}d`
                                : `เกินกำหนด ${metrics.daysOverdue} วัน`}
                            </span>
                          )}
                        </div>

                        {/* Unboxed Metadata Row */}
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-white/50">
                          <span
                            className={
                              item.sourceType === 'card'
                                ? 'text-amber-700 dark:text-amber-300/90'
                                : item.sourceType === 'cash'
                                ? 'text-slate-700 dark:text-white/70'
                                : 'text-slate-500 dark:text-white/45'
                            }
                          >
                            {sourceLabel}
                          </span>
                          <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                            ·
                          </span>
                          <span>
                            {isEn ? 'Lent' : 'ให้ยืม'} {formatDateDisplay(item.lendDate, lang)}
                          </span>
                          {item.repaymentMode === 'installment' && metrics.totalInstallments && (
                            <>
                              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                                ·
                              </span>
                              <span className="font-mono tabular-nums text-slate-700 dark:text-white/70">
                                {isEn
                                  ? `Installment ${metrics.paidInstallments}/${metrics.totalInstallments} (~${formatTHB(metrics.perInstallmentAmount ?? 0)}/mo)`
                                  : `ผ่อนคืน ${metrics.paidInstallments}/${metrics.totalInstallments} งวด (~${formatTHB(metrics.perInstallmentAmount ?? 0)}/งวด)`}
                              </span>
                            </>
                          )}
                          {!metrics.isSettled && metrics.nextDueDate && (
                            <>
                              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                                ·
                              </span>
                              <span className={metrics.isOverdue ? 'text-rose-700 dark:text-rose-300' : ''}>
                                {isEn ? 'Due' : 'นัดคืน'}{' '}
                                {formatDateDisplay(metrics.nextDueDate, lang)}
                              </span>
                            </>
                          )}
                          {item.note && (
                            <>
                              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                                ·
                              </span>
                              <span className="truncate max-w-[220px]">{item.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Numeric Summary */}
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-500 dark:text-white/45">
                        {metrics.isSettled
                          ? isEn
                            ? 'Total Lent'
                            : 'ยอดเดิม'
                          : isEn
                          ? 'Remaining'
                          : 'คงเหลือค้างคืน'}
                      </div>
                      <div
                        className={`font-mono tabular-nums text-lg font-semibold sensitive-value ${
                          metrics.isSettled
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : metrics.isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-sky-700 dark:text-[#FAF8EC]'
                        }`}
                      >
                        {metrics.isSettled
                          ? formatTHB(item.principal)
                          : formatTHB(metrics.remainingAmount)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-white/45 sensitive-value">
                        {isEn ? 'Repaid' : 'คืนแล้ว'} {formatTHB(metrics.totalRepaid)} /{' '}
                        {formatTHB(item.principal)}
                      </div>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(metrics.totalRepaid > 0 ? 3 : 0, metrics.progressPct)}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        metrics.isSettled
                          ? 'bg-emerald-400'
                          : metrics.isOverdue
                          ? 'bg-rose-400'
                          : 'bg-sky-600 dark:bg-[#FAF8EC]'
                      }`}
                    />
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {!metrics.isSettled && (
                        <button
                          type="button"
                          onClick={() => openRepayModal(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isEn ? 'Record Repayment' : 'บันทึกการคืนเงิน'}</span>
                        </button>
                      )}

                      {!metrics.isSettled && (
                        <button
                          type="button"
                          onClick={() => handleCopyReminder(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.05] dark:bg-white/[0.06] hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] border border-slate-900/10 dark:border-white/10 rounded-xl transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              <span className="text-emerald-700 dark:text-emerald-300">
                                {isEn ? 'Copied!' : 'คัดลอกแล้ว!'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isEn ? 'Copy Reminder' : 'คัดลอกข้อความทวง'}</span>
                            </>
                          )}
                        </button>
                      )}

                      {item.repayments.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleHistory(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white rounded-xl hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <span>
                            {isEn
                              ? `History (${item.repayments.length})`
                              : `ประวัติการคืน (${item.repayments.length})`}
                          </span>
                          {isHistoryOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Edit & Delete Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-rose-700 dark:text-rose-300">
                            {isEn ? 'Reverse & delete?' : 'ลบและคืนยอดเดิม?'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteReceivable(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/25 text-rose-800 dark:text-rose-200 hover:bg-rose-500/40 font-medium cursor-pointer"
                          >
                            {isEn ? 'Confirm' : 'ยืนยันลบ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                          >
                            {isEn ? 'Cancel' : 'ยกเลิก'}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-2 text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="p-2 text-slate-500 dark:text-white/55 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Expandable Repayment History */}
                  {isHistoryOpen && item.repayments.length > 0 && (
                    <div className="mt-2 rounded-2xl bg-[#09090A]/80 border border-slate-900/[0.08] dark:border-white/[0.08] divide-y divide-slate-900/[0.07] dark:divide-white/[0.06] animate-panel-enter">
                      {item.repayments.map((rep, idx) => {
                        const destName =
                          rep.receivedToAssetId && assetNameMap.has(rep.receivedToAssetId)
                            ? assetNameMap.get(rep.receivedToAssetId)
                            : null;
                        return (
                          <div
                            key={rep.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 text-slate-800 dark:text-white/85">
                                <span className="font-mono text-slate-500 dark:text-white/45">#{idx + 1}</span>
                                <span>{formatDateDisplay(rep.date, lang)}</span>
                                {destName && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                                      ·
                                    </span>
                                    <span className="text-emerald-700 dark:text-emerald-300/90">
                                      → {destName}
                                    </span>
                                  </>
                                )}
                                {rep.note && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                                      ·
                                    </span>
                                    <span className="text-slate-500 dark:text-white/50 truncate max-w-[200px]">
                                      {rep.note}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300 sensitive-value">
                                +{formatTHB(rep.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteRepayment(item.id, rep.id)}
                                title={
                                  isEn
                                    ? 'Delete repayment & reverse balance'
                                    : 'ลบรายการคืนนี้และปรับยอดกลับ'
                                }
                                aria-label={isEn ? 'Delete repayment' : 'ลบรายการคืนเงิน'}
                                className="p-1.5 text-slate-400 dark:text-white/40 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Add / Edit Receivable Modal */}
      {formOpen && (
        <ModalPortal onClose={() => setFormOpen(false)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-sm overflow-y-auto"
            onClick={() => setFormOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full sm:max-w-lg glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between shrink-0">
                <h2 className="text-base font-semibold">
                  {editingItem
                    ? isEn
                      ? 'Edit Lent Money'
                      : 'แก้ไขรายการเงินให้ยืม'
                    : isEn
                    ? 'Log Money Lent to Someone'
                    : 'บันทึกเงินให้ยืม / รูดบัตรให้เพื่อน'}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto">
                {formError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 dark:border-rose-400/30 text-xs text-rose-800 dark:text-rose-200">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Borrower Name *' : 'ชื่อผู้ยืม *'}
                    </span>
                    <input
                      type="text"
                      list="known-borrowers-list"
                      value={borrowerName}
                      onChange={(e) => setBorrowerName(e.target.value)}
                      placeholder={isEn ? 'e.g. Mint, P’Top' : 'เช่น มิ้นท์, พี่ท็อป'}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                    <datalist id="known-borrowers-list">
                      {knownBorrowers.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Item / Reason *' : 'รายการ / เหตุผล *'}
                    </span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={isEn ? 'e.g. Flight ticket, iPhone' : 'เช่น ค่าตั๋วเครื่องบิน, ฝากซื้อของ'}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Amount Lent (THB) *' : 'จำนวนเงินที่ให้ยืม (บาท) *'}
                    </span>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45">
                        ฿
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={principalRaw}
                        onChange={(e) => setPrincipalRaw(sanitizeDecimalInput(e.target.value))}
                        placeholder="0.00"
                        className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                      />
                    </div>
                  </label>

                  <div>
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Date Lent' : 'วันที่ให้ยืม'}
                    </span>
                    <ThaiDatePicker
                      value={lendDate}
                      onChange={(v) => setLendDate(v || todayKey)}
                      lang={lang}
                    />
                  </div>
                </div>

                {/* Funding Source Selector */}
                <div className="space-y-2.5 pt-1">
                  <span className="block text-xs text-slate-600 dark:text-white/65">
                    {isEn ? 'Paid From (Auto-Sync Balance)' : 'แหล่งเงินที่ใช้ให้ยืม (เชื่อมยอดอัตโนมัติ)'}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/85 dark:bg-[#09090A] border border-slate-900/10 dark:border-white/10">
                    {(
                      [
                        { id: 'cash', label: isEn ? 'Cash / Bank' : 'บัญชีเงินสด' },
                        { id: 'card', label: isEn ? 'Credit Card' : 'บัตรเครดิต' },
                        { id: 'unlinked', label: isEn ? 'Unlinked' : 'ไม่ผูกบัญชี' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSourceType(opt.id)}
                        className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                          sourceType === opt.id
                            ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                            : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {sourceType === 'cash' && (
                    <div className="space-y-1.5">
                      {regularCashAssets.length === 0 ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300/90">
                          {isEn
                            ? 'No regular cash/deposit accounts found in Wealth tab yet. Add one first or select Unlinked.'
                            : 'ยังไม่มีบัญชีเงินสด/ฝากปกติในหน้าความมั่งคั่ง (ตู้เซฟฉุกเฉินจะไม่ถูกนำมาผูก) กรุณาเพิ่มบัญชีก่อนหรือเลือกไม่ผูกบัญชี'}
                        </p>
                      ) : (
                        <>
                          <select
                            value={sourceAssetId}
                            onChange={(e) => setSourceAssetId(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                          >
                            {regularCashAssets.map((a) => (
                              <option key={a.id} value={a.id} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                                {a.name} ({formatTHB(a.amount)})
                              </option>
                            ))}
                          </select>
                          <p className="text-[11px] text-slate-500 dark:text-white/45">
                            {isEn
                              ? 'Automatically deducts from this account when saved (and restores if edited/deleted).'
                              : 'ระบบจะหักยอดจากบัญชีนี้ให้อัตโนมัติ และคืนยอดให้เมื่อผู้ยืมโอนคืนหรือลบรายการ'}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  {sourceType === 'card' && (
                    <div className="space-y-1.5">
                      {creditCards.length === 0 ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300/90">
                          {isEn
                            ? 'No credit cards added yet. Add a card in Debts & Cards tab or choose Unlinked.'
                            : 'ยังไม่มีบัตรเครดิตในระบบ กรุณาเพิ่มบัตรในหน้าหนี้และบัตร หรือเลือกไม่ผูกบัญชี'}
                        </p>
                      ) : (
                        <>
                          <select
                            value={sourceCardId}
                            onChange={(e) => setSourceCardId(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                          >
                            {creditCards.map((c) => (
                              <option key={c.id} value={c.id} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                                {c.name} ({isEn ? 'Limit' : 'วงเงิน'} {formatTHB(c.creditLimit)})
                              </option>
                            ))}
                          </select>
                          <p className="text-[11px] text-amber-200/75">
                            {isEn
                              ? 'Unpaid balance counts toward card utilization without inflating your personal DSR.'
                              : 'ยอดที่ยังไม่คืนจะไปรวมในวงเงินบัตรที่ใช้ไปทันที โดยไม่เพิ่มค่า DSR ส่วนตัวของคุณ'}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Repayment Mode Selector */}
                <div className="space-y-2.5 pt-1">
                  <span className="block text-xs text-slate-600 dark:text-white/65">
                    {isEn ? 'Repayment Plan' : 'รูปแบบการคืนเงิน'}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/85 dark:bg-[#09090A] border border-slate-900/10 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setRepaymentMode('flexible')}
                      className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        repaymentMode === 'flexible'
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                          : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {isEn ? 'Lump Sum / Partial' : 'คืนก้อนเดียว / ทยอยคืน'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepaymentMode('installment')}
                      className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        repaymentMode === 'installment'
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413]'
                          : 'text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {isEn ? 'Monthly Installments' : 'ผ่อนคืนรายเดือน'}
                    </button>
                  </div>

                  {repaymentMode === 'flexible' ? (
                    <div>
                      <span className="block text-xs text-slate-500 dark:text-white/55 mb-1.5">
                        {isEn ? 'Expected Due Date (Optional)' : 'วันนัดคืน (ไม่บังคับ)'}
                      </span>
                      <ThaiDatePicker
                        value={dueDate}
                        onChange={(v) => setDueDate(v)}
                        lang={lang}
                        allowClear
                        placeholder={isEn ? 'No due date set' : 'ไม่ได้กำหนดวันนัดคืน'}
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="block text-xs text-slate-500 dark:text-white/55 mb-1.5">
                          {isEn ? 'Number of Months' : 'จำนวนงวด (เดือน)'}
                        </span>
                        <input
                          type="number"
                          min={2}
                          max={120}
                          value={totalInstallmentsRaw}
                          onChange={(e) => setTotalInstallmentsRaw(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-xs text-slate-500 dark:text-white/55 mb-1.5">
                          {isEn ? 'Due Day Each Month' : 'วันนัดโอนของเดือน'}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={dueDayRaw}
                          onChange={(e) => setDueDayRaw(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                      </label>
                      {formPerInstallment > 0 && (
                        <div className="col-span-2 text-xs text-sky-700 dark:text-[#FAF8EC]/85 font-mono tabular-nums">
                          {isEn
                            ? `≈ ${formatTHB(formPerInstallment)} / month × ${formInstallmentsNum} months`
                            : `เฉลี่ยผ่อนคืน ≈ ${formatTHB(formPerInstallment)} / งวด × ${formInstallmentsNum} เดือน`}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Note & Optional Slip Image */}
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Note (Optional)' : 'หมายเหตุเพิ่มเติม (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={isEn ? 'e.g. Promised to pay after payday' : 'เช่น นัดคืนหลังเงินเดือนออก'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.06] hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] border border-slate-900/10 dark:border-white/10 text-xs text-slate-700 dark:text-white/80 cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>{imageUrl ? (isEn ? 'Change Slip' : 'เปลี่ยนสลิป/รูป') : isEn ? 'Attach Slip' : 'แนบสลิป / หลักฐาน'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>

                  {imageUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={imageUrl}
                        alt="Slip preview"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-900/15 dark:border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrl(undefined)}
                        className="text-xs text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                      >
                        {isEn ? 'Remove' : 'ลบรูป'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer"
                  >
                    {editingItem
                      ? isEn
                        ? 'Save Changes'
                        : 'บันทึกการแก้ไข'
                      : isEn
                      ? 'Save Lent Item'
                      : 'บันทึกรายการ'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Record Repayment Modal */}
      {repayingItem && repayMetrics && (
        <ModalPortal onClose={() => setRepayingItem(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 dark:bg-black/75 backdrop-blur-sm overflow-y-auto"
            onClick={() => setRepayingItem(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full sm:max-w-md glass-window rounded-t-[28px] sm:rounded-[28px] overflow-hidden text-slate-900 dark:text-white animate-panel-enter sm:my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold">
                    {isEn ? 'Record Repayment' : 'บันทึกการคืนเงิน'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-white/55 truncate mt-0.5">
                    {repayingItem.borrowerName} · {repayingItem.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRepayingItem(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleRepaySubmit} className="p-6 space-y-4">
                {repayError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 dark:border-rose-400/30 text-xs text-rose-800 dark:text-rose-200">
                    {repayError}
                  </div>
                )}

                <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] px-4 py-3 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-white/55">
                    {isEn ? 'Current Remaining' : 'ยอดค้างคืนปัจจุบัน'}
                  </span>
                  <span className="font-mono tabular-nums text-base font-semibold text-sky-700 dark:text-[#FAF8EC]">
                    {formatTHB(repayMetrics.remainingAmount)}
                  </span>
                </div>

                {/* Quick Amount Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  {repayingItem.repaymentMode === 'installment' &&
                    repayMetrics.perInstallmentAmount &&
                    repayMetrics.perInstallmentAmount < repayMetrics.remainingAmount && (
                      <button
                        type="button"
                        onClick={() =>
                          setRepayAmountRaw(
                            formatCurrencyInputValue(repayMetrics.perInstallmentAmount!)
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] text-slate-900 dark:text-white cursor-pointer"
                      >
                        {isEn ? '1 Installment' : '1 งวด'} (฿
                        {formatNumber(repayMetrics.perInstallmentAmount)})
                      </button>
                    )}
                  {repayMetrics.remainingAmount >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRepayAmountRaw(
                          formatCurrencyInputValue(roundCurrency(repayMetrics.remainingAmount / 2))
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] text-slate-900 dark:text-white cursor-pointer"
                    >
                      50%
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setRepayAmountRaw(formatCurrencyInputValue(repayMetrics.remainingAmount))
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#FAF8EC]/18 hover:bg-[#FAF8EC]/28 text-sky-700 dark:text-[#FAF8EC] cursor-pointer"
                  >
                    {isEn ? 'Pay in Full' : 'คืนครบทั้งหมด'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Repayment Amount (THB)' : 'จำนวนเงินที่รับคืน (บาท)'}
                    </span>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/45">
                        ฿
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={repayAmountRaw}
                        onChange={(e) => setRepayAmountRaw(sanitizeDecimalInput(e.target.value))}
                        placeholder="0.00"
                        className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                      />
                    </div>
                  </label>

                  <div>
                    <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                      {isEn ? 'Repayment Date' : 'วันที่รับคืน'}
                    </span>
                    <ThaiDatePicker
                      value={repayDate}
                      onChange={(v) => setRepayDate(v || todayKey)}
                      lang={lang}
                    />
                  </div>
                </div>

                {/* Destination Cash Account */}
                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Credit Back To Account (Optional)' : 'โอนเข้าบัญชี (อัปเดตยอดอัตโนมัติ)'}
                  </span>
                  <select
                    value={repayAssetId}
                    onChange={(e) => setRepayAssetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  >
                    <option value="" className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                      {repayingItem.sourceType === 'card'
                        ? isEn
                          ? 'Free credit card limit only (do not add to cash)'
                          : 'คืนวงเงินบัตรเครดิตอย่างเดียว (ไม่บวกเข้าบัญชีเงินสด)'
                        : isEn
                        ? 'Do not modify cash account balance'
                        : 'ไม่ปรับยอดบัญชีเงินสด'}
                    </option>
                    {regularCashAssets.map((a) => (
                      <option key={a.id} value={a.id} className="bg-white text-slate-900 dark:bg-[#1B1A18] dark:text-white">
                        {a.name} ({formatTHB(a.amount)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Note (Optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </span>
                  <input
                    type="text"
                    value={repayNote}
                    onChange={(e) => setRepayNote(e.target.value)}
                    placeholder={isEn ? 'e.g. PromptPay transfer' : 'เช่น โอนพร้อมเพย์งวดแรก'}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/85 dark:bg-[#09090A] border border-slate-900/12 dark:border-white/12 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                  />
                </label>

                {/* Live Impact Preview */}
                {repayAmountNum > 0 && (
                  <div className="rounded-xl bg-emerald-400/10 border border-emerald-600/25 dark:border-emerald-400/20 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span>{isEn ? 'Remaining after this:' : 'ยอดค้างหลังรับคืน:'}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {repayNextRemaining === 0
                          ? isEn
                            ? '฿0 (Settled!)'
                            : '฿0 (คืนครบแล้ว!)'
                          : formatTHB(repayNextRemaining)}
                      </span>
                    </div>
                    {repayingItem.sourceType === 'card' && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-200/80">
                        {isEn
                          ? `Frees up ${formatTHB(Math.min(repayMetrics.remainingAmount, repayAmountNum))} on linked card automatically.`
                          : `คืนวงเงินบัตรเครดิตที่ผูกไว้ +${formatTHB(Math.min(repayMetrics.remainingAmount, repayAmountNum))} อัตโนมัติ`}
                      </div>
                    )}
                    {repayAssetId && assetNameMap.has(repayAssetId) && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-200/80">
                        {isEn
                          ? `Adds +${formatTHB(repayAmountNum)} to ${assetNameMap.get(repayAssetId)}.`
                          : `บวกเงินเข้า ${assetNameMap.get(repayAssetId)} +${formatTHB(repayAmountNum)} อัตโนมัติ`}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRepayingItem(null)}
                    className="px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#141413] hover:bg-slate-800 dark:hover:bg-white rounded-xl transition-colors cursor-pointer"
                  >
                    {isEn ? 'Confirm Repayment' : 'ยืนยันรับคืนเงิน'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Slip Image Preview Lightbox */}
      {previewSlip && (
        <ModalPortal onClose={() => setPreviewSlip(null)}>
          <div
            className="no-print fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setPreviewSlip(null)}
          >
            <div
              className="relative max-w-lg w-full glass-window rounded-2xl overflow-hidden animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {previewSlip.title}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-lg bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewSlip.url}
                alt={previewSlip.title}
                className="w-full max-h-[75vh] object-contain bg-slate-900/30 dark:bg-black/50"
              />
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
