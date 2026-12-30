import { MouseEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { formatNumber } from '../utils/debtMath';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  formatter?: (val: number) => string;
  className?: string;
}

/**
 * Smoothly rolls tabular financial numbers when months, filters, or items change.
 * Respects prefers-reduced-motion and avoids React re-render overhead once settled.
 */
export function AnimatedNumber({
  value,
  duration = 320,
  formatter = (v) => formatNumber(v),
  className,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousRef = useRef<number>(value);

  useEffect(() => {
    const startVal = previousRef.current;
    const endVal = value;
    if (startVal === endVal) {
      setDisplayValue(endVal);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || duration <= 0) {
      previousRef.current = endVal;
      setDisplayValue(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out quartic curve for crisp fintech settling
      const eased = 1 - Math.pow(1 - progress, 4);
      const next = startVal + (endVal - startVal) * eased;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        previousRef.current = endVal;
        setDisplayValue(endVal);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      previousRef.current = endVal;
    };
  }, [value, duration]);

  return <span className={className}>{formatter(displayValue)}</span>;
}

interface SpotlightPanelProps {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div';
}

/**
 * Smoked-glass fintech container with a subtle pointer-following radial sheen.
 */
export function SpotlightPanel({
  children,
  className = '',
  as = 'section',
}: SpotlightPanelProps) {
  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    el.style.setProperty('--spot-opacity', '1');
  };

  const handleMouseLeave = (e: MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--spot-opacity', '0');
  };

  if (as === 'div') {
    return (
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`glass-panel fintech-spotlight ${className}`}
      >
        {children}
      </div>
    );
  }

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`glass-panel fintech-spotlight ${className}`}
    >
      {children}
    </section>
  );
}

interface MiniSparklineProps {
  values: number[];
  strokeColor?: string;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Clean inline SVG sparkline for Hero KPI trend trajectory.
 */
export function MiniSparkline({
  values,
  strokeColor = 'var(--chart-accent)',
  width = 64,
  height = 22,
  className = '',
}: MiniSparklineProps) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padX = 2;
  const padY = 3;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = values.map((val, idx) => {
    const x = padX + (idx / (values.length - 1)) * innerW;
    const normalized = max === min ? 0.5 : (val - min) / range;
    const y = padY + innerH - normalized * innerH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const last = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.85"
      />
      <circle cx={last.x} cy={last.y} r="2.4" fill={strokeColor} />
    </svg>
  );
}
