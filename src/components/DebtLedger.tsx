import { useMemo, useState } from 'react';
import { CalendarClock, Check, CreditCard, Landmark, Pencil, Plus, Scissors, Trash2, X } from 'lucide-react';
import {
  ActiveDebtEntry,
  AppLanguage,
  CreditCardItem,
  DebtCategory,
  DebtItem,
  InstallmentLoanLine,
  MonthSummary,
} from '../types/debt';
import {
  buildInstallmentAmortization,
  formatTHB,
  formatThaiMonthShort,
  getCategoryLabel,
  getInterestLabel,
} from '../utils/debtMath';
import { InstallmentAmortizationModal } from './InstallmentAmortizationPanel';
import { ModalPortal } from './ModalPortal';

export type LedgerFilter = 'all' | DebtCategory;

interface DebtLedgerProps {
  summary: MonthSummary;
  lang: AppLanguage;
  creditCards: CreditCardItem[];
  loanLines?: InstallmentLoanLine[];
  filter: LedgerFilter;
  onFilterChange: (next: LedgerFilter) => void;
  onTogglePaid: (itemId: string) => void;
  onEditItem: (item: DebtItem) => void;
  onDeleteItem: (itemId: string) => void;
  onOpenAdd: (defaultCategory?: DebtCategory) => void;
  onOpenEarlyPayoff?: (item: DebtItem) => void;
}

const FILTERS: LedgerFilter[] = ['all', 'installment', 'fixed', 'oneoff'];

export function DebtLedger({
  summary,
  lang,
  creditCards,
  loanLines = [],
  filter,
  onFilterChange,
  onTogglePaid,
  onEditItem,
  onDeleteItem,
  onOpenAdd,
  onOpenEarlyPayoff,
}: DebtLedgerProps) {
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);
  const [scheduleItem, setScheduleItem] = useState<DebtItem | null>(null);

  const cardMap = useMemo(() => {
    const map = new Map<string, CreditCardItem>();
    for (const c of creditCards) map.set(c.id, c);
    return map;
  }, [creditCards]);

  const loanLineMap = useMemo(() => {
    const map = new Map<string, InstallmentLoanLine>();
    for (const l of loanLines) map.set(l.id, l);
    return map;
  }, [loanLines]);

  const counts = useMemo(() => {
    const map: Record<LedgerFilter, number> = {
      all: summary.entries.length,
      installment: 0,
      fixed: 0,
      oneoff: 0,
    };
    for (const entry of summary.entries) {
      map[entry.item.category] += 1;
      if (entry.item.category !== 'fixed' && entry.item.loanLineId) {
        map.fixed += 1;
      }
    }
    return map;
  }, [summary.entries]);

  const visibleEntries =
    filter === 'all'
      ? summary.entries
      : filter === 'fixed'
      ? summary.entries.filter(
          (entry) => entry.item.category === 'fixed' || Boolean(entry.item.loanLineId)
        )
      : summary.entries.filter((entry) => entry.item.category === filter);

  const visibleTotal = visibleEntries.reduce((sum, e) => sum + e.item.amount, 0);

  return (
    <section className="glass-panel rounded-[28px] overflow-hidden">
      {/* Header + Warm Ivory Segmented Filter */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-900/10 dark:border-white/10">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'en'
              ? `Debts for ${formatThaiMonthShort(summary.monthKey, lang)}`
              : `รายการหนี้เดือน ${formatThaiMonthShort(summary.monthKey, lang)}`}
          </h2>
          <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">
            {lang === 'en'
              ? 'Toggle each item when paid — auto-deducts from your primary cash account (untick to refund) and updates remaining balance.'
              : 'สลับปุ่มด้านขวาเพื่อจ่ายบิล — หักจากบัญชีเงินสดหลักอัตโนมัติ (ติ๊กออกคืนเงินให้) และตัดงวดผ่อนคงเหลือทันที'}
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto shrink-0"
          role="tablist"
          aria-label="Filter debts"
        >
          {FILTERS.map((f) => {
            const active = filter === f;
            const label =
              f === 'all' ? (lang === 'en' ? 'All' : 'ทั้งหมด') : getCategoryLabel(f, lang);
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(f)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                    : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border border-slate-900/12 dark:border-white/12 hover:bg-slate-900/10 dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/50'
                  }`}
                >
                  {counts[f]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rows */}
      {visibleEntries.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-slate-700 dark:text-white/70">
            {filter === 'all'
              ? lang === 'en'
                ? `No debts recorded for ${formatThaiMonthShort(summary.monthKey, lang)}`
                : `ยังไม่มีรายการหนี้ในเดือน ${formatThaiMonthShort(summary.monthKey, lang)}`
              : lang === 'en'
              ? `No "${getCategoryLabel(filter, lang)}" items this month`
              : `ไม่มีรายการ “${getCategoryLabel(filter, lang)}” ในเดือนนี้`}
          </p>
          <button
            type="button"
            onClick={() => onOpenAdd(filter === 'all' ? 'fixed' : filter)}
            className="mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] rounded-full hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {lang === 'en' ? 'Add First Debt' : 'เพิ่มรายการแรก'}
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
          {visibleEntries.map((entry) => (
            <LedgerRow
              key={entry.item.id}
              entry={entry}
              activeMonth={summary.monthKey}
              lang={lang}
              linkedCard={entry.item.cardId ? cardMap.get(entry.item.cardId) : undefined}
              linkedLoanLine={entry.item.loanLineId ? loanLineMap.get(entry.item.loanLineId) : undefined}
              onPreviewImage={(src, title) => setPreviewImage({ src, title })}
              onOpenSchedule={() => setScheduleItem(entry.item)}
              onOpenEarlyPayoff={onOpenEarlyPayoff ? () => onOpenEarlyPayoff(entry.item) : undefined}
              onTogglePaid={() => onTogglePaid(entry.item.id)}
              onEdit={() => onEditItem(entry.item)}
              onDelete={() => onDeleteItem(entry.item.id)}
            />
          ))}
        </ul>
      )}

      {/* Footer Total Row */}
      {visibleEntries.length > 0 && (
        <div className="px-6 py-4 bg-white/65 dark:bg-black/25 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-slate-600 dark:text-white/65 text-xs sm:text-sm">
            {lang === 'en'
              ? `Showing ${visibleEntries.length} items`
              : `แสดง ${visibleEntries.length} รายการ`}
            {filter === 'all' && summary.remainingInstallmentBalance > 0 && (
              <>
                <span aria-hidden="true" className="mx-2 text-slate-400 dark:text-white/25">·</span>
                <span className="text-slate-500 dark:text-white/55 text-xs tabular-nums">
                  {lang === 'en' ? 'Total remaining installments' : 'ยอดผ่อนคงเหลือทั้งหมด'}{' '}
                  {formatTHB(summary.remainingInstallmentBalance)}
                </span>
              </>
            )}
          </span>
          <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-[#FAF8EC] text-base">
            {formatTHB(visibleTotal)} / {lang === 'en' ? 'mo' : 'เดือน'}
          </span>
        </div>
      )}

      {/* Lightbox Image Preview */}
      {previewImage && (
        <ModalPortal onClose={() => setPreviewImage(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/80 backdrop-blur-sm"
            onClick={() => setPreviewImage(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="max-w-md w-full glass-window rounded-3xl overflow-hidden animate-panel-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-900/10 dark:border-white/10">
                <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {previewImage.title}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="w-8 h-8 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-4 flex justify-center bg-white/80 dark:bg-black/40">
                <img
                  src={previewImage.src}
                  alt={previewImage.title}
                  className="max-h-[65vh] rounded-2xl object-contain"
                />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      {/* Installment Amortization Schedule Modal */}
      <InstallmentAmortizationModal
        item={scheduleItem}
        activeMonth={summary.monthKey}
        lang={lang}
        onClose={() => setScheduleItem(null)}
      />
    </section>
  );
}

interface LedgerRowProps {
  entry: ActiveDebtEntry;
  activeMonth: string;
  lang: AppLanguage;
  linkedCard?: CreditCardItem;
  linkedLoanLine?: InstallmentLoanLine;
  onPreviewImage: (src: string, title: string) => void;
  onOpenSchedule: () => void;
  onOpenEarlyPayoff?: () => void;
  onTogglePaid: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function LedgerRow({
  entry,
  activeMonth,
  lang,
  linkedCard,
  linkedLoanLine,
  onPreviewImage,
  onOpenSchedule,
  onOpenEarlyPayoff,
  onTogglePaid,
  onEdit,
  onDelete,
}: LedgerRowProps) {
  const { item, isPaid } = entry;
  const amortization = useMemo(
    () =>
      item.category === 'installment'
        ? buildInstallmentAmortization(item, activeMonth)
        : null,
    [item, activeMonth]
  );
  const progressPct =
    item.category === 'installment' && entry.totalInstallments
      ? Math.min(100, ((entry.paidInstallmentCount ?? 0) / entry.totalInstallments) * 100)
      : 0;

  return (
    <li className="group px-5 sm:px-6 py-4 flex items-center gap-3.5 sm:gap-4 hover:bg-white/75 dark:hover:bg-white/[0.04] transition-colors">
      {/* Optional Attached Thumbnail */}
      {item.imageUrl && (
        <button
          type="button"
          onClick={() => onPreviewImage(item.imageUrl!, item.name)}
          className="w-11 h-11 rounded-xl overflow-hidden border border-slate-900/15 dark:border-white/15 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          title={lang === 'en' ? 'View attached image' : 'ดูรูปแนบ'}
        >
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
        </button>
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span
            className={`text-sm sm:text-[15px] font-medium truncate ${
              isPaid ? 'line-through text-slate-400 dark:text-white/40' : 'text-slate-900 dark:text-white'
            }`}
          >
            {item.name}
          </span>
          {entry.item.earlyPayoff && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap">
              {lang === 'en' ? 'Closed Early' : 'ปิดยอดตัดจบแล้ว'}
            </span>
          )}
          {entry.isFinalMonth && !isPaid && !entry.item.earlyPayoff && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
              {lang === 'en' ? 'Final month' : 'งวดสุดท้าย'}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-white/55">
          <span>
            {linkedLoanLine
              ? lang === 'en'
                ? 'Monthly loan'
                : 'สินเชื่อผ่อนทุกเดือน'
              : getCategoryLabel(item.category, lang)}
          </span>
          {linkedCard && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
              <span className="inline-flex items-center gap-1 text-slate-700 dark:text-white/75">
                <CreditCard className="w-3 h-3" aria-hidden="true" />
                {linkedCard.name}
              </span>
            </>
          )}
          {linkedLoanLine && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                <Landmark className="w-3 h-3" aria-hidden="true" />
                {linkedLoanLine.name}
              </span>
            </>
          )}
          {item.dueDay && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
              <span className="tabular-nums">
                {lang === 'en' ? `Day ${item.dueDay}` : `ทุกวันที่ ${item.dueDay}`}
              </span>
            </>
          )}
          {item.category === 'installment' && entry.currentInstallment && entry.totalInstallments && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
              <span className="tabular-nums text-slate-800 dark:text-white/85 font-medium">
                {lang === 'en'
                  ? `${entry.currentInstallment}/${entry.totalInstallments}`
                  : `งวด ${entry.currentInstallment}/${entry.totalInstallments}`}
              </span>
              {item.interestType && item.interestType !== 'zero' && (
                <>
                  <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
                  <span className="text-amber-800 dark:text-amber-200/85">
                    {getInterestLabel(item.interestType, lang)} {item.interestRate ?? 0}%
                  </span>
                </>
              )}
              {amortization && !amortization.isCompleted && (
                <>
                  <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
                  <span className="tabular-nums text-emerald-700 dark:text-emerald-300/90 sensitive-value">
                    {lang === 'en' ? 'Principal' : 'ตัดต้น'}{' '}
                    {formatTHB(amortization.currentMonthPrincipal)}/{lang === 'en' ? 'mo' : 'ด.'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
                  <span className="tabular-nums text-slate-700 dark:text-white/80">
                    {lang === 'en'
                      ? `${amortization.remainingCount} mos left`
                      : `เหลือ ${amortization.remainingCount} เดือน`}
                  </span>
                </>
              )}
              {entry.endMonth && (
                <>
                  <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
                  <span>
                    {lang === 'en' ? 'Ends' : 'หมด'} {formatThaiMonthShort(entry.endMonth, lang)}
                  </span>
                </>
              )}
            </>
          )}
          {item.note && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-white/25">·</span>
              <span className="truncate max-w-[160px]">{item.note}</span>
            </>
          )}
        </div>

        {item.category === 'installment' && entry.totalInstallments && (
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 w-44 sm:w-56">
              <div className="h-1.5 flex-1 bg-slate-900/[0.07] dark:bg-white/10 rounded-full overflow-hidden">
                <div
                  style={{ width: `${progressPct}%` }}
                  className={`h-full rounded-full transition-all duration-200 ${
                    progressPct >= 100 ? 'bg-emerald-400' : 'bg-sky-600 dark:bg-[#FAF8EC]'
                  }`}
                />
              </div>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-white/50 shrink-0">
                {Math.round(progressPct)}%
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-[#FAF8EC]/85 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'en' ? 'Amortization Schedule' : 'ดูตารางผ่อน/ตัดต้น'}</span>
            </button>
            {onOpenEarlyPayoff && (
              <button
                type="button"
                onClick={onOpenEarlyPayoff}
                className={`inline-flex items-center gap-1 text-[11px] font-medium hover:underline underline-offset-4 cursor-pointer whitespace-nowrap ${
                  item.earlyPayoff
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {item.earlyPayoff
                    ? lang === 'en'
                      ? 'View / Undo Close'
                      : 'ดู/ยกเลิกปิดยอด'
                    : lang === 'en'
                    ? 'Close Early'
                    : 'ปิดยอดตัดจบ'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Amount, Toggle & Actions */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <div className="text-right">
          <div
            className={`font-mono tabular-nums text-sm sm:text-[15px] font-semibold ${
              isPaid ? 'text-slate-400 dark:text-white/40' : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatTHB(item.amount)}
          </div>
          <div className={`text-[11px] ${isPaid ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-white/45'}`}>
            {isPaid
              ? lang === 'en'
                ? 'Paid'
                : 'จ่ายแล้ว'
              : lang === 'en'
              ? 'Unpaid'
              : 'รอจ่าย'}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isPaid}
          aria-label={item.name}
          onClick={onTogglePaid}
          className="p-0.5 rounded-full border border-slate-900/15 dark:border-white/15 bg-white/65 dark:bg-black/25 inline-flex items-center gap-0.5 cursor-pointer shrink-0"
        >
          <span
            className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
              !isPaid ? 'bg-slate-900/15 dark:bg-white/20 text-slate-900 dark:text-white' : 'text-slate-400 dark:text-white/30'
            }`}
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </span>
          <span
            className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
              isPaid ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]' : 'text-slate-400 dark:text-white/30'
            }`}
          >
            <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
          </span>
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${item.name}`}
            className="p-2 text-slate-500 dark:text-white/50 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${item.name}`}
            className="p-2 text-slate-500 dark:text-white/50 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/15 rounded-full transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}
