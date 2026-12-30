import {
  CalendarRange,
  HandCoins,
  HardDrive,
  Landmark,
  LayoutDashboard,
  Lock,
  Printer,
  Settings,
  SlidersHorizontal,
  Target,
  Wallet,
} from 'lucide-react';
import { AppLanguage } from '../types/debt';
import { t, TranslationKey } from '../utils/i18n';
import { AppTab } from './OverviewTab';

interface AppSidebarProps {
  activeTab: AppTab;
  lang: AppLanguage;
  displayName: string;
  unpaidCount: number;
  activeReceivableCount?: number;
  onSelectTab: (tab: AppTab) => void;
  onOpenReport: () => void;
  onLockCover: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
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
  displayName,
  unpaidCount,
  activeReceivableCount = 0,
  onSelectTab,
  onOpenReport,
  onLockCover,
  onChangeLanguage,
}: AppSidebarProps) {
  const isEn = lang === 'en';

  return (
    <aside
      aria-label={isEn ? 'Workspace sidebar' : 'แถบเมนูหลัก'}
      className="no-print hidden lg:flex lg:flex-col lg:w-[240px] lg:shrink-0 sticky top-0 h-screen sidebar-shell border-r select-none z-30"
    >
      {/* Top Brand Identity */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-white/[0.07]">
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
        >
          <span className="w-7 h-7 rounded-lg bg-[#FAF8EC] text-[#141413] flex items-center justify-center shrink-0 font-display font-bold text-sm tracking-tight shadow-xs">
            H
          </span>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-semibold tracking-tight text-white leading-tight group-hover:text-[#FAF8EC] transition-colors">
              Headroom
            </div>
            {displayName.trim() && (
              <div className="text-[11px] text-white/45 truncate leading-tight mt-0.5">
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
          <div className="px-2.5 mb-2 text-[11px] font-medium uppercase tracking-wider text-white/35">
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
                      ? 'bg-white/[0.08] text-white'
                      : 'text-white/55 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#FAF8EC]"
                    />
                  )}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#FAF8EC]' : 'text-white/45'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{t(lang, key)}</span>
                  </span>
                  {id === 'debts' && unpaidCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-white/55">
                      {unpaidCount}
                    </span>
                  )}
                  {id === 'receivables' && activeReceivableCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-white/55">
                      {activeReceivableCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* System & Utilities */}
        <div className="pt-4 border-t border-white/[0.06]">
          <div className="px-2.5 mb-2 text-[11px] font-medium uppercase tracking-wider text-white/35">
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
                      ? 'bg-white/[0.08] text-white'
                      : 'text-white/55 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#FAF8EC]"
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#FAF8EC]' : 'text-white/45'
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
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/55 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0 text-white/45" aria-hidden="true" />
              <span className="truncate">{isEn ? 'Monthly PDF Report' : 'รายงานสรุป PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onLockCover}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/55 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0 text-white/45" aria-hidden="true" />
              <span className="truncate">{isEn ? 'Lock Cover' : 'ล็อกหน้าปก PIN'}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Quiet Footer: Language Toggle & Offline Status */}
      <div className="px-4 py-3.5 border-t border-white/[0.07] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-white/40 truncate">
            {isEn ? 'Language' : 'ภาษา'}
          </span>
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.05] border border-white/[0.08]"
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
                    ? 'bg-[#FAF8EC] text-[#141413]'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="text-[11px] text-white/35 truncate">
          {t(lang, 'localSaved')}
        </div>
      </div>
    </aside>
  );
}
