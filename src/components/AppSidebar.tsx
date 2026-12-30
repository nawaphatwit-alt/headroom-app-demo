import {
  CalendarRange,
  HandCoins,
  HardDrive,
  Landmark,
  LayoutDashboard,
  Lock,
  Moon,
  Printer,
  Settings,
  SlidersHorizontal,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { AppLanguage } from '../types/debt';
import { t, TranslationKey } from '../utils/i18n';
import { APP_LOGO_URL, ColorMode } from '../utils/visualTheme';
import { AppTab } from './OverviewTab';

interface AppSidebarProps {
  activeTab: AppTab;
  lang: AppLanguage;
  colorMode: ColorMode;
  displayName: string;
  unpaidCount: number;
  activeReceivableCount?: number;
  onSelectTab: (tab: AppTab) => void;
  onOpenReport: () => void;
  onLockCover: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeColorMode: (mode: ColorMode) => void;
}

const PRIMARY_NAV: { id: AppTab; key: TranslationKey; Icon: typeof LayoutDashboard }[] = [
  { id: 'overview', key: 'tabOverview', Icon: LayoutDashboard },
  { id: 'debts', key: 'tabDebts', Icon: Wallet },
  { id: 'receivables', key: 'tabReceivables', Icon: HandCoins },
  { id: 'wealth', key: 'tabWealth', Icon: Landmark },
  { id: 'simulator', key: 'tabSimulator', Icon: SlidersHorizontal },
  { id: 'goals', key: 'tabGoals', Icon: Target },
  { id: 'timeline', key: 'tabTimeline', Icon: CalendarRange },
];

const SYSTEM_NAV: { id: AppTab; key: TranslationKey; Icon: typeof Settings }[] = [
  { id: 'settings', key: 'tabSettings', Icon: Settings },
  { id: 'backup', key: 'tabBackup', Icon: HardDrive },
];

export function AppSidebar({
  activeTab,
  lang,
  colorMode,
  displayName,
  unpaidCount,
  activeReceivableCount = 0,
  onSelectTab,
  onOpenReport,
  onLockCover,
  onChangeLanguage,
  onChangeColorMode,
}: AppSidebarProps) {
  const isEn = lang === 'en';

  return (
    <aside
      aria-label={isEn ? 'Workspace sidebar' : 'แถบเมนูหลัก'}
      className="no-print hidden lg:flex lg:flex-col lg:w-[240px] lg:shrink-0 sticky top-0 h-screen sidebar-shell border-r select-none z-30"
    >
      {/* Top Brand Identity with Custom Corgi Headroom Logo */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-900/[0.08] dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
        >
          <span className="w-8 h-8 rounded-xl bg-white p-0.5 flex items-center justify-center shrink-0 shadow-xs ring-1 ring-slate-900/10 dark:ring-white/15 overflow-hidden">
            <img
              src={APP_LOGO_URL}
              alt="Headroom"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight group-hover:text-sky-700 dark:group-hover:text-[#FAF8EC] transition-colors">
              Headroom
            </div>
            {displayName.trim() && (
              <div className="text-[11px] text-slate-500 dark:text-white/45 truncate leading-tight mt-0.5">
                {displayName.trim()}
              </div>
            )}
          </div>
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Primary Finance Workspace */}
        <div>
          <div className="px-2.5 mb-2 text-[11px] font-medium tracking-wider text-slate-500 dark:text-white/35">
            {isEn ? 'Workspace' : 'การเงินหลัก'}
          </div>
          <nav className="space-y-0.5" aria-label={isEn ? 'Primary navigation' : 'เมนูการเงินหลัก'}>
            {PRIMARY_NAV.map(({ id, key, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/[0.12] dark:bg-white/[0.09] text-slate-900 dark:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-none'
                      : 'text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-sky-600 dark:bg-[#FAF8EC]"
                    />
                  )}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active
                          ? 'text-sky-700 dark:text-[#FAF8EC]'
                          : 'text-slate-400 dark:text-white/45'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{t(lang, key)}</span>
                  </span>
                  {id === 'debts' && unpaidCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-white/55">
                      {unpaidCount}
                    </span>
                  )}
                  {id === 'receivables' && activeReceivableCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-white/55">
                      {activeReceivableCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* System & Utilities */}
        <div className="pt-4 border-t border-slate-900/[0.07] dark:border-white/[0.06]">
          <div className="px-2.5 mb-2 text-[11px] font-medium tracking-wider text-slate-500 dark:text-white/35">
            {isEn ? 'System & Tools' : 'ตั้งค่าและเครื่องมือ'}
          </div>
          <nav className="space-y-0.5" aria-label={isEn ? 'System navigation' : 'เมนูระบบ'}>
            {SYSTEM_NAV.map(({ id, key, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/[0.12] dark:bg-white/[0.09] text-slate-900 dark:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-none'
                      : 'text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-sky-600 dark:bg-[#FAF8EC]"
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-sky-700 dark:text-[#FAF8EC]'
                        : 'text-slate-400 dark:text-white/45'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{t(lang, key)}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onOpenReport}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0 text-slate-400 dark:text-white/45" aria-hidden="true" />
              <span className="truncate">{isEn ? 'Monthly PDF Report' : 'รายงานสรุป PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onLockCover}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0 text-slate-400 dark:text-white/45" aria-hidden="true" />
              <span className="truncate">{isEn ? 'Lock Cover' : 'ล็อกหน้าปก PIN'}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Quiet Footer: Theme Switcher, Language Toggle & Offline Status */}
      <div className="px-4 py-3.5 border-t border-slate-900/[0.08] dark:border-white/[0.07] space-y-2.5">
        {/* Light / Dark Liquid Glass Mode Switcher */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-white/40 truncate">
            {isEn ? 'Theme' : 'ธีมสี'}
          </span>
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-slate-900/[0.08] dark:border-white/[0.08]"
            role="group"
            aria-label={isEn ? 'Theme mode switcher' : 'สลับธีมสว่างหรือมืด'}
          >
            <button
              type="button"
              onClick={() => onChangeColorMode('dark')}
              aria-pressed={colorMode === 'dark'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                colorMode === 'dark'
                  ? 'bg-[#FAF8EC] text-[#141413] shadow-xs'
                  : 'text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3 h-3" aria-hidden="true" />
              <span>{isEn ? 'Dark' : 'มืด'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeColorMode('light')}
              aria-pressed={colorMode === 'light'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                colorMode === 'light'
                  ? 'bg-white text-sky-800 shadow-xs ring-1 ring-sky-200/80'
                  : 'text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3 h-3" aria-hidden="true" />
              <span>{isEn ? 'Light' : 'สว่าง'}</span>
            </button>
          </div>
        </div>

        {/* Language Switcher */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-white/40 truncate">
            {isEn ? 'Language' : 'ภาษา'}
          </span>
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-slate-900/[0.08] dark:border-white/[0.08]"
            role="group"
            aria-label={isEn ? 'Language switcher' : 'สลับภาษา'}
          >
            {(['th', 'en'] as AppLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLanguage(code)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  lang === code
                    ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#141413]'
                    : 'text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="text-[11px] text-slate-400 dark:text-white/35 truncate">
          {t(lang, 'localSaved')}
        </div>
      </div>
    </aside>
  );
}
