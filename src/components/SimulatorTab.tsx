import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  OctagonAlert,
  PiggyBank,
  Plus,
  Target,
} from 'lucide-react';
import { AppLanguage, InterestType, MonthSummary, VerdictLevel } from '../types/debt';
import {
  addMonths,
  calculateLoan,
  evaluateVerdict,
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getInterestLabel,
  getVerdictCopy,
  parseCurrencyInput,
  roundCurrency,
  sanitizeDecimalInput,
} from '../utils/debtMath';

export interface SimulatedDebtPayload {
  name: string;
  monthlyAmount: number;
  months: number;
  principal: number;
  interestType: InterestType;
  interestRate: number;
}

export interface SimulatedGoalPayload {
  name: string;
  targetAmount: number;
  targetDate?: string;
  note?: string;
}

interface SimulatorTabProps {
  lang: AppLanguage;
  summary: MonthSummary;
  livingExpense: number;
  safeDsrLimit: number;
  cautionDsrLimit: number;
  onAddSimulatedDebt: (payload: SimulatedDebtPayload) => void;
  onSaveAsGoal: (payload: SimulatedGoalPayload) => void;
  onNavigateToGoals: () => void;
}

const PRESET_MONTHS = [3, 6, 10, 12, 18, 24, 36];

const INTEREST_OPTIONS: { value: InterestType; th: string; en: string }[] = [
  { value: 'zero', th: '0% ไม่มีดอกเบี้ย', en: '0% Free' },
  { value: 'flat', th: 'คงที่ (Flat)', en: 'Flat Rate' },
  { value: 'effective', th: 'ลดต้นลดดอก', en: 'Reducing' },
];

const VERDICT_IVORY_META: Record<
  VerdictLevel,
  { textClass: string; barClass: string; Icon: typeof CheckCircle2 }
> = {
  safe: {
    textClass: 'text-emerald-800',
    barClass: 'bg-emerald-600',
    Icon: CheckCircle2,
  },
  caution: {
    textClass: 'text-amber-800',
    barClass: 'bg-amber-600',
    Icon: AlertTriangle,
  },
  tight: {
    textClass: 'text-rose-800',
    barClass: 'bg-rose-600',
    Icon: OctagonAlert,
  },
  unconfigured: {
    textClass: 'text-[#57564F]',
    barClass: 'bg-[#181816]/50',
    Icon: CircleHelp,
  },
};

export function SimulatorTab({
  lang,
  summary,
  livingExpense,
  safeDsrLimit,
  cautionDsrLimit,
  onAddSimulatedDebt,
  onSaveAsGoal,
  onNavigateToGoals,
}: SimulatorTabProps) {
  const isEn = lang === 'en';
  const monthlyIncome = summary.totalIncome;

  const [simName, setSimName] = useState('');
  const [simInputMode, setSimInputMode] = useState<'total' | 'monthly'>('total');
  const [simValueRaw, setSimValueRaw] = useState('');
  const [simMonthsRaw, setSimMonthsRaw] = useState('10');
  const [interestType, setInterestType] = useState<InterestType>('zero');
  const [interestRateRaw, setInterestRateRaw] = useState('12');
  const [customSavePace, setCustomSavePace] = useState<number | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [goalNotice, setGoalNotice] = useState('');

  const simRawNum = parseCurrencyInput(simValueRaw);
  const simMonths = Math.max(1, Math.min(360, Math.round(Number(simMonthsRaw) || 1)));
  const annualRate =
    interestType === 'zero' ? 0 : Math.max(0, Math.min(100, Number(interestRateRaw) || 0));

  const loanCalc =
    simInputMode === 'total'
      ? calculateLoan(simRawNum, annualRate, simMonths, interestType)
      : {
          principal: roundCurrency(simRawNum * simMonths),
          annualRate: 0,
          months: simMonths,
          interestType: 'zero' as InterestType,
          monthlyPayment: simRawNum,
          totalPayment: roundCurrency(simRawNum * simMonths),
          totalInterest: 0,
        };

  const cashPrice = simInputMode === 'total' ? simRawNum : roundCurrency(simRawNum * simMonths);
  const simMonthlyAmount = loanCalc.monthlyPayment;
  const simTotalAmount = loanCalc.totalPayment;
  const simTotalInterest = loanCalc.totalInterest;
  const hasSim = simMonthlyAmount > 0;

  const effectiveLiving =
    summary.headroomMode === 'live' ? summary.effectiveLivingExpense : livingExpense;
  const afterTotalDebt = roundCurrency(summary.totalDebt + simMonthlyAmount);
  const afterHeadroom = roundCurrency(monthlyIncome - effectiveLiving - afterTotalDebt);
  const afterDsr = monthlyIncome > 0 ? (afterTotalDebt / monthlyIncome) * 100 : 0;
  const afterVerdict = evaluateVerdict(
    monthlyIncome,
    afterTotalDebt,
    afterHeadroom,
    safeDsrLimit,
    cautionDsrLimit
  );

  const meta = VERDICT_IVORY_META[hasSim ? afterVerdict : summary.verdict];
  const VerdictIcon = meta.Icon;
  const copy = getVerdictCopy(
    hasSim ? afterVerdict : summary.verdict,
    lang,
    safeDsrLimit,
    cautionDsrLimit
  );

  const beforeDsrPct = Math.min(100, Math.max(0, summary.dsrPercent));
  const afterDsrPct = Math.min(100, Math.max(0, afterDsr));
  const maxSafeTotalForTerm = summary.safeExtraMonthly * simMonths;

  // Buy on Installment vs. Save & Buy Cash calculations
  const safeHeadroom = Math.max(0, Math.round(summary.headroom));
  const defaultSavePace =
    safeHeadroom > 0
      ? Math.max(500, Math.min(safeHeadroom, Math.round((safeHeadroom * 0.5) / 100) * 100))
      : Math.max(500, simMonthlyAmount);
  const monthlySavePace = Math.max(500, customSavePace ?? defaultSavePace);
  const maxSaveSlider = Math.max(30000, safeHeadroom, simMonthlyAmount * 2, monthlySavePace);
  const monthsToSaveCash = cashPrice > 0 ? Math.max(1, Math.ceil(cashPrice / monthlySavePace)) : 0;
  const cashReadyMonth = addMonths(summary.monthKey, Math.max(0, monthsToSaveCash - 1));
  const installmentEndMonth = addMonths(summary.monthKey, Math.max(0, simMonths - 1));

  const handleCommit = () => {
    if (simMonthlyAmount <= 0) return;
    const itemName = simName.trim() || (isEn ? 'New Installment' : 'หนี้ผ่อนใหม่');
    onAddSimulatedDebt({
      name: itemName,
      monthlyAmount: simMonthlyAmount,
      months: simMonths,
      principal: cashPrice,
      interestType: simInputMode === 'total' ? interestType : 'zero',
      interestRate: simInputMode === 'total' ? annualRate : 0,
    });
    setSavedNotice(
      isEn
        ? `Added "${itemName}" (${formatTHB(simMonthlyAmount)}/mo × ${simMonths} mos) to your ledger.`
        : `เพิ่ม “${itemName}” (${formatTHB(simMonthlyAmount)}/ด. × ${simMonths} งวด) เข้ารายการหนี้แล้ว`
    );
    setSimName('');
    setSimValueRaw('');
    window.setTimeout(() => setSavedNotice(''), 4500);
  };

  const handleCommitAsGoal = () => {
    if (cashPrice <= 0) return;
    const goalName = simName.trim() || (isEn ? 'Cash Purchase Goal' : 'เป้าหมายเก็บเงินซื้อสด');
    const targetDate = `${cashReadyMonth}-28`;
    onSaveAsGoal({
      name: goalName,
      targetAmount: cashPrice,
      targetDate,
      note: isEn
        ? `Save ${formatTHB(monthlySavePace)}/mo (~${monthsToSaveCash} mos) instead of financing`
        : `แผนออม ${formatTHB(monthlySavePace)}/ด. (~${monthsToSaveCash} เดือน) เพื่อซื้อสดไม่ก่อหนี้`,
    });
    setGoalNotice(
      isEn
        ? `Saved "${goalName}" (${formatTHB(cashPrice)}) to your Goals tab!`
        : `สร้างเป้าหมาย “${goalName}” (${formatTHB(cashPrice)}) ในแท็บเป้าหมายเรียบร้อยแล้ว`
    );
    window.setTimeout(() => setGoalNotice(''), 6000);
  };

  return (
    <div className="space-y-5 animate-panel-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Smoked Glass Simulator Inputs (7 cols) */}
        <section className="lg:col-span-7 glass-panel rounded-[28px] p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Test Before Adding New Debt' : 'ทดสอบก่อนเปิดหนี้ใหม่'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 mt-1">
                  {isEn
                    ? 'Simulate 0%, flat rate, or reducing balance installments against your Headroom.'
                    : 'กรอกราคาของ ดอกเบี้ย (0% / คงที่ / ลดต้นลดดอก) เพื่อดูผลกระทบต่อพื้นที่เหลือทันที'}
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-white/80 dark:bg-black/30 border border-slate-900/10 dark:border-white/10 rounded-full shrink-0">
                <button
                  type="button"
                  onClick={() => setSimInputMode('total')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    simInputMode === 'total'
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Cash Price' : 'ราคาเต็ม'}
                </button>
                <button
                  type="button"
                  onClick={() => setSimInputMode('monthly')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    simInputMode === 'monthly'
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Per Month' : 'ต่อเดือน'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                  {isEn ? 'Item you are considering (optional)' : 'รายการที่กำลังตัดสินใจ (ไม่บังคับ)'}
                </span>
                <input
                  type="text"
                  value={simName}
                  onChange={(e) => setSimName(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. MacBook Air, Motorcycle loan, Camera'
                      : 'เช่น iPad Air, ผ่อนมอเตอร์ไซค์, กล้องถ่ายรูป'
                  }
                  className="w-full px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <label className="block sm:col-span-7">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {simInputMode === 'total'
                      ? isEn
                        ? 'Principal / Price (THB)'
                        : 'ราคาสินค้า / เงินต้น (บาท)'
                      : isEn
                      ? 'Monthly Payment (THB)'
                      : 'ยอดผ่อนต่อเดือน (บาท)'}
                  </span>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-mono text-slate-500 dark:text-white/45 pointer-events-none">
                      ฿
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={simValueRaw}
                      onChange={(e) => setSimValueRaw(sanitizeDecimalInput(e.target.value))}
                      placeholder={
                        simInputMode === 'total'
                          ? isEn
                            ? 'e.g. 25000.00'
                            : 'เช่น 25000.00'
                          : isEn
                          ? 'e.g. 2500.00'
                          : 'เช่น 2500.00'
                      }
                      className="w-full pl-9 pr-4 py-3 text-lg font-mono tabular-nums font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
                    />
                  </div>
                </label>

                <label className="block sm:col-span-5">
                  <span className="block text-xs text-slate-600 dark:text-white/65 mb-1.5">
                    {isEn ? 'Installments' : 'จำนวนงวดผ่อน'}
                  </span>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={simMonthsRaw}
                      onChange={(e) =>
                        setSimMonthsRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                      }
                      className="w-full pl-4 pr-14 py-3 text-lg font-mono tabular-nums font-medium text-slate-900 dark:text-white bg-white/80 dark:bg-black/30 border border-slate-900/12 dark:border-white/12 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60 transition-colors"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-white/45 pointer-events-none">
                      {isEn ? 'mos' : 'เดือน'}
                    </span>
                  </div>
                </label>
              </div>

              {/* Interest Type & Rate Controls (for Cash Price mode) */}
              {simInputMode === 'total' && (
                <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-white/75">
                      {isEn ? 'Interest Calculation' : 'ประเภทดอกเบี้ย'}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {INTEREST_OPTIONS.map((opt) => {
                        const active = interestType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setInterestType(opt.value)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                              active
                                ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816]'
                                : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white border border-slate-900/10 dark:border-white/10'
                            }`}
                          >
                            {isEn ? opt.en : opt.th}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {interestType !== 'zero' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-slate-600 dark:text-white/60">
                        {interestType === 'flat'
                          ? isEn
                            ? 'Flat interest rate (% per year on full principal)'
                            : 'ดอกเบี้ยคงที่ (% ต่อปี คิดจากเงินต้นเต็ม)'
                          : isEn
                          ? 'Effective interest rate (% per year reducing balance)'
                          : 'ดอกเบี้ยลดต้นลดดอก (% ต่อปี คิดจากยอดคงเหลือ)'}
                      </span>
                      <div className="relative w-32 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          value={interestRateRaw}
                          onChange={(e) => setInterestRateRaw(e.target.value)}
                          className="w-full pl-3.5 pr-11 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-500 dark:text-white/50 pointer-events-none">
                          {isEn ? '%/yr' : '%/ปี'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Quick Term Capsule Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-xs text-slate-500 dark:text-white/55 mr-1">
                  {isEn ? 'Quick term:' : 'เลือกระยะผ่อน:'}
                </span>
                {PRESET_MONTHS.map((m) => {
                  const selected = simMonths === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSimMonthsRaw(String(m))}
                      className={`px-3.5 py-1.5 text-xs font-mono tabular-nums rounded-full border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC] font-medium'
                          : 'bg-white/60 dark:bg-white/[0.05] text-slate-700 dark:text-white/75 border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {m} {isEn ? 'm' : 'งวด'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-white/65">
              <span>
                {isEn
                  ? `Safe purchase limit (${simMonths} mos at 0%, DSR ≤ ${safeDsrLimit}%)`
                  : `วงเงินซื้อของที่ยังอยู่ในเกณฑ์ปลอดภัย (${simMonths} งวด 0%, เพดาน ${safeDsrLimit}%)`}
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-sky-700 dark:text-[#FAF8EC]">
                {monthlyIncome > 0
                  ? isEn
                    ? `Up to ~${formatTHB(maxSafeTotalForTerm)}`
                    : `สูงสุดประมาณ ${formatTHB(maxSafeTotalForTerm)}`
                  : isEn
                  ? 'Set income in Overview'
                  : 'ตั้งค่ารายได้ในแท็บภาพรวม'}
              </span>
            </div>

            {savedNotice && (
              <div className="text-xs font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 rounded-xl px-4 py-2.5">
                {savedNotice}
              </div>
            )}
          </div>
        </section>

        {/* Right: Signature Warm Ivory Impact Verdict Card (5 cols) */}
        <section className="lg:col-span-5 ivory-card rounded-[28px] p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2 text-xs text-[#57564F]">
              <span>
                {isEn ? 'Verdict' : 'ผลการประเมิน'} {formatThaiMonthShort(summary.monthKey, lang)}
              </span>
              <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                <VerdictIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {hasSim
                  ? afterVerdict === 'safe'
                    ? isEn
                      ? 'Affordable'
                      : 'รับไหว เปิดเพิ่มได้'
                    : afterVerdict === 'caution'
                    ? isEn
                      ? 'Getting tight'
                      : 'เริ่มตึงมือ ควรระวัง'
                    : afterVerdict === 'tight'
                    ? isEn
                      ? 'Over limit'
                      : 'ไม่แนะนำ เกินกำลัง'
                    : copy.label
                  : copy.label}
              </span>
            </div>

            <div>
              <div className="text-xs text-[#57564F]">
                {hasSim
                  ? isEn
                    ? 'Headroom after adding this debt'
                    : 'Headroom หลังเพิ่มหนี้ก้อนนี้'
                  : isEn
                  ? 'Current Headroom'
                  : 'Headroom ปัจจุบัน'}
              </div>
              <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                <span
                  className={`font-mono tabular-nums text-4xl sm:text-5xl font-semibold tracking-tight leading-none ${
                    hasSim && afterHeadroom < 0 ? 'text-rose-700' : 'text-[#181816]'
                  }`}
                >
                  {monthlyIncome > 0 ? (
                    <>
                      {(hasSim ? afterHeadroom : summary.headroom) < 0 ? '-' : ''}
                      {formatNumber(Math.abs(hasSim ? afterHeadroom : summary.headroom))}
                      <sup className="text-sm font-normal text-[#57564F] ml-0.5">฿</sup>
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <span className="text-sm text-[#57564F]">{isEn ? '/ mo' : '/ เดือน'}</span>
              </div>

              {hasSim && (
                <div className="mt-2.5 inline-flex items-center gap-2 text-xs text-[#57564F] font-mono tabular-nums">
                  <span>
                    {isEn ? 'Was' : 'เดิม'} {formatTHB(summary.headroom, true)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                  <span className="text-rose-700 font-medium">
                    -{formatTHB(simMonthlyAmount)}/{isEn ? 'mo' : 'ด.'}
                  </span>
                </div>
              )}
            </div>

            {/* DSR Gauge with User's Custom Ceilings */}
            <div className="space-y-3 pt-4 border-t border-[#181816]/12">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#57564F]">
                  {isEn ? 'Debt-to-Income Ratio (DSR)' : 'สัดส่วนหนี้ต่อรายได้ (DSR)'}
                </span>
                <span className="font-mono tabular-nums text-[#181816] font-medium">
                  {monthlyIncome > 0 ? (
                    hasSim ? (
                      <>
                        {summary.dsrPercent.toFixed(1)}% →{' '}
                        <span className={`font-semibold ${meta.textClass}`}>
                          {afterDsr.toFixed(1)}%
                        </span>
                      </>
                    ) : (
                      `${summary.dsrPercent.toFixed(1)}%`
                    )
                  ) : (
                    '—'
                  )}
                </span>
              </div>

              <div className="relative h-2.5 w-full bg-[#181816]/12 rounded-full overflow-hidden">
                <div
                  style={{ width: `${beforeDsrPct}%` }}
                  className="absolute inset-y-0 left-0 bg-[#181816]/45 rounded-l-full transition-all duration-200"
                />
                {hasSim && afterDsrPct > beforeDsrPct && (
                  <div
                    style={{
                      left: `${beforeDsrPct}%`,
                      width: `${Math.max(0, afterDsrPct - beforeDsrPct)}%`,
                    }}
                    className={`absolute inset-y-0 ${meta.barClass} rounded-r-full transition-all duration-200`}
                  />
                )}
                <div
                  style={{ left: `${safeDsrLimit}%` }}
                  className="absolute top-0 bottom-0 w-px bg-[#181816]/55"
                />
                <div
                  style={{ left: `${cautionDsrLimit}%` }}
                  className="absolute top-0 bottom-0 w-px bg-rose-700/65"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#57564F] tabular-nums">
                <span>
                  {isEn ? 'Safe' : 'ปลอดภัย'} {safeDsrLimit}%
                </span>
                <span>
                  {isEn ? 'Caution' : 'ตึงมือ'} {cautionDsrLimit}%
                </span>
              </div>
            </div>

            {hasSim && (
              <dl className="pt-4 border-t border-[#181816]/12 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[#57564F]">
                    {isEn ? 'Monthly installment' : 'ยอดผ่อนต่อเดือน'}
                  </dt>
                  <dd className="font-mono tabular-nums text-[#181816] font-semibold">
                    {formatTHB(simMonthlyAmount)} / {isEn ? 'mo' : 'เดือน'}
                  </dd>
                </div>
                {simInputMode === 'total' && (
                  <div className="flex items-center justify-between">
                    <dt className="text-[#57564F]">
                      {isEn ? 'Interest method' : 'วิธีคิดดอกเบี้ย'}
                    </dt>
                    <dd className="text-[#181816] font-medium">
                      {getInterestLabel(interestType, lang)}
                      {interestType !== 'zero' ? ` (${annualRate}%)` : ''}
                    </dd>
                  </div>
                )}
                {simTotalInterest > 0 && (
                  <div className="flex items-center justify-between">
                    <dt className="text-[#57564F]">
                      {isEn ? 'Total interest paid' : 'ดอกเบี้ยรวมตลอดสัญญา'}
                    </dt>
                    <dd className="font-mono tabular-nums text-amber-800 font-semibold">
                      +{formatTHB(simTotalInterest)}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <dt className="text-[#57564F]">
                    {isEn ? 'Total repayment' : 'ยอดจ่ายรวมทั้งหมด'}
                  </dt>
                  <dd className="font-mono tabular-nums text-[#181816]">
                    {formatTHB(simTotalAmount)} ({simMonths} {isEn ? 'mos' : 'งวด'})
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#57564F]">
                    {isEn ? 'New total monthly debt' : 'ภาระหนี้รวมต่อเดือนใหม่'}
                  </dt>
                  <dd className="font-mono tabular-nums text-[#181816]">
                    {formatTHB(afterTotalDebt)} / {isEn ? 'mo' : 'เดือน'}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <div className="mt-7 pt-5 border-t border-[#181816]/12">
            <button
              type="button"
              disabled={!hasSim}
              onClick={handleCommit}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#FAF8EC] bg-[#181816] rounded-full hover:bg-[#2B2A27] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {isEn ? 'Save as Real Installment' : 'บันทึกเป็นหนี้ผ่อนจริง'}
            </button>
          </div>
        </section>
      </div>

      {/* Buy on Installment vs. Save & Buy Cash Comparator */}
      <section className="glass-panel rounded-[28px] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Compare: Finance Now vs. Save & Buy Cash' : 'เทียบความคุ้ม: ซื้อผ่อนเลย vs เก็บเงินซื้อสด'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 mt-0.5">
              {isEn
                ? 'See how much interest you avoid and how quickly you can buy debt-free from your Headroom.'
                : 'เปรียบเทียบต้นทุนดอกเบี้ยและระยะเวลา หากเลือกออมจากพื้นที่เหลือเพื่อซื้อสดแทนการก่อหนี้'}
            </p>
          </div>

          {goalNotice && (
            <div className="inline-flex items-center gap-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 rounded-full px-4 py-1.5">
              <span>{goalNotice}</span>
              <button
                type="button"
                onClick={onNavigateToGoals}
                className="underline underline-offset-2 text-sky-700 dark:text-[#FAF8EC] cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'View Goals →' : 'ดูแท็บเป้าหมาย →'}
              </button>
            </div>
          )}
        </div>

        {!hasSim ? (
          <div className="py-6 border-t border-slate-900/10 dark:border-white/10 text-center text-xs sm:text-sm text-slate-500 dark:text-white/55">
            {isEn
              ? 'Enter an item price above to compare financing vs. saving up to buy cash.'
              : 'กรอกราคาสินค้าด้านบน เพื่อเปรียบเทียบความคุ้มค่าระหว่างการผ่อนกับการเก็บเงินซื้อสด'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pt-1">
            {/* Option A: Buy on Installment Today (Smoked Glass Sub-Card, 6 cols) */}
            <div className="lg:col-span-6 glass-subpanel rounded-[22px] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <CreditCard className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                    <span>{isEn ? 'Option A · Finance Today' : 'ทางเลือก A · ผ่อนซื้อเลยวันนี้'}</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-white/55 font-mono tabular-nums">
                    {simMonths} {isEn ? 'mos' : 'งวด'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-white/55">
                      {isEn ? 'Total Cost Paid' : 'ยอดจ่ายรวมจริง'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
                      {formatTHB(simTotalAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-white/55">
                      {isEn ? 'Extra Interest Cost' : 'ต้นทุนดอกเบี้ยเพิ่ม'}
                    </div>
                    <div
                      className={`mt-1 font-mono tabular-nums text-2xl font-semibold ${
                        simTotalInterest > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {simTotalInterest > 0 ? `+${formatTHB(simTotalInterest)}` : '฿0'}
                    </div>
                  </div>
                </div>

                <dl className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-white/55">{isEn ? 'Get item' : 'ได้ของเมื่อไหร่'}</dt>
                    <dd className="text-slate-900 dark:text-white font-medium">{isEn ? 'Immediately' : 'ได้ของทันที'}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-white/55">{isEn ? 'Monthly obligation' : 'ภาระผูกพันต่อเดือน'}</dt>
                    <dd className="font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatTHB(simMonthlyAmount)}/{isEn ? 'mo' : 'ด.'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-white/55">{isEn ? 'Finished paying' : 'ผ่อนหมดเดือน'}</dt>
                    <dd className="font-mono tabular-nums text-slate-700 dark:text-white/80">
                      {formatThaiMonthShort(installmentEndMonth, lang)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="text-xs text-slate-500 dark:text-white/55 pt-3 border-t border-slate-900/10 dark:border-white/10">
                {afterVerdict === 'tight'
                  ? isEn
                    ? 'Warning: Financing pushes your budget past your safety ceiling.'
                    : 'ข้อควรระวัง: การผ่อนก้อนนี้ทำให้ภาระหนี้เกินเพดานที่ตั้งไว้'
                  : isEn
                  ? `Headroom drops to ${formatTHB(afterHeadroom)}/mo during the installment term.`
                  : `พื้นที่เหลือจะลดลงเหลือ ${formatTHB(afterHeadroom)}/ด. ตลอดระยะผ่อน`}
              </div>
            </div>

            {/* Option B: Save & Buy Cash (Signature Warm Ivory Highlight, 6 cols) */}
            <div className="lg:col-span-6 ivory-card rounded-[22px] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#181816]">
                    <PiggyBank className="w-4 h-4 text-[#181816]" aria-hidden="true" />
                    <span>{isEn ? 'Option B · Save & Buy Cash' : 'ทางเลือก B · เก็บเงินซื้อสด'}</span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-800 font-mono tabular-nums">
                    {simTotalInterest > 0
                      ? isEn
                        ? `Save ${formatTHB(simTotalInterest)} int.`
                        : `ประหยัดดอก ${formatTHB(simTotalInterest)}`
                      : isEn
                      ? 'Zero debt'
                      : 'ไม่ก่อหนี้เพิ่ม'}
                  </span>
                </div>

                {/* Adjustable Monthly Savings Pace */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#57564F]">
                      {isEn ? 'Monthly savings pace' : 'ตั้งเป้าเก็บเดือนละ'}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#181816]">
                      {formatTHB(monthlySavePace)} / {isEn ? 'mo' : 'เดือน'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={maxSaveSlider}
                    step={500}
                    value={Math.min(maxSaveSlider, monthlySavePace)}
                    onChange={(e) => setCustomSavePace(Number(e.target.value))}
                    aria-label={isEn ? 'Monthly savings amount' : 'จำนวนเงินเก็บต่อเดือน'}
                    className="w-full accent-[#181816] cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setCustomSavePace(Math.max(500, simMonthlyAmount))}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-full border border-[#181816]/20 text-[#181816] hover:bg-[#181816]/10 transition-colors cursor-pointer"
                    >
                      {isEn ? 'Match installment' : 'เก็บเท่าค่างวด'}
                    </button>
                    {safeHeadroom >= 1000 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomSavePace(
                              Math.max(500, Math.round((safeHeadroom * 0.5) / 100) * 100)
                            )
                          }
                          className="px-2.5 py-1 text-[11px] font-medium rounded-full border border-[#181816]/20 text-[#181816] hover:bg-[#181816]/10 transition-colors cursor-pointer"
                        >
                          50% Headroom
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomSavePace(
                              Math.max(500, Math.round((safeHeadroom * 0.75) / 100) * 100)
                            )
                          }
                          className="px-2.5 py-1 text-[11px] font-medium rounded-full border border-[#181816]/20 text-[#181816] hover:bg-[#181816]/10 transition-colors cursor-pointer"
                        >
                          75% Headroom
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#181816]/12">
                  <div>
                    <div className="text-[11px] text-[#57564F]">
                      {isEn ? 'Cash Price' : 'จ่ายจริงราคาสด'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#181816]">
                      {formatTHB(cashPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#57564F]">
                      {isEn ? 'Ready to Buy In' : 'เก็บครบพร้อมซื้อใน'}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-emerald-800">
                      {monthsToSaveCash}
                      <span className="text-xs font-sans font-normal text-[#57564F] ml-1">
                        {isEn ? 'mos' : 'เดือน'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#57564F]">
                      {formatThaiMonthShort(cashReadyMonth, lang)}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCommitAsGoal}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-[#FAF8EC] bg-[#181816] hover:bg-[#2B2A27] rounded-full transition-colors cursor-pointer"
              >
                <Target className="w-4 h-4" aria-hidden="true" />
                {isEn ? 'Save as Savings Goal Instead' : 'เปลี่ยนเป็นเป้าหมายเก็บเงินแทน'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
