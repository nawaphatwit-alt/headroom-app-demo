import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AppLanguage } from '../types/debt';
import {
  addMonths,
  formatDateDisplay,
  formatThaiMonthFull,
  getCurrentMonthKey,
  getTodayDateKey,
  parseMonthKey,
} from '../utils/debtMath';

interface ThaiDatePickerProps {
  value?: string; // YYYY-MM-DD
  onChange: (dateKey: string | undefined) => void;
  lang: AppLanguage;
  placeholder?: string;
  allowClear?: boolean;
}

const WEEKDAYS_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function ThaiDatePicker({
  value,
  onChange,
  lang,
  placeholder,
  allowClear = true,
}: ThaiDatePickerProps) {
  const initialMonth =
    value && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value.slice(0, 7)
      : getCurrentMonthKey();

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  const todayKey = useMemo(() => getTodayDateKey(), []);

  const calendarCells = useMemo(() => {
    const { year, month } = parseMonthKey(viewMonth);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return { year, month, cells };
  }, [viewMonth]);

  const handleSelectDay = (day: number) => {
    const dateKey = `${calendarCells.year}-${String(calendarCells.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(dateKey);
    setOpen(false);
  };

  const weekdays = lang === 'en' ? WEEKDAYS_EN : WEEKDAYS_TH;

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
              setViewMonth(value.slice(0, 7));
            }
            setOpen((v) => !v);
          }}
          className="w-full px-3.5 py-2.5 text-sm text-left bg-white/80 dark:bg-black/30 border border-slate-900/15 dark:border-white/15 hover:border-slate-900/25 dark:hover:border-white/30 rounded-2xl flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
        >
          <span className={value ? 'text-slate-900 dark:text-white font-mono tabular-nums' : 'text-slate-400 dark:text-white/40'}>
            {value
              ? formatDateDisplay(value, lang)
              : placeholder || (lang === 'en' ? 'Pick a date' : 'เลือกวันที่จากปฏิทิน')}
          </span>
          <CalendarIcon className="w-4 h-4 text-slate-500 dark:text-white/55 shrink-0" aria-hidden="true" />
        </button>

        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label={lang === 'en' ? 'Clear date' : 'ล้างวันที่'}
            className="w-9 h-9 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/15 text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2 p-3.5 rounded-2xl bg-[#1E1D1B]/98 border border-slate-900/15 dark:border-white/15 shadow-2xl animate-panel-enter">
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, -1))}
              className="p-1.5 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {formatThaiMonthFull(viewMonth, lang)}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              className="p-1.5 rounded-full text-slate-600 dark:text-white/65 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500 dark:text-white/45 mb-1.5">
            {weekdays.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center font-mono tabular-nums text-xs">
            {calendarCells.cells.map((day, idx) => {
              if (day === null) return <span key={`empty-${idx}`} />;
              const cellKey = `${calendarCells.year}-${String(calendarCells.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = value === cellKey;
              const isToday = todayKey === cellKey;
              return (
                <button
                  key={cellKey}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] font-semibold'
                      : isToday
                      ? 'border border-sky-500/45 dark:border-[#FAF8EC]/50 text-sky-700 dark:text-[#FAF8EC] hover:bg-slate-900/12 dark:hover:bg-white/15'
                      : 'text-slate-700 dark:text-white/80 hover:bg-slate-900/12 dark:hover:bg-white/15'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange(todayKey);
                setViewMonth(todayKey.slice(0, 7));
                setOpen(false);
              }}
              className="text-sky-700 dark:text-[#FAF8EC] hover:underline underline-offset-2 cursor-pointer"
            >
              {lang === 'en' ? 'Today' : 'วันนี้'}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-500 dark:text-white/55 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              {lang === 'en' ? 'Close' : 'ปิด'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
