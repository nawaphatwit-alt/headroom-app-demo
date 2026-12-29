import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserRound,
} from 'lucide-react';
import { AppLanguage } from '../types/debt';
import { compressImageFile } from '../utils/imageUpload';
import {
  CoverSecurityConfig,
  DEFAULT_PIN,
  isValidFourDigitPin,
  verifyPin,
} from '../utils/pinSecurity';
import {
  DEFAULT_VISUAL_THEME_ID,
  ResolvedVisualTheme,
  ThemeSaveResult,
  VISUAL_THEME_PRESETS,
  VisualThemeConfig,
  VisualThemePresetId,
} from '../utils/visualTheme';
import { SpotlightPanel } from './FintechPrimitives';

interface SettingsTabProps {
  lang: AppLanguage;
  config: CoverSecurityConfig;
  visualTheme: VisualThemeConfig;
  resolvedTheme: ResolvedVisualTheme;
  onSelectThemePreset: (presetId: VisualThemePresetId) => void;
  onSetCustomCover: (dataUrl: string | null) => ThemeSaveResult;
  onSetCustomBackdrop: (dataUrl: string | null) => ThemeSaveResult;
  onResetVisualTheme: () => void;
  onSaveWelcomeProfile: (displayName: string, greetingText: string) => void;
  onChangePin: (newPin: string) => void;
  onTogglePinEnabled: (enabled: boolean) => void;
  onResetPinToDefault: () => void;
  onLockNow: () => void;
}

export function SettingsTab({
  lang,
  config,
  visualTheme,
  resolvedTheme,
  onSelectThemePreset,
  onSetCustomCover,
  onSetCustomBackdrop,
  onResetVisualTheme,
  onSaveWelcomeProfile,
  onChangePin,
  onTogglePinEnabled,
  onResetPinToDefault,
  onLockNow,
}: SettingsTabProps) {
  const isEn = lang === 'en';

  // Visual theme & custom image upload state
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const backdropInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<'cover' | 'backdrop' | null>(null);
  const [themeNotice, setThemeNotice] = useState<string | null>(null);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [coverPreviewFailed, setCoverPreviewFailed] = useState(false);
  const [backdropPreviewFailed, setBackdropPreviewFailed] = useState(false);

  useEffect(() => {
    setCoverPreviewFailed(false);
  }, [resolvedTheme.coverUrl]);

  useEffect(() => {
    setBackdropPreviewFailed(false);
  }, [resolvedTheme.backdropUrl]);

  const showThemeFeedback = (message: string) => {
    setThemeError(null);
    setThemeNotice(message);
    window.setTimeout(() => {
      setThemeNotice((prev) => (prev === message ? null : prev));
    }, 4000);
  };

  const handleSelectPresetClick = (presetId: VisualThemePresetId, presetLabel: string) => {
    setThemeError(null);
    onSelectThemePreset(presetId);
    showThemeFeedback(
      isEn
        ? `Switched theme to ${presetLabel}.`
        : `เปลี่ยนธีมเป็น "${presetLabel}" แล้ว`
    );
  };

  const handleUploadImage = async (
    slot: 'cover' | 'backdrop',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setThemeError(null);
    setThemeNotice(null);
    setUploadingSlot(slot);

    try {
      const maxDimension = slot === 'cover' ? 1600 : 1280;
      const quality = slot === 'cover' ? 0.8 : 0.72;
      const compressed = await compressImageFile(file, maxDimension, quality);
      const result =
        slot === 'cover'
          ? onSetCustomCover(compressed)
          : onSetCustomBackdrop(compressed);

      if (!result.ok) {
        setThemeError(
          result.quotaExceeded
            ? isEn
              ? 'Browser storage is full. Try removing an existing custom image or choosing a smaller photo.'
              : 'พื้นที่จัดเก็บในเบราว์เซอร์เต็ม กรุณาลบรูปส่วนตัวเดิมหรือเลือกภาพที่มีขนาดเล็กลง'
            : isEn
            ? 'Could not save the image locally.'
            : 'ไม่สามารถบันทึกรูปภาพลงในเครื่องได้'
        );
        return;
      }

      showThemeFeedback(
        slot === 'cover'
          ? isEn
            ? 'Custom lock screen cover saved.'
            : 'อัปเดตภาพหน้าปกล็อกรหัสส่วนตัวแล้ว'
          : isEn
          ? 'Custom workspace backdrop saved.'
          : 'อัปเดตภาพพื้นหลังในแอปเรียบร้อยแล้ว'
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : isEn
          ? 'Please choose a valid image file (JPG, PNG, WebP).'
          : 'กรุณาเลือกไฟล์รูปภาพที่ถูกต้อง (JPG, PNG, WebP)';
      setThemeError(message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleMirrorCoverToBackdrop = () => {
    if (!visualTheme.customCoverImage) return;
    setThemeError(null);
    const result = onSetCustomBackdrop(visualTheme.customCoverImage);
    if (!result.ok) {
      setThemeError(
        isEn
          ? 'Browser storage is full. Could not copy cover photo to backdrop.'
          : 'พื้นที่จัดเก็บในเบราว์เซอร์เต็ม ไม่สามารถคัดลอกภาพหน้าปกมาใช้เป็นพื้นหลังได้'
      );
      return;
    }
    showThemeFeedback(
      isEn
        ? 'Workspace backdrop now matches your cover photo.'
        : 'ตั้งค่าพื้นหลังให้ใช้รูปเดียวกับหน้าปกแล้ว'
    );
  };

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

  const hasCustomOverrides =
    resolvedTheme.isCustomCover || resolvedTheme.isCustomBackdrop;
  const canResetTheme =
    visualTheme.presetId !== DEFAULT_VISUAL_THEME_ID || hasCustomOverrides;

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Row 1: Settings Hero Header & Quick Lock Action */}
      <SpotlightPanel className="rounded-[28px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/55">
            <span>{isEn ? 'Cover, Theme & Device Security' : 'หน้าปก ธีมภาพ และความปลอดภัยในเครื่อง'}</span>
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
            {isEn ? 'Theme, Cover & PIN Settings' : 'ตั้งค่าธีมภาพ หน้าปก และรหัสผ่าน'}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 max-w-2xl">
            {isEn
              ? 'Switch between curated nocturnal themes, upload your own cover and workspace backdrop photos, and manage your 4-digit offline PIN lock.'
              : 'สลับชุดธีมภาพโทนมืด อัปโหลดรูปหน้าปกและพื้นหลังส่วนตัวจากเครื่อง ปรับชื่อทักทาย และจัดการรหัสผ่าน 4 หลักแบบออฟไลน์ในเครื่อง'}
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

      {/* Row 2: Visual Atmosphere Studio (4 Curated Presets + Custom Cover & Backdrop Upload) */}
      <section className="glass-panel rounded-[28px] p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white/[0.08] text-[#FAF8EC] flex items-center justify-center shrink-0 mt-0.5">
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'Cover & Backdrop Theme' : 'ธีมภาพหน้าปกและพื้นหลังในแอป'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/55">
                <span>
                  {isEn ? resolvedTheme.preset.nameEn : resolvedTheme.preset.nameTh}
                </span>
                {hasCustomOverrides && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FAF8EC]">
                      {resolvedTheme.isCustomCover && resolvedTheme.isCustomBackdrop
                        ? isEn
                          ? 'Custom cover & backdrop active'
                          : 'กำลังใช้ภาพส่วนตัวทั้งหน้าปกและพื้นหลัง'
                        : resolvedTheme.isCustomCover
                        ? isEn
                          ? 'Custom cover photo active'
                          : 'กำลังใช้ภาพหน้าปกส่วนตัว'
                        : isEn
                        ? 'Custom backdrop active'
                        : 'กำลังใช้ภาพพื้นหลังส่วนตัว'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {canResetTheme && (
            <button
              type="button"
              onClick={() => {
                onResetVisualTheme();
                showThemeFeedback(
                  isEn
                    ? 'Restored default Executive Lounge theme.'
                    : 'คืนค่ากลับเป็นธีมเริ่มต้น (ห้องวางแผนการเงินยามค่ำคืน) แล้ว'
                );
              }}
              className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-[#FAF8EC] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Reset to Default Theme' : 'คืนค่าธีมเริ่มต้น'}</span>
            </button>
          )}
        </div>

        {/* Curated Bundled Theme Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {VISUAL_THEME_PRESETS.map((preset) => {
            const isBaseActive = visualTheme.presetId === preset.id;
            const isExactPresetActive = isBaseActive && !hasCustomOverrides;
            const label = isEn ? preset.nameEn : preset.nameTh;
            const subtitle = isEn ? preset.subtitleEn : preset.subtitleTh;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPresetClick(preset.id, label)}
                aria-pressed={isExactPresetActive}
                className={`group text-left rounded-2xl overflow-hidden border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FAF8EC] ${
                  isExactPresetActive
                    ? 'border-[#FAF8EC]/75 bg-white/[0.08] shadow-[0_0_24px_rgba(250,248,236,0.12)]'
                    : isBaseActive
                    ? 'border-white/30 bg-white/[0.05] hover:border-white/45'
                    : 'border-white/12 bg-black/25 hover:border-white/30 hover:bg-white/[0.05]'
                }`}
              >
                {/* Cover + Backdrop Dual Thumbnail */}
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141311]">
                  <img
                    src={preset.coverUrl}
                    alt={isEn ? preset.coverAltEn : preset.coverAltTh}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#11100E]/85 via-[#11100E]/20 to-transparent pointer-events-none"
                    aria-hidden="true"
                  />

                  {/* Matching Backdrop Corner Swatch */}
                  <div
                    className="absolute bottom-2.5 right-2.5 w-12 h-7 rounded-lg overflow-hidden border border-white/25 shadow-md bg-[#141311]"
                    title={isEn ? 'Matching app backdrop' : 'ภาพพื้นหลังคู่กัน'}
                  >
                    <img
                      src={preset.backdropUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover scale-110 blur-[1px]"
                    />
                  </div>

                  {/* Active Selection Checkmark */}
                  {isExactPresetActive && (
                    <span
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#FAF8EC] text-[#181816] inline-flex items-center justify-center shadow-sm"
                      aria-hidden="true"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  )}
                </div>

                {/* Clean Text Label */}
                <div className="p-3.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      {label}
                    </span>
                    {isExactPresetActive && (
                      <span className="text-[11px] font-medium text-[#FAF8EC] shrink-0">
                        {isEn ? 'Active' : 'ใช้งานอยู่'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/55 truncate">{subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Upload Controls (Independent Lock Cover & App Backdrop) */}
        <div className="pt-5 border-t border-white/10 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {isEn ? 'Upload Your Own Photos' : 'อัปโหลดรูปส่วนตัวจากเครื่อง'}
              </h3>
              <p className="text-xs text-white/55 mt-0.5">
                {isEn
                  ? 'JPG, PNG, or WebP (up to 10MB). Automatically resized & compressed locally for fast offline loading.'
                  : 'รองรับ JPG, PNG หรือ WebP (ไม่เกิน 10MB) ระบบย่อและบีบอัดให้อัตโนมัติในเครื่อง ใช้งานออฟไลน์ได้ทันที'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Slot 1: Lock Screen Cover Photo */}
            <div className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="relative w-28 sm:w-32 aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#141311] shrink-0">
                  {!coverPreviewFailed ? (
                    <img
                      src={resolvedTheme.coverUrl}
                      alt={isEn ? resolvedTheme.coverAltEn : resolvedTheme.coverAltTh}
                      referrerPolicy="no-referrer"
                      onError={() => setCoverPreviewFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div
                      className="w-full h-full bg-gradient-to-br from-[#211E1A] via-[#141311] to-[#0D0C0B]"
                      aria-hidden="true"
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-r from-[#11100E]/75 via-transparent to-[#11100E]/30 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-white">
                    {isEn ? 'Lock Screen Cover' : 'ภาพหน้าปกล็อกรหัส'}
                  </div>
                  <p className="text-xs text-white/55 leading-relaxed">
                    {resolvedTheme.isCustomCover
                      ? isEn
                        ? 'Using your custom uploaded photo with automatic dark text contrast scrim.'
                        : 'กำลังใช้ภาพส่วนตัวของคุณ (มีเลเยอร์เงาเข้มช่วยให้อ่านข้อความชัดอัตโนมัติ)'
                      : isEn
                      ? `Using "${resolvedTheme.preset.nameEn}" preset cover.`
                      : `กำลังใช้ภาพหน้าปกของธีม "${resolvedTheme.preset.nameTh}"`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadImage('cover', e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingSlot !== null}
                  onClick={() => coverInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white disabled:opacity-50 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {uploadingSlot === 'cover'
                      ? isEn
                        ? 'Compressing...'
                        : 'กำลังปรับขนาดภาพ...'
                      : isEn
                      ? 'Upload Cover Photo'
                      : 'อัปโหลดรูปหน้าปก'}
                  </span>
                </button>

                {resolvedTheme.isCustomCover && (
                  <button
                    type="button"
                    disabled={uploadingSlot !== null}
                    onClick={() => {
                      onSetCustomCover(null);
                      showThemeFeedback(
                        isEn
                          ? 'Cover reverted to selected theme image.'
                          : 'กลับไปใช้ภาพหน้าปกของธีมที่เลือกแล้ว'
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs text-white/65 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Use Theme Image' : 'ใช้ภาพของธีม'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Slot 2: App Workspace Backdrop Photo */}
            <div className="glass-subpanel rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="relative w-28 sm:w-32 aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#141311] shrink-0">
                  {!backdropPreviewFailed ? (
                    <img
                      src={resolvedTheme.backdropUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setBackdropPreviewFailed(true)}
                      className="w-full h-full object-cover object-center scale-110 blur-[2px] opacity-80"
                    />
                  ) : (
                    <div
                      className="w-full h-full bg-gradient-to-br from-[#211E1A] via-[#141311] to-[#0D0C0B]"
                      aria-hidden="true"
                    />
                  )}
                  {/* Mini smoked-glass window indicator showing how backdrop frames the app */}
                  <div
                    className="absolute inset-2 rounded-md bg-[#181715]/60 border border-white/20 backdrop-blur-[2px] pointer-events-none"
                    aria-hidden="true"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-white">
                    {isEn ? 'App Workspace Backdrop' : 'ภาพพื้นหลังในแอป'}
                  </div>
                  <p className="text-xs text-white/55 leading-relaxed">
                    {resolvedTheme.isCustomBackdrop
                      ? isEn
                        ? 'Using your custom backdrop softly blurred behind the smoked-glass workspace.'
                        : 'กำลังใช้ภาพส่วนตัวของคุณแบบเบลอนุ่มๆ ด้านหลังหน้าต่างแอป'
                      : isEn
                      ? `Using "${resolvedTheme.preset.nameEn}" atmospheric backdrop.`
                      : `กำลังใช้ภาพพื้นหลังของธีม "${resolvedTheme.preset.nameTh}"`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={backdropInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadImage('backdrop', e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingSlot !== null}
                  onClick={() => backdropInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAF8EC] text-[#181816] hover:bg-white disabled:opacity-50 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {uploadingSlot === 'backdrop'
                      ? isEn
                        ? 'Compressing...'
                        : 'กำลังปรับขนาดภาพ...'
                      : isEn
                      ? 'Upload Backdrop'
                      : 'อัปโหลดรูปพื้นหลัง'}
                  </span>
                </button>

                {visualTheme.customCoverImage &&
                  visualTheme.customBackdropImage !== visualTheme.customCoverImage && (
                    <button
                      type="button"
                      disabled={uploadingSlot !== null}
                      onClick={handleMirrorCoverToBackdrop}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white/80 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Same as Cover' : 'ใช้รูปเดียวกับหน้าปก'}</span>
                    </button>
                  )}

                {resolvedTheme.isCustomBackdrop && (
                  <button
                    type="button"
                    disabled={uploadingSlot !== null}
                    onClick={() => {
                      onSetCustomBackdrop(null);
                      showThemeFeedback(
                        isEn
                          ? 'Backdrop reverted to selected theme image.'
                          : 'กลับไปใช้ภาพพื้นหลังของธีมที่เลือกแล้ว'
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs text-white/65 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Use Theme Image' : 'ใช้ภาพของธีม'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {themeError && (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-rose-200 bg-rose-500/15 border border-rose-300/30 rounded-xl px-3.5 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{themeError}</span>
            </div>
          )}

          {themeNotice && (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-400/25 rounded-xl px-3.5 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{themeNotice}</span>
            </div>
          )}
        </div>
      </section>

      {/* Row 3: Two-Column Workspace (Welcome Name & Live Cover Preview | 4-Digit PIN Manager) */}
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

          {/* Live Mini Cover Preview (synced with selected theme or custom upload) */}
          <div className="relative rounded-2xl overflow-hidden border border-white/15 h-40 sm:h-44 flex flex-col justify-between p-5 bg-[#141311]">
            {!coverPreviewFailed ? (
              <img
                src={resolvedTheme.coverUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setCoverPreviewFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-75 pointer-events-none transition-opacity duration-200"
              />
            ) : (
              <div
                className="absolute inset-0 bg-gradient-to-br from-[#211E1A] via-[#141311] to-[#0D0C0B] pointer-events-none"
                aria-hidden="true"
              />
            )}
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
