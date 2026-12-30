import { ChangeEvent, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { AppLanguage, FinanceState } from '../types/debt';
import {
  exportAssetsAsCsv,
  exportDebtsAsCsv,
  exportExpensesAsCsv,
  exportFinanceStateAsJson,
  exportReceivablesAsCsv,
  parseBackupJsonText,
  ParsedBackupResult,
} from '../utils/backupExport';
import { formatTHB } from '../utils/debtMath';
import { ModalPortal } from './ModalPortal';

interface LocalBackupSectionProps {
  lang: AppLanguage;
  state: FinanceState;
  onRestoreBackup: (restored: FinanceState) => void;
}

export function LocalBackupSection({
  lang,
  state,
  onRestoreBackup,
}: LocalBackupSectionProps) {
  const isEn = lang === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoreSummary, setRestoreSummary] = useState<{
    debts: number;
    cards: number;
    incomes: number;
    expenses: number;
    assets: number;
    emergencyAssets: number;
    goals: number;
    receivables: number;
    migratedFromLegacy: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<ParsedBackupResult | null>(null);

  const showTempNotice = (msg: string) => {
    setError(null);
    setRestoreSummary(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 5000);
  };

  const handleExportJson = () => {
    const filename = exportFinanceStateAsJson(state);
    showTempNotice(
      isEn ? `Downloaded backup: ${filename}` : `ดาวน์โหลดไฟล์สำรอง ${filename} แล้ว`
    );
  };

  const handleExportCsv = () => {
    const filename = exportDebtsAsCsv(state, lang);
    showTempNotice(
      isEn ? `Exported CSV: ${filename}` : `ส่งออกไฟล์ตาราง ${filename} แล้ว (รองรับภาษาไทยใน Excel)`
    );
  };

  const handleExportExpensesCsv = () => {
    const filename = exportExpensesAsCsv(state, lang);
    showTempNotice(
      isEn ? `Exported expenses CSV: ${filename}` : `ส่งออกรายจ่ายประจำวัน ${filename} แล้ว`
    );
  };

  const handleExportAssetsCsv = () => {
    const filename = exportAssetsAsCsv(state, lang);
    showTempNotice(
      isEn ? `Exported assets CSV: ${filename}` : `ส่งออกพอร์ตสินทรัพย์ ${filename} แล้ว`
    );
  };

  const handleExportReceivablesCsv = () => {
    const filename = exportReceivablesAsCsv(state, lang);
    showTempNotice(
      isEn ? `Exported lent money CSV: ${filename}` : `ส่งออกตารางเงินให้ยืม ${filename} แล้ว`
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setError(
        isEn ? 'Backup file is too large (max 15MB).' : 'ไฟล์มีขนาดใหญ่เกิน 15MB'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseBackupJsonText(text, lang);
        setError(null);
        setPendingRestore(parsed);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isEn
            ? 'Could not read backup file.'
            : 'ไม่สามารถอ่านไฟล์สำรองได้'
        );
      }
    };
    reader.onerror = () => {
      setError(isEn ? 'Failed to read selected file.' : 'เกิดข้อผิดพลาดระหว่างอ่านไฟล์');
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    const restored = pendingRestore.state;
    const emergencyCount = restored.assets.filter((a) => a.isEmergencyFund).length;
    onRestoreBackup(restored);
    setPendingRestore(null);
    setError(null);
    setNotice(null);
    setRestoreSummary({
      debts: restored.items.length,
      cards: restored.creditCards.length,
      incomes: restored.incomes.length,
      expenses: restored.expenses.length,
      assets: restored.assets.length,
      emergencyAssets: emergencyCount,
      goals: restored.goals.length,
      receivables: restored.receivables?.length ?? 0,
      migratedFromLegacy: Boolean(pendingRestore.migratedFromLegacy),
    });
  };

  return (
    <>
      <section className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Local Backup & Export (JSON / CSV)' : 'สำรองและนำเข้าข้อมูลในเครื่อง (JSON / CSV)'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 mt-1 max-w-2xl">
              {isEn
                ? 'Download a full portable JSON snapshot (including goals, cards, incomes, and photos) or export your debt ledger as an Excel-ready CSV.'
                : 'ดาวน์โหลดไฟล์สำรองข้อมูลทั้งหมดเป็น JSON เพื่อย้ายเครื่องหรือเก็บสำรอง หรือส่งออกรายการหนี้เป็นไฟล์ CSV สำหรับเปิดใน Excel ได้ทันที'}
            </p>
          </div>

          <div className="text-xs text-slate-500 dark:text-white/50 font-mono tabular-nums">
            {state.items.length} {isEn ? 'debts' : 'หนี้'} · {state.creditCards.length}{' '}
            {isEn ? 'cards' : 'บัตร'} · {state.expenses.length} {isEn ? 'expenses' : 'รายจ่าย'} ·{' '}
            {state.assets.length} {isEn ? 'assets' : 'สินทรัพย์'} · {state.goals.length}{' '}
            {isEn ? 'goals' : 'เป้าหมาย'} · {state.receivables?.length ?? 0}{' '}
            {isEn ? 'lent' : 'เงินให้ยืม'}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
                <FileJson className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Export Full JSON' : 'ส่งออกไฟล์สำรอง JSON'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'All records & settings' : 'ครบทุกข้อมูลรวมรูปและตั้งค่า'}
                </div>
              </div>
            </div>
            <Download
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={state.items.length === 0}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Debts CSV' : 'ตารางหนี้ CSV'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'Excel-ready debt ledger' : 'เปิดใน Excel ไม่เพี้ยน'}
                </div>
              </div>
            </div>
            <Download
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleExportExpensesCsv}
            disabled={state.expenses.length === 0}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Expenses CSV' : 'รายจ่ายวัน CSV'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'Daily spending log' : 'ประวัติรายจ่ายประจำวัน'}
                </div>
              </div>
            </div>
            <Download
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleExportAssetsCsv}
            disabled={state.assets.length === 0}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Assets CSV' : 'สินทรัพย์ CSV'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'Portfolio & emergency' : 'พอร์ตสินทรัพย์และเงินสำรอง'}
                </div>
              </div>
            </div>
            <Download
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleExportReceivablesCsv}
            disabled={(state.receivables?.length ?? 0) === 0}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Lent Money CSV' : 'เงินให้ยืม CSV'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'Receivables & repayments' : 'ยอดค้างรับและประวัติคืน'}
                </div>
              </div>
            </div>
            <Download
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="glass-subpanel hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.11] rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC] flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {isEn ? 'Import JSON Backup' : 'นำเข้าไฟล์สำรอง JSON'}
                </div>
                <div className="text-xs text-slate-500 dark:text-white/55 truncate">
                  {isEn ? 'Supports v1, v2, v3 & legacy' : 'รองรับไฟล์ JSON รุ่นเก่า-ใหม่ทุกรุ่น'}
                </div>
              </div>
            </div>
            <Upload
              className="w-4 h-4 text-slate-500 dark:text-white/55 group-hover:text-slate-950 dark:group-hover:text-white shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {restoreSummary && (
          <div className="rounded-2xl bg-emerald-500/12 border border-emerald-600/25 dark:border-emerald-400/25 p-4 space-y-2 animate-panel-enter">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {restoreSummary.migratedFromLegacy
                    ? isEn
                      ? 'Legacy JSON backup upgraded and restored successfully'
                      : 'นำเข้าและอัปเกรดไฟล์สำรองเวอร์ชันเก่าเรียบร้อยแล้ว'
                    : isEn
                    ? 'Backup restored successfully'
                    : 'กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRestoreSummary(null)}
                aria-label={isEn ? 'Dismiss' : 'ปิด'}
                className="text-emerald-200/70 hover:text-emerald-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="text-xs text-emerald-100/90 font-mono tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>{isEn ? `Debts ${restoreSummary.debts}` : `หนี้สิน ${restoreSummary.debts}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? `Cards ${restoreSummary.cards}` : `บัตร ${restoreSummary.cards}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? `Incomes ${restoreSummary.incomes}` : `รายได้ ${restoreSummary.incomes}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? `Expenses ${restoreSummary.expenses}` : `รายจ่ายวัน ${restoreSummary.expenses}`}</span>
              <span aria-hidden="true">·</span>
              <span>
                {isEn
                  ? `Assets ${restoreSummary.assets}${restoreSummary.emergencyAssets > 0 ? ` (${restoreSummary.emergencyAssets} vault)` : ''}`
                  : `สินทรัพย์ ${restoreSummary.assets}${restoreSummary.emergencyAssets > 0 ? ` (ตู้เซฟ ${restoreSummary.emergencyAssets})` : ''}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? `Goals ${restoreSummary.goals}` : `เป้าหมาย ${restoreSummary.goals}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? `Lent ${restoreSummary.receivables}` : `เงินให้ยืม ${restoreSummary.receivables}`}</span>
            </div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-200/80">
              {isEn
                ? 'Your current App Cover PIN and Secret Emergency Vault PIN were kept intact.'
                : 'รหัสผ่านเข้าแอป (Cover PIN) และรหัสตู้เซฟเงินฉุกเฉินปัจจุบันยังคงเดิมไม่เปลี่ยนแปลง'}
            </p>
          </div>
        )}

        {notice && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 rounded-xl px-4 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-500/15 border border-rose-500/30 dark:border-rose-300/30 rounded-xl px-4 py-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Validated Restore Confirmation Modal */}
      {pendingRestore && (
        <ModalPortal onClose={() => setPendingRestore(null)}>
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
            onClick={() => setPendingRestore(null)}
          >
          <div
            className="w-full max-w-md glass-window rounded-[28px] p-6 space-y-5 animate-panel-enter"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="restore-backup-title"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="restore-backup-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Confirm Backup Restore' : 'ยืนยันการกู้คืนข้อมูลจากไฟล์สำรอง'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-white/60 mt-1">
                  {isEn
                    ? 'Current local records will be replaced with the contents of this backup file.'
                    : 'ข้อมูลในเครื่องปัจจุบันจะถูกแทนที่ด้วยข้อมูลจากไฟล์สำรองชุดนี้'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-8 h-8 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="glass-subpanel rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Debt items' : 'รายการหนี้'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.items.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Income sources' : 'แหล่งรายได้'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.incomes.length} ({formatTHB(pendingRestore.state.monthlyIncome)})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Credit cards' : 'บัตรเครดิต'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.creditCards.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Daily expenses' : 'รายจ่ายประจำวัน'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.expenses.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Assets' : 'สินทรัพย์และเงินสำรอง'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.assets.length}
                  {pendingRestore.state.assets.some((a) => a.isEmergencyFund)
                    ? isEn
                      ? ` (${pendingRestore.state.assets.filter((a) => a.isEmergencyFund).length} in Vault)`
                      : ` (ตู้เซฟ ${pendingRestore.state.assets.filter((a) => a.isEmergencyFund).length})`
                    : ''}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Savings goals' : 'เป้าหมายเก็บเงิน'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.goals.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-white/60">{isEn ? 'Lent money' : 'รายการเงินให้ยืม'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {pendingRestore.state.receivables?.length ?? 0}
                </span>
              </div>
              {(pendingRestore.state.cardPayments?.length ?? 0) > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-white/60">{isEn ? 'Card bill payments' : 'ประวัติชำระบิลบัตร'}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {pendingRestore.state.cardPayments?.length ?? 0}
                  </span>
                </div>
              )}
              {(pendingRestore.state.accountTransfers?.length ?? 0) > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-white/60">{isEn ? 'Account transfers' : 'ประวัติโอนระหว่างบัญชี'}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {pendingRestore.state.accountTransfers?.length ?? 0}
                  </span>
                </div>
              )}
              {pendingRestore.exportedAt && (
                <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between text-slate-500 dark:text-white/50">
                  <span>{isEn ? 'Exported at' : 'วันที่สำรอง'}</span>
                  <span className="font-mono tabular-nums">
                    {new Date(pendingRestore.exportedAt).toLocaleDateString(
                      isEn ? 'en-US' : 'th-TH'
                    )}
                  </span>
                </div>
              )}
              {pendingRestore.migratedFromLegacy && (
                <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
                  {isEn
                    ? 'Older backup format detected — your records will be upgraded automatically with full backward compatibility.'
                    : 'ตรวจพบไฟล์สำรองเวอร์ชันเก่า — ระบบจะอัปเกรดโครงสร้างให้อัตโนมัติโดยข้อมูลเดิมอยู่ครบ 100%'}
                </div>
              )}
              <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 text-slate-500 dark:text-white/55 leading-relaxed">
                {isEn
                  ? 'Your existing App Cover PIN and Secret Emergency Vault PIN will stay unchanged.'
                  : 'รหัสผ่านเข้าแอป (Cover PIN) และรหัสตู้เซฟเงินฉุกเฉินที่คุณตั้งไว้ปัจจุบันจะยังคงเดิม'}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="px-5 py-2 text-xs font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
              >
                {isEn ? 'Restore Data' : 'ยืนยันนำเข้าข้อมูล'}
              </button>
            </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
