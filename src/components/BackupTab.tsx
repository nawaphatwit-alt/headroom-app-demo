import { useState } from 'react';
import {
  AlertTriangle,
  HardDrive,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppLanguage, FinanceState } from '../types/debt';
import { LocalBackupSection } from './LocalBackupSection';

interface BackupTabProps {
  lang: AppLanguage;
  state: FinanceState;
  onRestoreBackup: (restored: FinanceState) => void;
  onResetWorkspace: () => void;
  onOpenReport: () => void;
}

export function BackupTab({
  lang,
  state,
  onRestoreBackup,
  onResetWorkspace,
  onOpenReport,
}: BackupTabProps) {
  const isEn = lang === 'en';
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const receivablesCount = state.receivables?.length ?? 0;

  const totalRecords =
    state.items.length +
    state.creditCards.length +
    state.expenses.length +
    state.assets.length +
    state.goals.length +
    state.incomes.length +
    receivablesCount +
    (state.cardPayments?.length ?? 0) +
    (state.accountTransfers?.length ?? 0);

  return (
    <div className="space-y-5 animate-panel-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: 100% Local-First Status Card (7 cols) */}
        <section className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <HardDrive className="w-4 h-4" aria-hidden="true" />
              <span>
                {isEn
                  ? '100% Local Browser Mode (Zero API · No Sign-In)'
                  : 'ทำงานในเครื่อง 100% (ไม่ใช้ API · ไม่ต้องล็อกอิน)'}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-semibold text-slate-900 dark:text-white">
              {isEn
                ? 'Your data stays privately on this device'
                : 'ข้อมูลการเงินของคุณถูกเก็บไว้ในเครื่องนี้เท่านั้น'}
            </h1>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-white/65 leading-relaxed max-w-xl">
              {isEn
                ? 'Every edit is saved automatically in your browser with no external API connections or cloud account prompts. Download a JSON snapshot anytime to move across devices.'
                : 'ทุกการบันทึกถูกจัดเก็บอัตโนมัติในเบราว์เซอร์ของคุณโดยไม่มีการเชื่อมต่อ API หรือขอเข้าสู่ระบบภายนอก และสามารถดาวน์โหลดไฟล์สำรอง JSON เพื่อเก็บไว้หรือย้ายเครื่องได้ทุกเมื่อ'}
            </p>

            <div className="mt-6 pt-5 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Debts' : 'หนี้สิน'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.items.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Cards' : 'บัตรเครดิต'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.creditCards.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Expenses' : 'รายจ่ายวัน'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.expenses.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Assets' : 'สินทรัพย์'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.assets.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Goals' : 'เป้าหมาย'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.goals.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Incomes' : 'แหล่งรายได้'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {state.incomes.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-white/50">{isEn ? 'Lent Money' : 'เงินให้ยืม'}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {receivablesCount}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-white/60">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {isEn
                  ? 'No API keys, tracking, or external servers — works even offline.'
                  : 'ไม่ต้องใส่ API Key และไม่ส่งข้อมูลออกนอกอุปกรณ์ ใช้งานได้แม้ไม่มีเน็ต'}
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <HardDrive className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Slip photos and cover PIN security remain strictly inside this browser.'
                  : 'รูปสลิปแนบและรหัส PIN หน้าปกถูกเก็บปลอดภัยในเครื่องนี้เท่านั้น'}
              </span>
            </div>
          </div>
        </section>

        {/* Right: Report & Workspace Management Card (5 cols) */}
        <section className="lg:col-span-5 ivory-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-[#181816]">
                {isEn ? 'Reports & Data Controls' : 'รายงาน PDF และจัดการข้อมูล'}
              </h2>
              <p className="mt-1.5 text-sm text-[#57564F] leading-relaxed">
                {isEn
                  ? 'Print a clean monthly financial statement or clear your workspace records cleanly when starting fresh.'
                  : 'สร้างรายงานสรุปสถานะการเงินประจำเดือนเป็น PDF หรือล้างข้อมูลในเครื่องเพื่อเริ่มต้นบันทึกใหม่'}
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={onOpenReport}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#FAF8EC] bg-[#181816] rounded-full hover:bg-[#2B2A27] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>{isEn ? 'Open Monthly PDF Report' : 'เปิดรายงานสรุปประจำเดือน (PDF)'}</span>
              </button>

              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  disabled={totalRecords === 0 && state.monthlyIncome === 0 && state.livingExpense === 0}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#181816] bg-[#181816]/10 hover:bg-rose-500/15 hover:text-rose-800 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>{isEn ? 'Clear All Financial Data' : 'ล้างข้อมูลการเงินทั้งหมด'}</span>
                </button>
              ) : (
                <div className="rounded-2xl bg-rose-500/12 border border-rose-500/30 p-4 space-y-3 animate-panel-enter">
                  <div className="flex items-start gap-2 text-xs text-rose-900 leading-relaxed font-medium">
                    <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'This deletes all debts, cards, expenses, assets, goals, and lent money records on this device (your Cover PIN and Emergency Vault PIN stay unchanged). Export JSON first if needed.'
                        : 'การล้างข้อมูลจะลบหนี้ บัตร รายจ่าย สินทรัพย์ เป้าหมาย และเงินให้ยืมทั้งหมดในเครื่อง (รหัส PIN หน้าปกและรหัสตู้เซฟฉุกเฉินจะยังคงเดิม) แนะนำให้ส่งออกไฟล์ JSON สำรองไว้ก่อน'}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#57564F] hover:text-[#181816] cursor-pointer"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetWorkspace();
                        setConfirmResetOpen(false);
                      }}
                      className="px-4 py-1.5 text-xs font-medium bg-rose-700 text-slate-900 dark:text-white hover:bg-rose-800 rounded-full cursor-pointer whitespace-nowrap"
                    >
                      {isEn ? 'Confirm Clear' : 'ยืนยันล้างข้อมูล'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#181816]/12 text-xs text-[#57564F] leading-relaxed">
            {isEn
              ? 'Tip: Export a JSON snapshot once a month so you always have an offline copy.'
              : 'คำแนะนำ: กดส่งออกไฟล์สำรอง JSON เก็บไว้เดือนละครั้ง เพื่อป้องกันกรณีล้างแคชเบราว์เซอร์'}
          </div>
        </section>
      </div>

      <LocalBackupSection lang={lang} state={state} onRestoreBackup={onRestoreBackup} />
    </div>
  );
}
