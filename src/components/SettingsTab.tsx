import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { AppLanguage } from '../types/debt';
import {
  COVER_IMAGE_URL,
  CoverSecurityConfig,
  DEFAULT_PIN,
  isValidFourDigitPin,
  verifyPin,
} from '../utils/pinSecurity';
import { SpotlightPanel } from './FintechPrimitives';

interface SettingsTabProps {
  lang: AppLanguage;
  config: CoverSecurityConfig;
  onSaveWelcomeProfile: (displayName: string, greetingText: string) => void;
  onChangePin: (newPin: string) => void;
  onTogglePinEnabled: (enabled: boolean) => void;
  onResetPinToDefault: () => void;
  onLockNow: () => void;
}

export function SettingsTab({
  lang,
  config,
  onSaveWelcomeProfile,
  onChangePin,
  onTogglePinEnabled,
  onResetPinToDefault,
  onLockNow,
}: SettingsTabProps) {
  const isEn = lang === 'en';

  // Welcome Name & Greeting form state
  const [displayName, setDisplayName] = useState(config.displayName);
  const [greetingText, setGreetingText] = useState(config.greetingText);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Change PIN form state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinNotice, setPinNotice] = useState<string | null>(null);

  // Disable PIN verification & Reset confirmation
  const [disableStepOpen, setDisableStepOpen] = useState(false);
  const [disableVerifyPin, setDisableVerifyPin] = useState('');
  const [disableError, setDisableError] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveWelcomeProfile(displayName, greetingText);
    setProfileNotice(
      isEn
        ? 'Welcome name and cover greeting saved.'
        : 'บันทึกชื่อต้อนรับบนหน้าปกเรียบร้อยแล้ว'
    );
    window.setTimeout(() => setProfileNotice(null), 4000);
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinNotice(null);

    if (config.pinEnabled && !verifyPin(currentPin, config)) {
      setPinError(
        isEn
          ? 'Current PIN is incorrect.'
          : 'รหัส PIN ปัจจุบันไม่ถูกต้อง'
      );
      return;
    }

    if (!isValidFourDigitPin(newPin)) {
      setPinError(
        isEn
          ? 'New PIN must be exactly 4 digits (0–9).'
          : 'รหัส PIN ใหม่ต้องเป็นตัวเลข 4 หลัก (0–9)'
      );
      return;
    }

    if (newPin !== confirmPin) {
      setPinError(
        isEn
          ? 'New PIN and confirmation do not match.'
          : 'รหัส PIN ใหม่และยืนยันรหัสไม่ตรงกัน'
      );
      return;
    }

    onChangePin(newPin);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinNotice(
      newPin === DEFAULT_PIN
        ? isEn
          ? `PIN updated to ${DEFAULT_PIN}.`
          : `บันทึกรหัส PIN เป็น ${DEFAULT_PIN} แล้ว`
        : isEn
        ? 'Your 4-digit PIN has been updated.'
        : 'เปลี่ยนรหัส PIN 4 หลักเรียบร้อยแล้ว'
    );
    window.setTimeout(() => setPinNotice(null), 4500);
  };

  const handleConfirmDisablePin = (e: FormEvent) => {
    e.preventDefault();
    setDisableError(null);
    if (!verifyPin(disableVerifyPin, config)) {
      setDisableError(
        isEn
          ? 'Current PIN is incorrect.'
          : 'รหัส PIN ปัจจุบันไม่ถูกต้อง'
      );
      return;
    }
    onTogglePinEnabled(false);
    setDisableVerifyPin('');
    setDisableStepOpen(false);
    setPinNotice(
      isEn
        ? 'PIN lock turned off. The cover screen will now open directly.'
        : 'ปิดการล็อกด้วยรหัส PIN แล้ว (หน้าปกจะกดเข้าแอปได้ทันที)'
    );
    window.setTimeout(() => setPinNotice(null), 4500);
  };

  const handleConfirmResetDefault = () => {
    onResetPinToDefault();
    setResetConfirmOpen(false);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinError(null);
    setPinNotice(
      isEn
        ? `PIN has been reset to default (${DEFAULT_PIN}) and enabled.`
        : `รีเซ็ตรหัส PIN กลับเป็นค่าเริ่มต้น (${DEFAULT_PIN}) และเปิดล็อกแล้ว`
    );
    window.setTimeout(() => setPinNotice(null), 4500);
  };

  const previewHasName = displayName.trim().length > 0;
  const previewGreeting = greetingText.trim()
    ? greetingText.trim()
    : previewHasName
    ? isEn
      ? 'Welcome back,'
      : 'ยินดีต้อนรับกลับมา'
    : isEn
    ? 'Welcome to'
    : 'ยินดีต้อนรับสู่';
  const previewTarget = previewHasName ? displayName.trim() : 'Headroom';

  const statusText = !config.pinEnabled
    ? isEn
      ? 'PIN Lock Off'
      : 'ปิดล็อกรหัสอยู่'
    : config.isDefaultPin
    ? isEn
      ? `Active · Default PIN (${DEFAULT_PIN})`
      : `เปิดใช้งานอยู่ · รหัสเริ่มต้น (${DEFAULT_PIN})`
    : isEn
    ? 'Active · Custom 4-Digit PIN'
    : 'เปิดใช้งานอยู่ · รหัสส่วนตัว 4 หลัก';

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Row 1: Settings Hero Header & Quick Lock Action */}
      <SpotlightPanel className="rounded-[28px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/55">
            <span>{isEn ? 'Cover & Device Security' : 'หน้าปกและความปลอดภัยในเครื่อง'}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                !config.pinEnabled
                  ? 'text-white/65'
                  : config.isDefaultPin
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }
            >
              {statusText}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {isEn ? 'Cover Greeting & PIN Settings' : 'ตั้งค่าหน้าปกและรหัสผ่าน'}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 max-w-2xl">
            {isEn
              ? 'Personalize your welcome name on the cover screen and manage your 4-digit offline PIN lock. Stored privately in this browser only.'
              : 'ปรับแต่งชื่อทักทายบนหน้าปกและจัดการรหัสผ่าน 4 หลักของคุณ ข้อมูลความปลอดภัยถูกเก็บรักษาไว้เฉพาะในเครื่องนี้เท่านั้น'}
          </p>
        </div>

        <button
          type="button"
          onClick={onLockNow}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98]"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>{isEn ? 'Lock & View Cover' : 'ล็อกและดูหน้าปกทันที'}</span>
        </button>
      </SpotlightPanel>

      {/* Row 2: Two-Column Workspace (Welcome Name & Live Cover Preview | 4-Digit PIN Manager) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Welcome Name & Live Architectural Cover Preview */}
        <section className="lg:col-span-6 glass-panel rounded-[28px] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white/[0.08] text-[#FAF8EC] flex items-center justify-center shrink-0">
              <UserRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'Welcome Name on Cover' : 'คำทักทายและชื่อบนหน้าปก'}
              </h2>
              <p className="text-xs text-white/55">
                {isEn
                  ? 'Displayed every time you open or lock Headroom.'
                  : 'แสดงคำทักทายพร้อมชื่อของคุณทุกครั้งที่เปิดใช้งาน'}
              </p>
            </div>
          </div>

          {/* Live Mini Architectural Cover Preview */}
          <div className="relative rounded-2xl overflow-hidden border border-white/15 h-40 sm:h-44 flex flex-col justify-between p-5 bg-[#141311]">
            <img
              src={COVER_IMAGE_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-70 pointer-events-none"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#11100E]/92 via-[#141311]/72 to-[#11100E]/45 pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative z-10 flex items-center justify-between text-[11px] text-white/60">
              <span className="font-display font-semibold text-white">Headroom</span>
              <span>{isEn ? 'Live Cover Preview' : 'ตัวอย่างหน้าปก'}</span>
            </div>
            <div className="relative z-10">
              <div className="text-xs text-white/75">{previewGreeting}</div>
              <div className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#FAF8EC] truncate">
                {previewTarget}
              </div>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-xs text-white/70 mb-1.5">
                {isEn ? 'Display Name (Welcome Name)' : 'ชื่อต้อนรับ (เช่น คุณณภัทร, คุณเอ)'}
              </span>
              <input
                type="text"
                maxLength={48}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={isEn ? 'e.g. Alex, Khun Naphat' : 'เช่น คุณณภัทร, พี่เอ'}
                className="w-full px-4 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
              />
            </label>

            <label className="block">
              <span className="block text-xs text-white/70 mb-1.5">
                {isEn ? 'Custom Greeting Line (Optional)' : 'ข้อความต้อนรับด้านบน (ไม่บังคับ)'}
              </span>
              <input
                type="text"
                maxLength={72}
                value={greetingText}
                onChange={(e) => setGreetingText(e.target.value)}
                placeholder={isEn ? 'Welcome back,' : 'ยินดีต้อนรับกลับมา'}
                className="w-full px-4 py-2.5 text-sm text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 text-xs sm:text-sm font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Save Greeting' : 'บันทึกชื่อต้อนรับ'}
              </button>

              {(displayName || greetingText) && (
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName('');
                    setGreetingText('');
                    onSaveWelcomeProfile('', '');
                    setProfileNotice(
                      isEn ? 'Reverted to default welcome text.' : 'กลับไปใช้คำทักทายเริ่มต้นแล้ว'
                    );
                    window.setTimeout(() => setProfileNotice(null), 3500);
                  }}
                  className="text-xs text-white/55 hover:text-white transition-colors cursor-pointer"
                >
                  {isEn ? 'Reset to default' : 'ใช้ค่าเริ่มต้น'}
                </button>
              )}
            </div>

            {profileNotice && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-400/25 rounded-xl px-3.5 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{profileNotice}</span>
              </div>
            )}
          </form>
        </section>

        {/* Right: 4-Digit PIN Editor & Lock Switch */}
        <section className="lg:col-span-6 glass-panel rounded-[28px] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/[0.08] text-[#FAF8EC] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  {isEn ? '4-Digit PIN Lock' : 'จัดการรหัส PIN 4 หลัก'}
                </h2>
                <p className="text-xs text-white/55">
                  {isEn
                    ? 'Hashed locally with SHA-256 · Stored only on this device'
                    : 'เข้ารหัสในเครื่องด้วย SHA-256 · เก็บเฉพาะในเครื่องนี้'}
                </p>
              </div>
            </div>

            {/* Enable / Disable PIN Lock Toggle */}
            {config.pinEnabled ? (
              <button
                type="button"
                onClick={() => {
                  setDisableStepOpen((v) => !v);
                  setDisableError(null);
                  setDisableVerifyPin('');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white/75 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? 'Turn Off' : 'ปิดล็อกรหัส'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onTogglePinEnabled(true);
                  setPinNotice(
                    isEn ? 'PIN lock enabled.' : 'เปิดใช้งานล็อกรหัส PIN แล้ว'
                  );
                  window.setTimeout(() => setPinNotice(null), 3500);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? 'Enable Lock' : 'เปิดล็อกรหัส'}
              </button>
            )}
          </div>

          {/* Inline Disable PIN Verification Drawer */}
          {disableStepOpen && config.pinEnabled && (
            <form
              onSubmit={handleConfirmDisablePin}
              className="glass-subpanel rounded-2xl p-4 space-y-3 animate-panel-enter"
            >
              <div className="text-xs text-white/80 font-medium">
                {isEn
                  ? 'Enter your current 4-digit PIN to turn off lock'
                  : 'กรอกรหัส PIN ปัจจุบัน 4 หลักเพื่อยืนยันการปิดล็อก'}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={disableVerifyPin}
                  onChange={(e) => {
                    setDisableVerifyPin(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
                    if (disableError) setDisableError(null);
                  }}
                  placeholder={config.isDefaultPin ? DEFAULT_PIN : '••••'}
                  className="w-32 px-3.5 py-2 text-center text-sm font-mono tracking-[0.35em] text-white bg-black/35 border border-white/15 rounded-xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-rose-400/20 hover:bg-rose-400/30 text-rose-200 border border-rose-300/30 rounded-full cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Confirm Turn Off' : 'ยืนยันปิดล็อก'}
                </button>
                <button
                  type="button"
                  onClick={() => setDisableStepOpen(false)}
                  className="px-3 py-2 text-xs text-white/60 hover:text-white cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
              </div>
              {disableError && (
                <p className="text-xs text-rose-300 font-medium">{disableError}</p>
              )}
            </form>
          )}

          {/* Change 4-Digit PIN Form */}
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-white/80">
                {isEn ? 'Change 4-Digit PIN' : 'เปลี่ยนรหัส PIN 4 หลัก'}
              </span>
              <button
                type="button"
                onClick={() => setShowPinDigits((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-white/55 hover:text-white transition-colors cursor-pointer"
              >
                {showPinDigits ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{showPinDigits ? (isEn ? 'Hide' : 'ซ่อนเลข') : isEn ? 'Show' : 'แสดงเลข'}</span>
              </button>
            </div>

            {config.pinEnabled && (
              <label className="block">
                <span className="block text-xs text-white/65 mb-1.5">
                  {isEn ? 'Current PIN' : 'รหัส PIN ปัจจุบัน'}
                  {config.isDefaultPin && (
                    <span className="text-amber-300/90 ml-1.5">
                      ({isEn ? `Default: ${DEFAULT_PIN}` : `ค่าเริ่มต้นคือ ${DEFAULT_PIN}`})
                    </span>
                  )}
                </span>
                <input
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
                    if (pinError) setPinError(null);
                  }}
                  placeholder={config.isDefaultPin ? DEFAULT_PIN : '••••'}
                  className="w-full px-4 py-2.5 text-sm font-mono tabular-nums tracking-[0.35em] text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
              </label>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs text-white/65 mb-1.5">
                  {isEn ? 'New 4-Digit PIN' : 'รหัส PIN ใหม่ (4 หลัก)'}
                </span>
                <input
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
                    if (pinError) setPinError(null);
                  }}
                  placeholder="••••"
                  className="w-full px-4 py-2.5 text-sm font-mono tabular-nums tracking-[0.35em] text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-white/65 mb-1.5">
                  {isEn ? 'Confirm New PIN' : 'ยืนยันรหัส PIN ใหม่'}
                </span>
                <input
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
                    if (pinError) setPinError(null);
                  }}
                  placeholder="••••"
                  className="w-full px-4 py-2.5 text-sm font-mono tabular-nums tracking-[0.35em] text-white placeholder:text-white/35 bg-black/30 border border-white/15 rounded-2xl focus:outline-none focus:border-[#FAF8EC]/60"
                />
              </label>
            </div>

            {pinError && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-rose-200 bg-rose-500/15 border border-rose-300/30 rounded-xl px-3.5 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pinError}</span>
              </div>
            )}

            {pinNotice && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-400/25 rounded-xl px-3.5 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pinNotice}</span>
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 text-xs sm:text-sm font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Save New PIN' : 'บันทึกรหัส PIN ใหม่'}
              </button>

              {!config.isDefaultPin && !resetConfirmOpen && (
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-white/55 hover:text-[#FAF8EC] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEn ? `Reset to ${DEFAULT_PIN}` : `รีเซ็ตกลับเป็น ${DEFAULT_PIN}`}
                </button>
              )}
            </div>
          </form>

          {/* Inline Reset to 0000 Confirmation */}
          {resetConfirmOpen && (
            <div className="glass-subpanel rounded-2xl p-4 space-y-2.5 text-xs animate-panel-enter">
              <p className="text-white/75 leading-relaxed">
                {isEn
                  ? `Reset your PIN lock back to ${DEFAULT_PIN}? None of your financial records will be affected.`
                  : `ยืนยันรีเซ็ตรหัส PIN กลับเป็นค่าเริ่มต้น ${DEFAULT_PIN}? ข้อมูลการเงินของคุณจะยังคงอยู่ครบถ้วน`}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(false)}
                  className="px-3 py-1.5 text-white/65 hover:text-white cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmResetDefault}
                  className="px-3.5 py-1.5 font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white rounded-full cursor-pointer whitespace-nowrap"
                >
                  {isEn ? `Confirm Reset (${DEFAULT_PIN})` : `ยืนยันรีเซ็ต (${DEFAULT_PIN})`}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
