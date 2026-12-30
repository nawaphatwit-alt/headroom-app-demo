import { useMemo, useState } from 'react';
import { Flame, Plus, Snowflake, Sparkles, TrendingDown } from 'lucide-react';
import { AppLanguage, DebtCategory, DebtItem } from '../types/debt';
import {
  formatNumber,
  formatTHB,
  formatThaiMonthShort,
  getInterestLabel,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/debtMath';
import {
  PayoffCurvePoint,
  PayoffStrategy,
  simulateDebtPayoff,
} from '../utils/payoffOptimizer';

interface PayoffOptimizerPanelProps {
  lang: AppLanguage;
  items: DebtItem[];
  activeMonth: string;
  monthlyHeadroom: number;
  onOpenAddDebt: (defaultCategory?: DebtCategory) => void;
}

function buildPolylinePath(
  points: PayoffCurvePoint[],
  maxMonths: number,
  maxBalance: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): string {
  if (points.length === 0) return '';
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const safeMaxM = Math.max(1, maxMonths);
  const safeMaxB = Math.max(1, maxBalance);

  return points
    .map((pt, idx) => {
      const x = padX + (pt.monthIndex / safeMaxM) * innerW;
      const y = padY + innerH - (pt.remainingTotal / safeMaxB) * innerH;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function PayoffOptimizerPanel({
  lang,
  items,
  activeMonth,
  monthlyHeadroom,
  onOpenAddDebt,
}: PayoffOptimizerPanelProps) {
  const isEn = lang === 'en';
  const safeHeadroom = Math.max(0, Math.round(monthlyHeadroom));
  const defaultExtra =
    safeHeadroom > 0 ? Math.min(20000, Math.round((safeHeadroom * 0.5) / 100) * 100) : 2000;

  const [extraRaw, setExtraRaw] = useState<string>(String(defaultExtra));
  const [selectedStrategy, setSelectedStrategy] = useState<PayoffStrategy>('avalanche');

  const extraMonthly = parseCurrencyInput(extraRaw);
  const sliderMax = Math.max(20000, safeHeadroom, extraMonthly);

  const comparison = useMemo(
    () => simulateDebtPayoff(items, activeMonth, extraMonthly),
    [items, activeMonth, extraMonthly]
  );

  const activeResult =
    selectedStrategy === 'snowball' ? comparison.snowball : comparison.avalanche;

  if (!comparison.hasInstallments) {
    return (
      <section className="glass-panel rounded-[28px] p-10 text-center space-y-4 animate-panel-enter">
        <div className="w-12 h-12 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] mx-auto flex items-center justify-center">
          <TrendingDown className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {isEn ? 'No Active Installments to Optimize' : 'ยังไม่มีหนี้ผ่อนสำหรับวางแผนโปะไว'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60 max-w-md mx-auto leading-relaxed">
            {isEn
              ? 'Add your installment debts (with interest rates if applicable) to compare Snowball vs. Avalanche payoff plans.'
              : 'เพิ่มรายการหนี้ผ่อนของคุณ (พร้อมระบุอัตราดอกเบี้ยถ้ามี) เพื่อเปรียบเทียบแผนปิดหนี้ไวแบบ Snowball และ Avalanche'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenAddDebt('installment')}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] rounded-full hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {isEn ? 'Add Installment Debt' : 'เพิ่มรายการหนี้ผ่อน'}
        </button>
      </section>
    );
  }

  // SVG balance curve dimensions
  const svgW = 640;
  const svgH = 180;
  const padX = 14;
  const padY = 14;
  const maxMonths = Math.max(comparison.baseline.totalMonths, activeResult.totalMonths, 1);
  const maxBalance = Math.max(comparison.totalRemainingBalance, 1);

  const baselinePath = buildPolylinePath(
    comparison.baseline.monthlyCurve,
    maxMonths,
    maxBalance,
    svgW,
    svgH,
    padX,
    padY
  );
  const activePath = buildPolylinePath(
    activeResult.monthlyCurve,
    maxMonths,
    maxBalance,
    svgW,
    svgH,
    padX,
    padY
  );

  const headroomPresets =
    safeHeadroom > 0
      ? [
          { label: '0', value: 0 },
          { label: '25%', value: Math.round((safeHeadroom * 0.25) / 100) * 100 },
          { label: '50%', value: Math.round((safeHeadroom * 0.5) / 100) * 100 },
          { label: '75%', value: Math.round((safeHeadroom * 0.75) / 100) * 100 },
        ]
      : [
          { label: '0', value: 0 },
          { label: '+1,000', value: 1000 },
          { label: '+3,000', value: 3000 },
          { label: '+5,000', value: 5000 },
        ];

  const strategyCards: {
    id: PayoffStrategy;
    title: string;
    subtitle: string;
    Icon: typeof Snowflake;
    result: typeof comparison.snowball;
  }[] = [
    {
      id: 'snowball',
      title: isEn ? 'Debt Snowball' : 'แบบ Snowball (ปิดก้อนเล็กก่อน)',
      subtitle: isEn
        ? 'Smallest balance first for rapid cashflow wins'
        : 'เร่งปิดหนี้ก้อนเล็กสุดก่อนเพื่อลดจำนวนบิลและสร้างกำลังใจ',
      Icon: Snowflake,
      result: comparison.snowball,
    },
    {
      id: 'avalanche',
      title: isEn ? 'Debt Avalanche' : 'แบบ Avalanche (ปิดดอกแพงก่อน)',
      subtitle: isEn
        ? 'Highest interest rate first to minimize total interest'
        : 'เร่งปิดหนี้ดอกเบี้ยสูงสุดก่อนเพื่อประหยัดดอกเบี้ยมากที่สุด',
      Icon: Flame,
      result: comparison.avalanche,
    },
  ];

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Control Panel: Extra Monthly Payoff Budget */}
      <section className="glass-panel rounded-[28px] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Accelerate Debt Payoff' : 'จำลองการโปะหนี้เพิ่มต่อเดือน'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/60">
              {isEn
                ? 'When each debt finishes, its monthly payment rolls automatically into the next target debt.'
                : 'เมื่อปิดหนี้แต่ละก้อนจบ ยอดผ่อนเดิมจะถูกทบไปโปะก้อนถัดไปโดยอัตโนมัติ (Rollover)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-44">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 dark:text-white/50 pointer-events-none">
                +฿
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={extraRaw}
                onChange={(e) => setExtraRaw(sanitizeDecimalInput(e.target.value))}
                placeholder="0.00"
                aria-label={isEn ? 'Extra monthly payoff' : 'ยอดโปะเพิ่มต่อเดือน'}
                className="w-full pl-9 pr-12 py-2.5 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-white/50 pointer-events-none">
                /{isEn ? 'mo' : 'ด.'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {headroomPresets.map((preset) => {
                const active = extraMonthly === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setExtraRaw(String(preset.value))}
                    className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-full border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] border-sky-600 dark:border-[#FAF8EC] font-semibold'
                        : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-white/75 border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-sky-500/12 dark:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {safeHeadroom > 0 && preset.value > 0
                      ? `${preset.label} (${formatTHB(preset.value)})`
                      : preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={100}
            value={Math.min(sliderMax, extraMonthly)}
            onChange={(e) => setExtraRaw(e.target.value)}
            aria-label={isEn ? 'Extra payoff slider' : 'สไลเดอร์ยอดโปะเพิ่มต่อเดือน'}
            className="w-full accent-sky-600 dark:accent-[#FAF8EC] cursor-pointer"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-white/55 font-mono tabular-nums">
            <span>
              {isEn ? 'Current monthly minimums:' : 'ค่างวดรวมปัจจุบัน:'}{' '}
              <strong className="text-slate-900 dark:text-white">{formatTHB(comparison.totalMinimumMonthly)}</strong>
            </span>
            <span>
              {isEn ? 'New total debt budget:' : 'งบปลดหนี้รวมใหม่:'}{' '}
              <strong className="text-sky-700 dark:text-[#FAF8EC]">
                {formatTHB(comparison.totalMinimumMonthly + extraMonthly)}/{isEn ? 'mo' : 'ด.'}
              </strong>
              {safeHeadroom > 0 && (
                <span className="text-slate-500 dark:text-white/45 ml-2">
                  ({isEn ? 'Headroom' : 'พื้นที่เหลือ'} {formatTHB(safeHeadroom)})
                </span>
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Side-by-Side Strategy Comparison Cards (Snowball vs Avalanche) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {strategyCards.map(({ id, title, subtitle, Icon, result }) => {
          const isSelected = selectedStrategy === id;
          const isRec = comparison.recommended === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedStrategy(id)}
              className={`text-left rounded-[28px] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-150 card-lift cursor-pointer ${
                isSelected ? 'ivory-card' : 'glass-panel text-slate-900 dark:text-white'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#181816] text-[#FAF8EC]'
                          : 'bg-slate-900/[0.08] dark:bg-white/12 text-sky-700 dark:text-[#FAF8EC]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3
                        className={`text-base font-semibold truncate ${
                          isSelected ? 'text-[#181816]' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {title}
                      </h3>
                      <p
                        className={`text-xs mt-0.5 ${
                          isSelected ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                        }`}
                      >
                        {subtitle}
                      </p>
                    </div>
                  </div>

                  {isRec && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                        isSelected ? 'text-emerald-800' : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {isEn ? 'Recommended' : 'แนะนำ'}
                    </span>
                  )}
                </div>

                {/* Primary Outcome Metrics */}
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div>
                    <div
                      className={`text-[11px] ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {isEn ? 'Debt-Free In' : 'หมดหนี้ใน'}
                    </div>
                    <div
                      className={`mt-1 font-mono tabular-nums text-2xl font-semibold leading-none ${
                        isSelected ? 'text-[#181816]' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {result.totalMonths}
                      <span
                        className={`text-xs font-sans font-normal ml-1 ${
                          isSelected ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                        }`}
                      >
                        {isEn ? 'mos' : 'เดือน'}
                      </span>
                    </div>
                    <div
                      className={`mt-1 text-[11px] ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {formatThaiMonthShort(result.debtFreeMonth, lang)}
                    </div>
                  </div>

                  <div>
                    <div
                      className={`text-[11px] ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {isEn ? 'Time Saved' : 'เร็วขึ้น'}
                    </div>
                    <div
                      className={`mt-1 font-mono tabular-nums text-2xl font-semibold leading-none ${
                        result.monthsSaved > 0
                          ? isSelected
                            ? 'text-emerald-800'
                            : 'text-emerald-700 dark:text-emerald-300'
                          : isSelected
                          ? 'text-[#181816]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {result.monthsSaved > 0 ? `-${result.monthsSaved}` : '0'}
                      <span
                        className={`text-xs font-sans font-normal ml-1 ${
                          isSelected ? 'text-[#57564F]' : 'text-slate-600 dark:text-white/60'
                        }`}
                      >
                        {isEn ? 'mos' : 'ด.'}
                      </span>
                    </div>
                    <div
                      className={`mt-1 text-[11px] font-mono tabular-nums ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {isEn ? 'vs' : 'จาก'} {comparison.baseline.totalMonths}{' '}
                      {isEn ? 'mos' : 'ด.'}
                    </div>
                  </div>

                  <div>
                    <div
                      className={`text-[11px] ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {isEn ? 'Est. Int. Saved' : 'ประหยัดดอกเบี้ย'}
                    </div>
                    <div
                      className={`mt-1 font-mono tabular-nums text-2xl font-semibold leading-none ${
                        result.interestSaved > 0
                          ? isSelected
                            ? 'text-emerald-800'
                            : 'text-emerald-700 dark:text-emerald-300'
                          : isSelected
                          ? 'text-[#181816]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatNumber(result.interestSaved)}
                      <sup className="text-xs font-normal ml-0.5">฿</sup>
                    </div>
                    <div
                      className={`mt-1 text-[11px] font-mono tabular-nums ${
                        isSelected ? 'text-[#57564F]' : 'text-slate-500 dark:text-white/55'
                      }`}
                    >
                      {isEn ? 'Rem. int.' : 'ดอกเบี้ย'} {formatTHB(result.totalInterestPaid)}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`pt-3 border-t flex items-center justify-between text-xs ${
                  isSelected
                    ? 'border-[#181816]/12 text-[#181816] font-medium'
                    : 'border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-white/60'
                }`}
              >
                <span>
                  {isSelected
                    ? isEn
                      ? 'Showing payoff roadmap below'
                      : 'กำลังแสดงลำดับการโปะด้านล่าง'
                    : isEn
                    ? 'Click to inspect roadmap'
                    : 'คลิกเพื่อดูลำดับการโปะของแผนนี้'}
                </span>
                <span className="font-mono tabular-nums">
                  {isEn ? 'First target:' : 'เป้าหมายแรก:'}{' '}
                  <strong>{result.payoffOrder[0]?.name ?? '—'}</strong>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Balance Paydown Curve + Ordered Payoff Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: SVG Balance Paydown Curve (5 cols) */}
        <section className="lg:col-span-5 glass-panel rounded-[28px] p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Remaining Debt Curve' : 'กราฟยอดหนี้คงเหลือจนหมดหนี้'}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-600 dark:bg-[#FAF8EC] inline-block" aria-hidden="true" />
                {selectedStrategy === 'snowball' ? 'Snowball' : 'Avalanche'} (
                {activeResult.totalMonths} {isEn ? 'mos' : 'ด.'})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 border-t border-dashed border-slate-900/35 dark:border-white/50 inline-block"
                  aria-hidden="true"
                />
                {isEn ? 'Current pace' : 'จ่ายตามแผนเดิม'} ({comparison.baseline.totalMonths}{' '}
                {isEn ? 'mos' : 'ด.'})
              </span>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-44"
              role="img"
              aria-label={isEn ? 'Debt balance paydown curve' : 'กราฟเปรียบเทียบยอดหนี้คงเหลือ'}
            >
              {/* Subtle horizontal guides */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padY + (svgH - padY * 2) * frac;
                return (
                  <line
                    key={frac}
                    x1={padX}
                    y1={y}
                    x2={svgW - padX}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Baseline dashed curve */}
              <path
                d={baselinePath}
                fill="none"
                stroke="var(--chart-crosshair)"
                strokeWidth="2"
                strokeDasharray="6 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Active strategy Warm Ivory curve */}
              <path
                d={activePath}
                fill="none"
                stroke="var(--chart-accent)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between text-xs text-slate-600 dark:text-white/60 font-mono tabular-nums">
            <span>
              {isEn ? 'Start:' : 'เริ่มต้น:'} {formatTHB(comparison.totalRemainingBalance)}
            </span>
            <span className="text-emerald-700 dark:text-emerald-300">
              {isEn ? '฿0 by' : 'เหลือ ฿0 เดือน'} {formatThaiMonthShort(activeResult.debtFreeMonth, lang)}
            </span>
          </div>
        </section>

        {/* Right: Ordered Payoff Roadmap Table (7 cols) */}
        <section className="lg:col-span-7 glass-panel rounded-[28px] overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {selectedStrategy === 'snowball'
                  ? isEn
                    ? 'Snowball Payoff Sequence'
                    : 'ลำดับการโปะแบบ Snowball'
                  : isEn
                  ? 'Avalanche Payoff Sequence'
                  : 'ลำดับการโปะแบบ Avalanche'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-white/55 mt-0.5">
                {isEn
                  ? 'Pay minimums on all debts, then channel extra + freed cash into #1 until closed.'
                  : 'จ่ายขั้นต่ำทุกก้อน แล้วทุ่มเงินโปะ + ค่างวดที่ปลดแล้วไปปิดอันดับที่ 1 ตามลำดับ'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-white/10 text-xs text-slate-500 dark:text-white/55 bg-white/60 dark:bg-black/20">
                  <th className="py-3 pl-6 pr-3 font-medium">#</th>
                  <th className="py-3 px-3 font-medium">{isEn ? 'Debt' : 'รายการหนี้'}</th>
                  <th className="py-3 px-3 font-medium text-right">
                    {isEn ? 'Balance' : 'ยอดคงเหลือ'}
                  </th>
                  <th className="py-3 px-3 font-medium text-right">
                    {isEn ? 'Rate' : 'ดอกเบี้ย'}
                  </th>
                  <th className="py-3 pl-3 pr-6 font-medium text-right">
                    {isEn ? 'Paid Off' : 'ปิดจบเดือน'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] text-sm">
                {activeResult.payoffOrder.map((m) => (
                  <tr key={m.id} className="hover:bg-white/75 dark:hover:bg-white/[0.04] transition-colors">
                    <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-xs text-sky-700 dark:text-[#FAF8EC] font-semibold">
                      0{m.orderIndex}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-slate-900 dark:text-white">{m.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-white/50 font-mono tabular-nums">
                        {formatTHB(m.monthlyPayment)}/{isEn ? 'mo' : 'ด.'} ·{' '}
                        {getInterestLabel(m.interestType, lang)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-white/85">
                      {formatTHB(m.startingBalance)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-white/70">
                      {m.annualRate > 0 ? `${m.annualRate}%` : '0%'}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {formatThaiMonthShort(m.paidOffMonthKey, lang)}
                      </div>
                      {m.monthsFaster > 0 ? (
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                          {isEn ? `${m.monthsFaster} mos faster` : `เร็วขึ้น ${m.monthsFaster} ด.`}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 dark:text-white/45">
                          {isEn ? 'On schedule' : 'ตามกำหนด'}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
