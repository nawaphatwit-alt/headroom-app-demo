import { useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, TrendingUp } from 'lucide-react';
import { AppLanguage, MonthSummary } from '../types/debt';
import { formatNumber, formatTHB, formatThaiMonthShort } from '../utils/debtMath';
import { AnimatedNumber, SpotlightPanel } from './FintechPrimitives';

type ChartMode = 'cashflow' | 'dsr';

interface FintechAnalyticsChartProps {
  lang: AppLanguage;
  activeMonth: string;
  summaries: MonthSummary[];
  safeDsrLimit: number;
  cautionDsrLimit: number;
  onSelectMonth: (monthKey: string) => void;
  onOpenTimeline: () => void;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function FintechAnalyticsChart({
  lang,
  activeMonth,
  summaries,
  safeDsrLimit,
  cautionDsrLimit,
  onSelectMonth,
  onOpenTimeline,
}: FintechAnalyticsChartProps) {
  const isEn = lang === 'en';
  const [mode, setMode] = useState<ChartMode>('cashflow');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const activeIdx = useMemo(() => {
    const idx = summaries.findIndex((s) => s.monthKey === activeMonth);
    return idx >= 0 ? idx : 0;
  }, [summaries, activeMonth]);

  const focusedIdx = hoveredIndex !== null ? hoveredIndex : activeIdx;
  const focused = summaries[focusedIdx] ?? summaries[0];

  const stats = useMemo(() => {
    const total6MoDebt = summaries.reduce((s, m) => s + m.totalDebt, 0);
    const avgDebt = summaries.length > 0 ? Math.round(total6MoDebt / summaries.length) : 0;
    const firstDebt = summaries[0]?.totalDebt ?? 0;
    const lastDebt = summaries[summaries.length - 1]?.totalDebt ?? 0;
    const debtDelta = lastDebt - firstDebt;
    const peakDsr = summaries.reduce((max, m) => Math.max(max, m.dsrPercent), 0);
    return { total6MoDebt, avgDebt, debtDelta, peakDsr };
  }, [summaries]);

  // SVG Coordinate System
  const viewW = 720;
  const viewH = 228;
  const padL = 50;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;
  const count = Math.max(1, summaries.length);
  const slotW = plotW / count;

  // Cashflow Y scale
  const maxCash = useMemo(() => {
    const rawMax = summaries.reduce(
      (max, m) => Math.max(max, m.totalDebt, Math.max(0, m.headroom)),
      1000
    );
    // Round up to a clean step
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    return Math.ceil((rawMax * 1.15) / (magnitude / 2)) * (magnitude / 2);
  }, [summaries]);

  // DSR Y scale
  const maxDsr = useMemo(() => {
    const rawMax = Math.max(
      cautionDsrLimit + 15,
      safeDsrLimit + 25,
      ...summaries.map((m) => m.dsrPercent),
      60
    );
    return Math.min(100, Math.ceil(rawMax / 10) * 10);
  }, [summaries, safeDsrLimit, cautionDsrLimit]);

  const cashToY = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(maxCash, val)) / maxCash) * plotH;

  const dsrToY = (pct: number) =>
    padT + plotH - (Math.max(0, Math.min(maxDsr, pct)) / maxDsr) * plotH;

  const headroomPoints = useMemo(
    () =>
      summaries.map((m, i) => ({
        x: padL + slotW * (i + 0.5),
        y: cashToY(Math.max(0, m.headroom)),
      })),
    [summaries, slotW, maxCash]
  );

  const dsrPoints = useMemo(
    () =>
      summaries.map((m, i) => ({
        x: padL + slotW * (i + 0.5),
        y: dsrToY(m.dsrPercent),
      })),
    [summaries, slotW, maxDsr]
  );

  const headroomPath = useMemo(() => buildSmoothPath(headroomPoints), [headroomPoints]);
  const headroomArea = useMemo(() => {
    if (headroomPoints.length < 2) return '';
    const first = headroomPoints[0];
    const last = headroomPoints[headroomPoints.length - 1];
    const baseline = padT + plotH;
    return `${headroomPath} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
  }, [headroomPath, headroomPoints, padT, plotH]);

  const dsrPath = useMemo(() => buildSmoothPath(dsrPoints), [dsrPoints]);
  const dsrArea = useMemo(() => {
    if (dsrPoints.length < 2) return '';
    const first = dsrPoints[0];
    const last = dsrPoints[dsrPoints.length - 1];
    const baseline = padT + plotH;
    return `${dsrPath} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
  }, [dsrPath, dsrPoints, padT, plotH]);

  const yTicks = useMemo(() => {
    if (mode === 'cashflow') {
      return [0, 0.33, 0.66, 1].map((r) => {
        const val = Math.round(maxCash * r);
        return {
          y: cashToY(val),
          label: val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val),
        };
      });
    }
    return [0, 0.33, 0.66, 1].map((r) => {
      const val = Math.round(maxDsr * r);
      return {
        y: dsrToY(val),
        label: `${val}%`,
      };
    });
  }, [mode, maxCash, maxDsr]);

  const safeLineY = dsrToY(safeDsrLimit);

  if (!focused) return null;

  return (
    <SpotlightPanel className="rounded-2xl p-5 sm:p-6 space-y-5 h-full flex flex-col justify-between animate-stagger-2">
      {/* Header Row: Title · Mode Switcher · Live Inspect Readout */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-white/55">
            {mode === 'cashflow' ? (
              <BarChart3 className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
            ) : (
              <TrendingUp className="w-3.5 h-3.5 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
            )}
            <span>
              {isEn ? '6-Month Financial Trajectory' : 'วิเคราะห์กระแสเงินสดและภาระหนี้ 6 เดือน'}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              {formatThaiMonthShort(focused.monthKey, lang)}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
              <span className="text-slate-600 dark:text-white/75">
                {isEn ? 'Debt' : 'หนี้'}{' '}
                <AnimatedNumber
                  value={focused.totalDebt}
                  formatter={(v) => formatTHB(Math.round(v))}
                  className="text-slate-900 dark:text-white font-semibold sensitive-value"
                />
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/25">
                ·
              </span>
              <span className="text-slate-600 dark:text-white/75">
                {isEn ? 'Headroom' : 'เหลือใช้'}{' '}
                <AnimatedNumber
                  value={focused.headroom}
                  formatter={(v) => formatTHB(Math.round(v), true)}
                  className={`sensitive-value ${
                    focused.headroom < 0
                      ? 'text-rose-700 dark:text-rose-300 font-semibold'
                      : 'text-emerald-700 dark:text-emerald-300 font-semibold'
                  }`}
                />
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/25">
                ·
              </span>
              <span className="text-slate-600 dark:text-white/75">
                DSR{' '}
                <span
                  className={`font-semibold ${
                    focused.verdict === 'tight'
                      ? 'text-rose-700 dark:text-rose-300'
                      : focused.verdict === 'caution'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-sky-700 dark:text-[#FAF8EC]'
                  }`}
                >
                  {focused.totalIncome > 0 ? `${Math.round(focused.dsrPercent)}%` : '—'}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Mode Segmented Control + Full Timeline Link */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.06] dark:bg-black/30 border border-slate-900/10 dark:border-white/10"
            role="tablist"
            aria-label={isEn ? 'Analytics chart metric' : 'เลือกรูปแบบกราฟวิเคราะห์'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'cashflow'}
              onClick={() => setMode('cashflow')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'cashflow'
                  ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#181816] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-white/65 dark:hover:text-white'
              }`}
            >
              {isEn ? 'Debt vs Headroom' : 'หนี้ vs เหลือใช้'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'dsr'}
              onClick={() => setMode('dsr')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'dsr'
                  ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#181816] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-white/65 dark:hover:text-white'
              }`}
            >
              {isEn ? 'DSR Trend %' : 'แนวโน้ม DSR %'}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenTimeline}
            className="w-8 h-8 rounded-full bg-white/70 hover:bg-white border border-slate-900/10 text-slate-700 hover:text-slate-950 dark:bg-white/[0.08] dark:hover:bg-slate-900/12 dark:hover:bg-white/[0.16] dark:border-white/12 dark:text-white/80 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            title={isEn ? 'Open 12-month timeline' : 'ดูไทม์ไลน์ 12 เดือน'}
            aria-label={isEn ? 'Open 12-month timeline' : 'ดูไทม์ไลน์ 12 เดือน'}
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full h-[210px] sm:h-[228px] overflow-visible select-none"
          onMouseLeave={() => setHoveredIndex(null)}
          role="img"
          aria-label={
            isEn
              ? '6-month financial cashflow and debt ratio chart'
              : 'กราฟแนวโน้มภาระหนี้และเงินเหลือใช้ 6 เดือน'
          }
        >
          <defs>
            <linearGradient id="headroomAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-emerald)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--chart-emerald)" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="dsrAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="debtBarActive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-bar-active)" stopOpacity="0.94" />
              <stop offset="100%" stopColor="var(--chart-bar-active)" stopOpacity="0.56" />
            </linearGradient>
            <linearGradient id="debtBarIdle" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-bar-idle)" stopOpacity="0.30" />
              <stop offset="100%" stopColor="var(--chart-bar-idle)" stopOpacity="0.12" />
            </linearGradient>
          </defs>

          {/* Horizontal Hairline Gridlines & Y-Axis Labels */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                x2={viewW - padR}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--chart-grid)"
                strokeDasharray={idx === 0 ? undefined : '3 4'}
              />
              <text
                x={padL - 10}
                y={tick.y + 3.5}
                textAnchor="end"
                className="fill-slate-500 dark:fill-white/45 font-mono text-[10px]"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Active / Hovered Vertical Crosshair Guide */}
          <line
            x1={padL + slotW * (focusedIdx + 0.5)}
            x2={padL + slotW * (focusedIdx + 0.5)}
            y1={padT - 4}
            y2={padT + plotH}
            stroke="var(--chart-crosshair)"
            strokeWidth="1"
            strokeDasharray="2 3"
          />

          {mode === 'cashflow' ? (
            <>
              {/* Smooth Emerald Area + Spline for Headroom */}
              {headroomArea && <path d={headroomArea} fill="url(#headroomAreaGrad)" />}

              {/* Monthly Debt Rounded Bars */}
              {summaries.map((m, idx) => {
                const barW = Math.min(34, slotW * 0.38);
                const cx = padL + slotW * (idx + 0.5);
                const topY = cashToY(m.totalDebt);
                const barH = Math.max(4, padT + plotH - topY);
                const isFocused = idx === focusedIdx;
                const isSelectedMonth = m.monthKey === activeMonth;

                return (
                  <rect
                    key={m.monthKey}
                    x={cx - barW / 2}
                    y={topY}
                    width={barW}
                    height={barH}
                    rx={8}
                    fill={
                      isFocused || isSelectedMonth
                        ? 'url(#debtBarActive)'
                        : 'url(#debtBarIdle)'
                    }
                    className="animate-bar-rise transition-opacity duration-150"
                    style={{
                      animationDelay: `${idx * 35}ms`,
                      opacity: hoveredIndex !== null && !isFocused ? 0.5 : 1,
                    }}
                  />
                );
              })}

              {/* Headroom Trend Curve */}
              {headroomPath && (
                <path
                  key={`cash-line-${summaries[0]?.monthKey}`}
                  d={headroomPath}
                  fill="none"
                  stroke="var(--chart-emerald)"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  className="animate-chart-line"
                />
              )}

              {/* Data Nodes along Headroom Spline */}
              {headroomPoints.map((pt, idx) => {
                const isFocused = idx === focusedIdx;
                return (
                  <g key={summaries[idx].monthKey}>
                    {isFocused && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={9}
                        fill="var(--chart-emerald)"
                        fillOpacity="0.2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 4.5 : 3}
                      fill={isFocused ? 'var(--chart-emerald)' : 'var(--chart-node-bg)'}
                      stroke="var(--chart-emerald)"
                      strokeWidth="2"
                      className="transition-all duration-150"
                    />
                  </g>
                );
              })}
            </>
          ) : (
            <>
              {/* Safe DSR Threshold Reference Line */}
              <line
                x1={padL}
                x2={viewW - padR}
                y1={safeLineY}
                y2={safeLineY}
                stroke="var(--chart-emerald)"
                strokeOpacity="0.55"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <text
                x={viewW - padR}
                y={safeLineY - 6}
                textAnchor="end"
                className="fill-emerald-700 dark:fill-emerald-300/85 font-mono text-[10px]"
              >
                {isEn ? `Safe ≤ ${safeDsrLimit}%` : `เกณฑ์ปลอดภัย ≤ ${safeDsrLimit}%`}
              </text>

              {/* Smooth DSR Area + Spline */}
              {dsrArea && <path d={dsrArea} fill="url(#dsrAreaGrad)" />}
              {dsrPath && (
                <path
                  key={`dsr-line-${summaries[0]?.monthKey}`}
                  d={dsrPath}
                  fill="none"
                  stroke="var(--chart-accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="animate-chart-line"
                />
              )}

              {/* DSR Data Nodes */}
              {dsrPoints.map((pt, idx) => {
                const m = summaries[idx];
                const isFocused = idx === focusedIdx;
                const dotColor =
                  m.verdict === 'tight'
                    ? '#E11D48'
                    : m.verdict === 'caution'
                    ? '#D97706'
                    : 'var(--chart-accent)';
                return (
                  <g key={m.monthKey}>
                    {isFocused && (
                      <circle cx={pt.x} cy={pt.y} r={10} fill="var(--chart-accent)" fillOpacity="0.16" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 5 : 3.5}
                      fill={isFocused ? dotColor : 'var(--chart-node-bg)'}
                      stroke={dotColor}
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      className={`font-mono text-[10px] ${
                        isFocused
                          ? 'fill-slate-900 dark:fill-white font-semibold'
                          : 'fill-slate-500 dark:fill-white/55'
                      }`}
                    >
                      {m.totalIncome > 0 ? `${Math.round(m.dsrPercent)}%` : '—'}
                    </text>
                  </g>
                );
              })}
            </>
          )}

          {/* X-Axis Labels + Full-Height Interactive Hit Columns */}
          {summaries.map((m, idx) => {
            const xLeft = padL + slotW * idx;
            const cx = xLeft + slotW / 2;
            const isFocused = idx === focusedIdx;
            const isActive = m.monthKey === activeMonth;
            return (
              <g
                key={`hit-${m.monthKey}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(idx)}
                onClick={() => onSelectMonth(m.monthKey)}
              >
                <rect
                  x={xLeft}
                  y={padT - 8}
                  width={slotW}
                  height={plotH + padB + 8}
                  fill="transparent"
                />
                {isActive && (
                  <rect
                    x={cx - 24}
                    y={padT + plotH + 9}
                    width={48}
                    height={20}
                    rx={10}
                    fill="var(--chart-bar-active)"
                  />
                )}
                <text
                  x={cx}
                  y={padT + plotH + 22}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    isActive
                      ? 'fill-white dark:fill-[#181816]'
                      : isFocused
                      ? 'fill-slate-900 dark:fill-white'
                      : 'fill-slate-500 dark:fill-white/55'
                  }`}
                >
                  {formatThaiMonthShort(m.monthKey, lang)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Footer Strip: Legend + 6-Month Summary Insight */}
      <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-white/60">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {mode === 'cashflow' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-[#FAF8EC]" aria-hidden="true" />
                <span>{isEn ? 'Monthly Debt' : 'ยอดหนี้รายเดือน'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-300" aria-hidden="true" />
                <span>{isEn ? 'Headroom Trend' : 'แนวโน้มเงินเหลือใช้'}</span>
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 rounded-full bg-sky-600 dark:bg-[#FAF8EC]" aria-hidden="true" />
              <span>
                {isEn
                  ? `Peak DSR ${Math.round(stats.peakDsr)}% over next 6 months`
                  : `DSR สูงสุดในช่วง 6 เดือนคือ ${Math.round(stats.peakDsr)}%`}
              </span>
            </span>
          )}
        </div>

        <div className="font-mono tabular-nums text-slate-700 dark:text-white/70 sensitive-value">
          {isEn ? 'Avg/mo' : 'เฉลี่ย/ด.'} {formatTHB(stats.avgDebt)}
          {stats.debtDelta !== 0 && (
            <span
              className={`ml-2 ${
                stats.debtDelta < 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              ({stats.debtDelta < 0 ? '↓ ' : '↑ '}
              {formatNumber(Math.abs(stats.debtDelta))}฿{' '}
              {isEn ? 'in 6 mos' : 'ใน 6 เดือน'})
            </span>
          )}
        </div>
      </div>
    </SpotlightPanel>
  );
}
