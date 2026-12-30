import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Delete,
  Eye,
  EyeOff,
  Lock,
  Moon,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AppLanguage } from '../types/debt';
import {
  COVER_IMAGE_URL,
  CoverSecurityConfig,
  DEFAULT_PIN,
  verifyPin,
} from '../utils/pinSecurity';
import { APP_LOGO_URL, ColorMode } from '../utils/visualTheme';

interface CoverGatewayProps {
  lang: AppLanguage;
  colorMode: ColorMode;
  config: CoverSecurityConfig;
  coverImageUrl?: string;
  coverImageAlt?: string;
  isCustomCover?: boolean;
  initialPrivacyMode: boolean;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeColorMode: (mode: ColorMode) => void;
  onUnlock: (enterWithPrivacy: boolean) => void;
  onResetPinToDefault: () => void;
}

type CoverPhase = 'idle' | 'unlocking' | 'ejecting' | 'ejected';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

const EJECT_COOLDOWN_SECONDS = 3;

function getTimeGreeting(lang: AppLanguage): string {
  const hour = new Date().getHours();
  if (lang === 'en') {
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }
  if (hour < 12) return 'สวัสดีตอนเช้า';
  if (hour < 17) return 'สวัสดีตอนบ่าย';
  return 'สวัสดีตอนเย็น';
}

export function CoverGateway({
  lang,
  colorMode,
  config,
  coverImageUrl,
  coverImageAlt,
  isCustomCover = false,
  initialPrivacyMode,
  onChangeLanguage,
  onChangeColorMode,
  onUnlock,
  onResetPinToDefault,
}: CoverGatewayProps) {
  const isEn = lang === 'en';
  const isLight = colorMode === 'light';
  const [phase, setPhase] = useState<CoverPhase>('idle');
  const [digits, setDigits] = useState('');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [enterWithPrivacy, setEnterWithPrivacy] = useState(initialPrivacyMode);
  const [ejectCountdown, setEjectCountdown] = useState(0);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetNotice, setResetNotice] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const activeCoverUrl = coverImageUrl || COVER_IMAGE_URL;

  useEffect(() => {
    setImgFailed(false);
  }, [activeCoverUrl]);

  const keyFlashTimerRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (keyFlashTimerRef.current) window.clearTimeout(keyFlashTimerRef.current);
      if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
    };
  }, []);

  // Countdown tick while on the Ejected screen
  useEffect(() => {
    if (phase !== 'ejected' || ejectCountdown <= 0) return;
    const id = window.setTimeout(() => {
      setEjectCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, ejectCountdown]);

  const formattedDate = useMemo(() => {
    try {
      return new Date().toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  }, [isEn]);

  const timeGreeting = useMemo(() => getTimeGreeting(lang), [lang]);

  const hasCustomName = config.displayName.trim().length > 0;
  const welcomePrefix = config.greetingText.trim()
    ? config.greetingText.trim()
    : hasCustomName
    ? isEn
      ? 'Welcome back,'
      : 'ยินดีต้อนรับกลับมา'
    : isEn
    ? 'Welcome to'
    : 'ยินดีต้อนรับสู่';
  const welcomeTarget = hasCustomName ? config.displayName.trim() : 'Headroom';

  const flashKey = useCallback((keyLabel: string) => {
    setActiveKey(keyLabel);
    if (keyFlashTimerRef.current) window.clearTimeout(keyFlashTimerRef.current);
    keyFlashTimerRef.current = window.setTimeout(() => {
      setActiveKey(null);
    }, 220);
  }, []);

  const startUnlockTransition = useCallback(() => {
    setPhase('unlocking');
    if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
    phaseTimerRef.current = window.setTimeout(() => {
      onUnlock(enterWithPrivacy);
    }, 420);
  }, [enterWithPrivacy, onUnlock]);

  const triggerWrongPinEject = useCallback(() => {
    setPhase('ejecting');
    if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
    phaseTimerRef.current = window.setTimeout(() => {
      setDigits('');
      setShowResetConfirm(false);
      setEjectCountdown(EJECT_COOLDOWN_SECONDS);
      setPhase('ejected');
    }, 400);
  }, []);

  const handleAppendDigit = useCallback(
    (d: string) => {
      if (!config.pinEnabled || phase !== 'idle') return;
      flashKey(d);
      if (resetNotice) setResetNotice(false);
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          if (verifyPin(next, config)) {
            window.setTimeout(() => startUnlockTransition(), 120);
          } else {
            window.setTimeout(() => triggerWrongPinEject(), 110);
          }
        }
        return next;
      });
    },
    [config, phase, flashKey, resetNotice, startUnlockTransition, triggerWrongPinEject]
  );

  const handleBackspace = useCallback(() => {
    if (phase !== 'idle') return;
    flashKey('backspace');
    setDigits((prev) => prev.slice(0, -1));
  }, [phase, flashKey]);

  const handleClear = useCallback(() => {
    if (phase !== 'idle') return;
    flashKey('clear');
    setDigits('');
  }, [phase, flashKey]);

  const handleReturnFromEject = useCallback(() => {
    if (ejectCountdown > 0) return;
    setDigits('');
    setShowResetConfirm(false);
    setPhase('idle');
  }, [ejectCountdown]);

  // Full desktop keyboard support: 0–9, Backspace, Escape, Enter
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase === 'ejected') {
        if (e.key === 'Enter' && ejectCountdown === 0) {
          e.preventDefault();
          handleReturnFromEject();
        }
        return;
      }
      if (phase !== 'idle') return;

      if (!config.pinEnabled) {
        if (e.key === 'Enter') {
          e.preventDefault();
          startUnlockTransition();
        }
        return;
      }
      if (showResetConfirm) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleAppendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    ejectCountdown,
    config.pinEnabled,
    showResetConfirm,
    startUnlockTransition,
    handleAppendDigit,
    handleBackspace,
    handleClear,
    handleReturnFromEject,
  ]);

  const handleConfirmResetPin = () => {
    onResetPinToDefault();
    setDigits('');
    setShowResetConfirm(false);
    setResetNotice(true);
    setPhase('idle');
  };

  const isUnlocking = phase === 'unlocking';
  const isEjecting = phase === 'ejecting';
  const isEjected = phase === 'ejected';

  return (
    <div
      className={`relative min-h-screen w-full overflow-hidden flex flex-col justify-between transition-colors duration-200 ${
        isLight ? 'bg-[#E5F1FC] text-slate-900' : 'bg-[#09090A] text-white'
      } ${isUnlocking ? 'animate-cover-unlock-exit' : ''}`}
    >
      {/* Full-Bleed Atmospheric Cover Backdrop (Dark Photo or Light Crystal Sky Glass) */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {isLight ? (
          <>
            <div className="w-full h-full liquid-light-cover" aria-hidden="true" />
            {isCustomCover && !imgFailed && (
              <img
                src={activeCoverUrl}
                alt={coverImageAlt || 'Custom cover'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-22 mix-blend-luminosity scale-[1.01]"
              />
            )}
            {/* Subtle Liquid Glass refractive optical halo */}
            <div
              className={`absolute inset-0 transition-opacity duration-300 ${
                isEjected || isEjecting
                  ? 'bg-gradient-to-br from-rose-100/75 via-white/55 to-sky-100/70'
                  : 'bg-gradient-to-br from-white/35 via-sky-50/15 to-sky-200/30'
              }`}
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            {!imgFailed ? (
              <img
                src={activeCoverUrl}
                alt={
                  coverImageAlt ||
                  (isEn
                    ? 'Late-night developer desk beside a rainy city window'
                    : 'โต๊ะทำงานกลางคืนริมหน้าต่างมองเห็นวิวเมืองยามฝนตก')
                }
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`w-full h-full object-cover object-center transition-transform duration-500 ease-out ${
                  isUnlocking
                    ? 'scale-105'
                    : isEjected || isEjecting
                    ? 'scale-[1.03] blur-[6px] opacity-45'
                    : 'scale-[1.01]'
                }`}
              />
            ) : (
              <div
                className="w-full h-full bg-gradient-to-br from-[#1C1A17] via-[#141311] to-[#0D0C0B]"
                aria-hidden="true"
              />
            )}
            {/* Measured multi-stop scrim guaranteeing >= 4.5:1 text legibility */}
            <div
              className={`absolute inset-0 transition-opacity duration-300 ${
                isEjected || isEjecting
                  ? 'bg-gradient-to-br from-[#1F0F12]/92 via-[#141111]/88 to-[#120E0E]/94'
                  : 'bg-gradient-to-r from-[#0B0C10]/86 via-[#0C0E12]/62 to-[#0B0C10]/78'
              }`}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#090A0D]/88 via-transparent to-[#090A0D]/45"
              aria-hidden="true"
            />
          </>
        )}
      </div>

      {/* Minimal Top Bar: Brand Emblem + Theme & Language Switchers */}
      <header className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="w-9 h-9 rounded-xl bg-white p-0.5 flex items-center justify-center shadow-sm ring-1 ring-slate-900/10 dark:ring-white/20 overflow-hidden">
            <img
              src={APP_LOGO_URL}
              alt="Headroom"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Headroom
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Light / Dark Theme Toggle */}
          <div
            className="inline-flex items-center p-0.5 rounded-full bg-white/70 dark:bg-black/35 border border-slate-900/10 dark:border-white/15 backdrop-blur-md shadow-xs"
            role="group"
            aria-label={isEn ? 'Theme mode switcher' : 'สลับโหมดสว่างหรือมืด'}
          >
            <button
              type="button"
              onClick={() => onChangeColorMode('dark')}
              aria-pressed={colorMode === 'dark'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                colorMode === 'dark'
                  ? 'bg-[#FAF8EC] text-[#181816]'
                  : 'text-slate-600 dark:text-white/65 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'Dark' : 'มืด'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeColorMode('light')}
              aria-pressed={colorMode === 'light'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                colorMode === 'light'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 dark:text-white/65 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'Light' : 'สว่าง'}</span>
            </button>
          </div>

          {/* Language Switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-full bg-white/70 dark:bg-black/35 border border-slate-900/10 dark:border-white/15 backdrop-blur-md shadow-xs"
            role="group"
            aria-label="Language switcher"
          >
            {(['th', 'en'] as AppLanguage[]).map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-[#FAF8EC] dark:text-[#181816]'
                      : 'text-slate-600 dark:text-white/65 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Editorial Centerpiece OR Ejected Screen */}
      <main className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-12 my-auto">
        {isEjected ? (
          /* Ejected / Access Denied Screen after wrong PIN */
          <div className="max-w-md mx-auto animate-panel-enter">
            <section className="glass-window rounded-[30px] p-7 sm:p-8 text-center space-y-6 border-rose-400/35">
              <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-rose-500/12 dark:bg-rose-500/15 border border-rose-500/30 dark:border-rose-400/35 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                  <ShieldAlert className="w-7 h-7" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {isEn ? 'Incorrect PIN' : 'รหัสผ่านไม่ถูกต้อง'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-white/65 leading-relaxed">
                  {isEn
                    ? 'Access was paused to protect your private financial workspace.'
                    : 'ระบบปิดหน้ากรอกรหัสชั่วคราวเพื่อปกป้องข้อมูลการเงินส่วนตัวของคุณ'}
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  disabled={ejectCountdown > 0}
                  onClick={handleReturnFromEject}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed rounded-full transition-all cursor-pointer active:scale-[0.98]"
                >
                  {ejectCountdown > 0 ? (
                    <span className="font-mono tabular-nums">
                      {isEn
                        ? `Please wait (${ejectCountdown}s)`
                        : `ลองใหม่ได้ในอีก ${ejectCountdown} วินาที`}
                    </span>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>{isEn ? 'Return to Cover & Retry' : 'กลับไปหน้าปกเพื่อลองใหม่'}</span>
                    </>
                  )}
                </button>

                {ejectCountdown === 0 && !showResetConfirm && (
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(true)}
                    className="text-xs text-slate-500 hover:text-sky-700 dark:text-white/50 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer"
                  >
                    {isEn ? 'Forgot PIN? Reset to 0000' : 'ลืมรหัส PIN? รีเซ็ตกลับเป็น 0000'}
                  </button>
                )}

                {showResetConfirm && (
                  <div className="glass-subpanel rounded-2xl p-3.5 text-left space-y-2.5 text-xs animate-panel-enter">
                    <p className="text-slate-700 dark:text-white/75 leading-relaxed">
                      {isEn
                        ? 'Reset local PIN back to 0000? Your financial records will remain intact.'
                        : 'ยืนยันรีเซ็ตรหัส PIN ในเครื่องกลับเป็น 0000? ข้อมูลการเงินทั้งหมดของคุณจะไม่ถูกลบ'}
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowResetConfirm(false)}
                        className="px-3 py-1.5 text-slate-600 hover:text-slate-900 dark:text-white/70 dark:hover:text-white rounded-full cursor-pointer"
                      >
                        {isEn ? 'Cancel' : 'ยกเลิก'}
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmResetPin}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        {isEn ? 'Reset to 0000' : 'รีเซ็ตเป็น 0000'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Editorial Welcome Column */}
            <div
              className={`lg:col-span-7 space-y-5 transition-all duration-300 ${
                isUnlocking ? 'opacity-0 -translate-y-2' : 'animate-panel-enter'
              }`}
            >
              {/* Quiet Unboxed Date & Local Privacy Metadata */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-white/65">
                <span>{timeGreeting}</span>
                {formattedDate && (
                  <>
                    <span aria-hidden="true" className="text-slate-400 dark:text-white/30">
                      ·
                    </span>
                    <span>{formattedDate}</span>
                  </>
                )}
              </div>

              {/* Personalized Welcome Headline */}
              <h1 className="font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-semibold tracking-tight leading-[1.12] [text-wrap:balance]">
                <span className="block text-slate-800 dark:text-white/90">{welcomePrefix}</span>
                <span className="block text-sky-700 dark:text-[#FAF8EC] mt-1">{welcomeTarget}</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-white/70 max-w-xl leading-relaxed">
                {isEn
                  ? 'Your private personal finance sanctuary for monthly cashflow, debts, credit cards, daily budgets, and net worth — stored privately on this device.'
                  : 'พื้นที่ดูแลการเงินส่วนตัว — วางแผนกระแสเงินสด ภาระหนี้ บัตรเครดิต รายจ่ายประจำวัน และสินทรัพย์สุทธิได้ครบในที่เดียว เก็บข้อมูลไว้ในเครื่องของคุณอย่างเป็นส่วนตัว'}
              </p>

              {/* Quiet Privacy Assurance Line */}
              <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-white/55">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-white/75">
                  <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-[#FAF8EC]" aria-hidden="true" />
                  {isEn ? '100% Private Local Storage' : 'เก็บรักษาข้อมูลในเครื่อง 100%'}
                </span>
                <span aria-hidden="true" className="text-slate-400 dark:text-white/25">
                  ·
                </span>
                <span>
                  {isEn
                    ? 'Balances stay hidden until unlocked'
                    : 'ยอดเงินทั้งหมดถูกซ่อนไว้จนกว่าจะปลดล็อก'}
                </span>
              </div>
            </div>

            {/* Right Liquid Glass Gateway Card (PIN Pad or Direct Entry) */}
            <div
              className={`lg:col-span-5 ${
                isUnlocking
                  ? 'animate-cover-card-exit'
                  : isEjecting
                  ? 'animate-eject-card-out'
                  : 'animate-stagger-1'
              }`}
            >
              <section
                className={`relative overflow-hidden glass-window rounded-[30px] p-6 sm:p-7 space-y-6 transition-colors duration-200 ${
                  isEjecting
                    ? 'border-rose-400/50'
                    : isUnlocking
                    ? 'border-emerald-500/45 dark:border-emerald-300/45'
                    : ''
                }`}
              >
                {/* Top Hairline Progress Sheen while typing PIN */}
                {config.pinEnabled && (
                  <div
                    className="absolute top-0 inset-x-0 h-[2px] bg-slate-900/[0.06] dark:bg-white/[0.06] pointer-events-none"
                    aria-hidden="true"
                  >
                    <div
                      style={{
                        transform: `scaleX(${isUnlocking ? 1 : digits.length / 4})`,
                      }}
                      className={`h-full origin-left transition-transform duration-200 ease-out ${
                        isEjecting
                          ? 'bg-rose-500 dark:bg-rose-400'
                          : isUnlocking
                          ? 'bg-emerald-500 dark:bg-emerald-300'
                          : 'bg-sky-600 dark:bg-[#FAF8EC]'
                      }`}
                    />
                  </div>
                )}

                {config.pinEnabled ? (
                  <>
                    {/* PIN Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                          {isUnlocking ? (
                            <span className="relative inline-flex items-center justify-center">
                              <span
                                className="absolute inset-0 rounded-full bg-emerald-500/40 dark:bg-emerald-300/50 animate-success-ring"
                                aria-hidden="true"
                              />
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-600 dark:text-emerald-300 relative"
                                aria-hidden="true"
                              />
                            </span>
                          ) : isEjecting ? (
                            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-300" aria-hidden="true" />
                          ) : (
                            <Lock className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                          )}
                          <span>
                            {isUnlocking
                              ? isEn
                                ? 'Unlocked · Entering Headroom'
                                : 'ปลดล็อกสำเร็จ · กำลังเข้าสู่พื้นที่ของคุณ'
                              : isEjecting
                              ? isEn
                                ? 'Incorrect PIN · Locking'
                                : 'รหัสผ่านไม่ถูกต้อง · กำลังปิดหน้าจอ'
                              : isEn
                              ? 'Enter 4-Digit PIN'
                              : 'กรอกรหัสผ่าน 4 หลัก'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-white/60 mt-1">
                          {config.isDefaultPin
                            ? isEn
                              ? `Default PIN: ${DEFAULT_PIN} · Change anytime in Settings`
                              : `รหัสเริ่มต้นคือ ${DEFAULT_PIN} · เปลี่ยนรหัสส่วนตัวได้ในแท็บตั้งค่า`
                            : isEn
                            ? 'Tap the keypad or type digits on your keyboard'
                            : 'แตะตัวเลขบนหน้าจอ หรือพิมพ์ผ่านคีย์บอร์ดได้ทันที'}
                        </p>
                      </div>
                    </div>

                    {/* 4-Dot PIN Indicator with Pop & Glow */}
                    <div className="space-y-2">
                      <div
                        className={`flex items-center justify-center gap-4 py-2 ${
                          isEjecting ? 'animate-pin-shake' : ''
                        }`}
                        aria-label={
                          isEn
                            ? `${digits.length} of 4 digits entered`
                            : `กรอกแล้ว ${digits.length} จาก 4 หลัก`
                        }
                      >
                        {[0, 1, 2, 3].map((idx) => {
                          const filled = idx < digits.length;
                          return (
                            <span
                              key={`${idx}-${filled ? 'on' : 'off'}`}
                              className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                                isEjecting
                                  ? 'border-rose-500 bg-rose-500/80 dark:border-rose-400 dark:bg-rose-400/70 shadow-[0_0_16px_rgba(251,113,133,0.65)]'
                                  : isUnlocking
                                  ? 'border-emerald-500 bg-emerald-500 dark:border-emerald-200 dark:bg-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.65)] scale-115'
                                  : filled
                                  ? 'border-sky-600 bg-sky-600 dark:border-[#FAF8EC] dark:bg-[#FAF8EC] shadow-[0_0_14px_rgba(2,132,199,0.45)] dark:shadow-[0_0_14px_rgba(250,248,236,0.65)] animate-pin-dot-pop'
                                  : 'border-slate-900/20 bg-white/60 dark:border-white/30 dark:bg-white/[0.06]'
                              }`}
                            />
                          );
                        })}
                      </div>

                      {resetNotice && (
                        <p className="text-center text-xs text-emerald-700 dark:text-emerald-300 font-medium animate-panel-enter">
                          {isEn
                            ? `PIN reset to default (${DEFAULT_PIN}).`
                            : `รีเซ็ตรหัสกลับเป็นค่าเริ่มต้น (${DEFAULT_PIN}) แล้ว`}
                        </p>
                      )}
                    </div>

                    {/* 3x4 Tactile Liquid Glass Numeric Keypad */}
                    <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto">
                      {KEYPAD_ROWS.flat().map((num) => {
                        const isPressed = activeKey === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            disabled={phase !== 'idle'}
                            onClick={() => handleAppendDigit(num)}
                            className={`relative overflow-hidden h-13 sm:h-14 rounded-2xl border text-lg font-mono tabular-nums font-semibold transition-all duration-150 cursor-pointer select-none ${
                              isPressed
                                ? 'bg-sky-500/20 border-sky-500/60 text-sky-900 dark:bg-[#FAF8EC]/25 dark:border-[#FAF8EC]/70 dark:text-[#FAF8EC] scale-95 shadow-[0_0_20px_rgba(2,132,199,0.2)] dark:shadow-[0_0_20px_rgba(250,248,236,0.25)]'
                                : 'bg-white/70 hover:bg-white/95 border-slate-900/10 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/12 dark:text-white dark:shadow-none active:scale-95'
                            }`}
                          >
                            {isPressed && (
                              <span
                                className="absolute inset-0 rounded-2xl bg-sky-400/25 dark:bg-[#FAF8EC]/30 pointer-events-none animate-key-ripple"
                                aria-hidden="true"
                              />
                            )}
                            <span className="relative z-10">{num}</span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={phase !== 'idle'}
                        onClick={handleClear}
                        aria-label={isEn ? 'Clear PIN' : 'ล้างตัวเลข'}
                        className={`h-13 sm:h-14 rounded-2xl border text-xs font-medium transition-all duration-150 cursor-pointer select-none ${
                          activeKey === 'clear'
                            ? 'bg-sky-500/15 border-sky-500/40 text-slate-900 dark:bg-white/20 dark:border-white/40 dark:text-white scale-95'
                            : 'bg-white/45 hover:bg-white/80 border-slate-900/10 text-slate-600 hover:text-slate-900 dark:bg-white/[0.04] dark:hover:bg-sky-500/12 dark:bg-white/[0.11] dark:border-white/10 dark:text-white/70 dark:hover:text-white active:scale-95'
                        }`}
                      >
                        {isEn ? 'Clear' : 'ล้าง'}
                      </button>

                      <button
                        type="button"
                        disabled={phase !== 'idle'}
                        onClick={() => handleAppendDigit('0')}
                        className={`relative overflow-hidden h-13 sm:h-14 rounded-2xl border text-lg font-mono tabular-nums font-semibold transition-all duration-150 cursor-pointer select-none ${
                          activeKey === '0'
                            ? 'bg-sky-500/20 border-sky-500/60 text-sky-900 dark:bg-[#FAF8EC]/25 dark:border-[#FAF8EC]/70 dark:text-[#FAF8EC] scale-95 shadow-[0_0_20px_rgba(2,132,199,0.2)] dark:shadow-[0_0_20px_rgba(250,248,236,0.25)]'
                            : 'bg-white/70 hover:bg-white/95 border-slate-900/10 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/12 dark:text-white dark:shadow-none active:scale-95'
                        }`}
                      >
                        {activeKey === '0' && (
                          <span
                            className="absolute inset-0 rounded-2xl bg-sky-400/25 dark:bg-[#FAF8EC]/30 pointer-events-none animate-key-ripple"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">0</span>
                      </button>

                      <button
                        type="button"
                        disabled={phase !== 'idle'}
                        onClick={handleBackspace}
                        aria-label={isEn ? 'Delete last digit' : 'ลบตัวเลขล่าสุด'}
                        className={`h-13 sm:h-14 rounded-2xl border inline-flex items-center justify-center transition-all duration-150 cursor-pointer select-none ${
                          activeKey === 'backspace'
                            ? 'bg-sky-500/15 border-sky-500/40 text-slate-900 dark:bg-white/20 dark:border-white/40 dark:text-white scale-95'
                            : 'bg-white/45 hover:bg-white/80 border-slate-900/10 text-slate-600 hover:text-slate-900 dark:bg-white/[0.04] dark:hover:bg-sky-500/12 dark:bg-white/[0.11] dark:border-white/10 dark:text-white/70 dark:hover:text-white active:scale-95'
                        }`}
                      >
                        <Delete className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Privacy Mode Entry Toggle + Forgot PIN */}
                    <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                      <button
                        type="button"
                        onClick={() => setEnterWithPrivacy((v) => !v)}
                        aria-pressed={enterWithPrivacy}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/55 hover:bg-white/80 border border-slate-900/10 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:border-white/10 text-xs transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 text-slate-700 dark:text-white/80">
                          {enterWithPrivacy ? (
                            <EyeOff className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4 text-slate-500 dark:text-white/55" aria-hidden="true" />
                          )}
                          <span>
                            {isEn
                              ? 'Enter with Privacy Mode (blur numbers)'
                              : 'เข้าแอปแบบซ่อนตัวเลข (Privacy Mode)'}
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            enterWithPrivacy
                              ? 'text-sky-700 dark:text-[#FAF8EC]'
                              : 'text-slate-400 dark:text-white/45'
                          }`}
                        >
                          {enterWithPrivacy
                            ? isEn
                              ? 'On'
                              : 'เปิด'
                            : isEn
                            ? 'Off'
                            : 'ปิด'}
                        </span>
                      </button>

                      {!showResetConfirm ? (
                        <div className="text-center">
                          <button
                            type="button"
                            onClick={() => setShowResetConfirm(true)}
                            className="text-xs text-slate-500 hover:text-sky-700 dark:text-white/50 dark:hover:text-[#FAF8EC] transition-colors cursor-pointer"
                          >
                            {isEn ? 'Forgot PIN? Reset to 0000' : 'ลืมรหัส PIN? รีเซ็ตกลับเป็น 0000'}
                          </button>
                        </div>
                      ) : (
                        <div className="glass-subpanel rounded-2xl p-3.5 space-y-2.5 text-xs animate-panel-enter">
                          <p className="text-slate-700 dark:text-white/75 leading-relaxed">
                            {isEn
                              ? 'Reset local PIN back to 0000? Your financial records will remain intact.'
                              : 'ยืนยันรีเซ็ตรหัส PIN ในเครื่องกลับเป็น 0000? ข้อมูลการเงินทั้งหมดของคุณจะไม่ถูกลบ'}
                          </p>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowResetConfirm(false)}
                              className="px-3 py-1.5 text-slate-600 hover:text-slate-900 dark:text-white/70 dark:hover:text-white rounded-full cursor-pointer"
                            >
                              {isEn ? 'Cancel' : 'ยกเลิก'}
                            </button>
                            <button
                              type="button"
                              onClick={handleConfirmResetPin}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              {isEn ? 'Reset to 0000' : 'รีเซ็ตเป็น 0000'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* Unlocked Direct Entry Mode (when user turned PIN off in Settings) */
                  <div className="space-y-5 py-2">
                    <div className="space-y-1.5">
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        {isUnlocking
                          ? isEn
                            ? 'Entering Headroom...'
                            : 'กำลังเข้าสู่แอป...'
                          : isEn
                          ? 'Ready to Enter Workspace'
                          : 'พร้อมเข้าสู่พื้นที่การเงินของคุณ'}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-white/60 leading-relaxed">
                        {isEn
                          ? 'PIN lock is currently turned off. You can re-enable a 4-digit PIN anytime in the Settings tab.'
                          : 'ขณะนี้ปิดการล็อกด้วยรหัส PIN อยู่ คุณสามารถเปิดใช้งานใหม่ได้ทุกเมื่อในแท็บตั้งค่า'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEnterWithPrivacy((v) => !v)}
                      aria-pressed={enterWithPrivacy}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/60 hover:bg-white/85 border border-slate-900/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:border-white/12 text-xs transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-700 dark:text-white/85">
                        {enterWithPrivacy ? (
                          <EyeOff className="w-4 h-4 text-sky-700 dark:text-[#FAF8EC]" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4 text-slate-500 dark:text-white/55" aria-hidden="true" />
                        )}
                        <span>
                          {isEn
                            ? 'Enter with Privacy Mode (blur numbers)'
                            : 'เข้าแอปแบบซ่อนตัวเลข (Privacy Mode)'}
                        </span>
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          enterWithPrivacy
                            ? 'text-sky-700 dark:text-[#FAF8EC]'
                            : 'text-slate-400 dark:text-white/45'
                        }`}
                      >
                        {enterWithPrivacy
                          ? isEn
                            ? 'On'
                            : 'เปิด'
                          : isEn
                          ? 'Off'
                          : 'ปิด'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isUnlocking}
                      onClick={startUnlockTransition}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#FAF8EC] dark:text-[#181816] dark:hover:bg-white rounded-full transition-all cursor-pointer active:scale-[0.98]"
                    >
                      <span>{isEn ? 'Enter Headroom' : 'เข้าสู่แอป Headroom'}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 pb-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-white/45">
        <span>Headroom Personal Finance</span>
        <span>
          {isEn
            ? 'Private local workspace · Press P inside app for Privacy Mode'
            : 'พื้นที่การเงินส่วนตัวในเครื่อง · กดปุ่ม P ในแอปเพื่อซ่อนตัวเลขได้ทันที'}
        </span>
      </footer>
    </div>
  );
}
