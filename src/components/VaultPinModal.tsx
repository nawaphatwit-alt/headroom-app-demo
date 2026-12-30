import { useEffect, useState } from 'react';
import { Delete, KeyRound, Lock, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { AppLanguage } from '../types/debt';
import {
  CoverSecurityConfig,
  verifyPin as verifyAppCoverPin,
} from '../utils/pinSecurity';
import {
  clearVaultPinConfig,
  isValidVaultPin,
  setVaultPinCode,
  VaultPinConfig,
  verifyVaultPin,
} from '../utils/vaultPinSecurity';
import { ModalPortal } from './ModalPortal';

export type VaultPinModalMode = 'unlock' | 'setup' | 'change';

interface VaultPinModalProps {
  isOpen: boolean;
  mode: VaultPinModalMode;
  lang: AppLanguage;
  vaultPinConfig: VaultPinConfig;
  coverConfig: CoverSecurityConfig;
  onClose: () => void;
  onConfigChange: (next: VaultPinConfig) => void;
  onUnlocked?: (next: VaultPinConfig) => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const;

export function VaultPinModal({
  isOpen,
  mode,
  lang,
  vaultPinConfig,
  coverConfig,
  onClose,
  onConfigChange,
  onUnlocked,
}: VaultPinModalProps) {
  const isEn = lang === 'en';
  const [flow, setFlow] = useState<'unlock' | 'setup_first' | 'setup_confirm' | 'change_current' | 'reset'>(
    'unlock'
  );
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [resetText, setResetText] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setFirstPin('');
    setResetText('');
    setError('');
    setShaking(false);
    if (mode === 'change' && vaultPinConfig.isConfigured) {
      setFlow('change_current');
    } else if (!vaultPinConfig.isConfigured || mode === 'setup') {
      setFlow('setup_first');
    } else {
      setFlow('unlock');
    }
  }, [isOpen, mode, vaultPinConfig.isConfigured]);

  const triggerShake = (message: string) => {
    setError(message);
    setShaking(true);
    window.setTimeout(() => setShaking(false), 360);
  };

  const handleDigitComplete = (completed: string) => {
    if (flow === 'unlock') {
      if (verifyVaultPin(completed, vaultPinConfig)) {
        setPin('');
        setError('');
        onUnlocked?.(vaultPinConfig);
      } else {
        setPin('');
        triggerShake(
          isEn
            ? 'Incorrect Vault PIN. Try again.'
            : 'รหัสตู้เซฟไม่ถูกต้อง กรุณาลองใหม่'
        );
      }
      return;
    }

    if (flow === 'change_current') {
      if (verifyVaultPin(completed, vaultPinConfig)) {
        setPin('');
        setError('');
        setFlow('setup_first');
      } else {
        setPin('');
        triggerShake(
          isEn
            ? 'Current Vault PIN does not match.'
            : 'รหัสตู้เซฟปัจจุบันไม่ถูกต้อง'
        );
      }
      return;
    }

    if (flow === 'setup_first') {
      setFirstPin(completed);
      setPin('');
      setError('');
      setFlow('setup_confirm');
      return;
    }

    if (flow === 'setup_confirm') {
      if (completed !== firstPin) {
        setPin('');
        setFirstPin('');
        setFlow('setup_first');
        triggerShake(
          isEn
            ? 'PINs did not match. Please enter your new 4-digit PIN again.'
            : 'รหัสยืนยันไม่ตรงกัน กรุณาตั้งรหัส 4 หลักใหม่อีกครั้ง'
        );
        return;
      }
      const next = setVaultPinCode(completed);
      onConfigChange(next);
      setPin('');
      setFirstPin('');
      setError('');
      if (mode === 'change') {
        onClose();
      } else {
        onUnlocked?.(next);
      }
    }
  };

  const pushDigit = (digit: string) => {
    if (flow === 'reset') return;
    if (pin.length >= 4) return;
    const next = `${pin}${digit}`;
    setPin(next);
    if (error) setError('');
    if (next.length === 4) {
      window.setTimeout(() => handleDigitComplete(next), 90);
    }
  };

  const popDigit = () => {
    if (flow === 'reset') return;
    setPin((prev) => prev.slice(0, -1));
    if (error) setError('');
  };

  useEffect(() => {
    if (!isOpen || flow === 'reset') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleConfirmReset = () => {
    if (coverConfig.pinEnabled) {
      if (!isValidVaultPin(resetText.trim()) || !verifyAppCoverPin(resetText.trim(), coverConfig)) {
        triggerShake(
          isEn
            ? 'App Cover PIN is incorrect. Enter your main 4-digit app PIN to reset.'
            : 'รหัสผ่านเข้าแอปหลักไม่ถูกต้อง กรุณากรอกรหัสเข้าแอป 4 หลักเพื่อยืนยัน'
        );
        return;
      }
    } else if (resetText.trim().toUpperCase() !== 'RESET') {
      triggerShake(
        isEn ? 'Type RESET to confirm clearing Vault PIN.' : 'กรุณาพิมพ์คำว่า RESET เพื่อยืนยันการล้างรหัสตู้เซฟ'
      );
      return;
    }

    const cleared = clearVaultPinConfig();
    onConfigChange(cleared);
    setResetText('');
    setPin('');
    setFirstPin('');
    setError('');
    setFlow('setup_first');
  };

  if (!isOpen) return null;

  const title =
    flow === 'reset'
      ? isEn
        ? 'Reset Secret Vault PIN'
        : 'รีเซ็ตรหัสตู้เซฟเงินฉุกเฉิน'
      : flow === 'change_current'
      ? isEn
        ? 'Enter Current Vault PIN'
        : 'กรอกรหัสตู้เซฟปัจจุบัน'
      : flow === 'setup_first'
      ? mode === 'change'
        ? isEn
          ? 'Set New 4-Digit Vault PIN'
          : 'ตั้งรหัสตู้เซฟใหม่ 4 หลัก'
        : isEn
        ? 'Create Secret Vault PIN'
        : 'ตั้งรหัสตู้เซฟเงินฉุกเฉิน (4 หลัก)'
      : flow === 'setup_confirm'
      ? isEn
        ? 'Confirm Your 4-Digit Vault PIN'
        : 'ยืนยันรหัสตู้เซฟอีกครั้ง'
      : isEn
      ? 'Unlock Secret Emergency Vault'
      : 'กรอกรหัสเพื่อเปิดตู้เซฟเงินฉุกเฉิน';

  const subtitle =
    flow === 'reset'
      ? isEn
        ? 'Your emergency accounts stay completely intact. Only the Vault PIN will be cleared.'
        : 'ข้อมูลบัญชีเงินสำรองจะไม่ถูกลบ ระบบจะรีเซ็ตเฉพาะรหัสเปิดตู้เซฟเท่านั้น'
      : flow === 'setup_first'
      ? isEn
        ? 'Separate from your main app PIN. Required every time you open the Emergency Vault.'
        : 'แยกต่างหากจากรหัสเข้าแอปหลัก ใช้ทุกครั้งเมื่อกดเปิดดูหรืออัปเดตเงินฉุกเฉิน'
      : flow === 'setup_confirm'
      ? isEn
        ? 'Re-enter the same 4 digits to lock your Emergency Vault.'
        : 'กรอกรหัส 4 หลักเดิมซ้ำอีกครั้งเพื่อยืนยันการตั้งค่า'
      : flow === 'change_current'
      ? isEn
        ? 'Verify your current Vault PIN before choosing a new code.'
        : 'ยืนยันรหัสตู้เซฟเดิมก่อนตั้งรหัสใหม่'
      : isEn
      ? 'Separate 4-digit PIN — locks automatically when closed.'
      : 'รหัส PIN 4 หลักแยกเฉพาะตู้เซฟ · ล็อกอัตโนมัติทันทีเมื่อปิดหน้าต่าง';

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="no-print fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/82 backdrop-blur-md overflow-y-auto"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-pin-modal-title"
      >
        <div
          className={`w-full sm:max-w-sm glass-window rounded-t-[28px] sm:rounded-[28px] p-6 space-y-5 animate-panel-enter ${
            shaking ? 'animate-shake' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] flex items-center justify-center shrink-0">
              {flow === 'setup_first' || flow === 'setup_confirm' ? (
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              ) : flow === 'reset' ? (
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'ปิด'}
              className="w-8 h-8 rounded-full bg-slate-900/[0.07] dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-900 dark:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1">
            <h2 id="vault-pin-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-white/55 leading-relaxed">{subtitle}</p>
          </div>

          {flow === 'reset' ? (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="block text-xs text-slate-700 dark:text-white/70">
                  {coverConfig.pinEnabled
                    ? isEn
                      ? 'Main App Cover PIN (4 digits)'
                      : 'กรอกรหัสเข้าแอปหลัก 4 หลักเพื่อยืนยัน'
                    : isEn
                    ? 'Type RESET to continue'
                    : 'พิมพ์คำว่า RESET เพื่อยืนยัน'}
                </span>
                <input
                  type={coverConfig.pinEnabled ? 'password' : 'text'}
                  inputMode={coverConfig.pinEnabled ? 'numeric' : 'text'}
                  maxLength={coverConfig.pinEnabled ? 4 : 12}
                  value={resetText}
                  onChange={(e) => {
                    setResetText(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={coverConfig.pinEnabled ? '••••' : 'RESET'}
                  autoFocus
                  className="w-full px-4 py-3 text-center font-mono text-base tracking-widest text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 bg-white/80 dark:bg-black/35 border border-slate-900/15 dark:border-white/15 rounded-2xl focus:outline-none focus:border-sky-500/70 dark:focus:border-[#FAF8EC]/60"
                />
              </label>

              {error && <p className="text-xs text-rose-700 dark:text-rose-300 text-center">{error}</p>}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetText('');
                    setError('');
                    setFlow('unlock');
                  }}
                  className="flex-1 py-2.5 text-xs font-medium text-slate-700 dark:text-white/75 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Back' : 'ย้อนกลับ'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="flex-1 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-[#FAF8EC] text-white dark:text-[#181816] hover:bg-slate-800 dark:hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  {isEn ? 'Reset & Set New PIN' : 'ยืนยันและตั้งรหัสใหม่'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 4-Digit PIN Slot Indicator */}
              <div
                className="flex items-center justify-center gap-3.5 py-2"
                aria-label={isEn ? '4-digit PIN progress' : 'ช่องกรอกรหัส 4 หลัก'}
              >
                {[0, 1, 2, 3].map((idx) => {
                  const filled = idx < pin.length;
                  return (
                    <div
                      key={idx}
                      className={`w-12 h-13 rounded-2xl border flex items-center justify-center transition-all duration-150 ${
                        filled
                          ? 'bg-sky-500/12 dark:bg-[#FAF8EC]/15 border-sky-600 dark:border-[#FAF8EC] text-sky-700 dark:text-[#FAF8EC]'
                          : 'bg-white/80 dark:bg-black/30 border-slate-900/15 dark:border-white/14 text-slate-400 dark:text-white/25'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
                          filled ? 'bg-sky-600 dark:bg-[#FAF8EC] scale-100' : 'bg-slate-900/15 dark:bg-white/20 scale-75'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {error ? (
                <p className="text-xs text-rose-700 dark:text-rose-300 text-center min-h-[18px]">{error}</p>
              ) : (
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-white/45 min-h-[18px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300/80" aria-hidden="true" />
                  <span>
                    {isEn ? 'Salted SHA-256 · Stored locally only' : 'เข้ารหัส SHA-256 แยกเก็บเฉพาะในเครื่อง'}
                  </span>
                </div>
              )}

              {/* Tactile Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {KEYPAD_KEYS.map((key) => {
                  if (key === 'clear') {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPin('');
                          setError('');
                        }}
                        className="h-12 rounded-2xl bg-white/55 dark:bg-white/[0.04] hover:bg-slate-900/10 dark:hover:bg-white/[0.1] text-xs font-medium text-slate-600 dark:text-white/60 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        {isEn ? 'Clear' : 'ล้าง'}
                      </button>
                    );
                  }
                  if (key === 'back') {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={popDigit}
                        aria-label={isEn ? 'Backspace' : 'ลบตัวเลข'}
                        className="h-12 rounded-2xl bg-white/55 dark:bg-white/[0.04] hover:bg-slate-900/10 dark:hover:bg-white/[0.1] text-slate-700 dark:text-white/70 hover:text-slate-950 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Delete className="w-4 h-4" aria-hidden="true" />
                      </button>
                    );
                  }
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => pushDigit(key)}
                      className="h-12 rounded-2xl bg-slate-900/[0.06] dark:bg-white/[0.07] hover:bg-slate-900/12 dark:hover:bg-white/[0.14] active:scale-[0.97] font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white transition-all cursor-pointer"
                    >
                      {key}
                    </button>
                  );
                })}
              </div>

              {/* Forgot PIN link in Unlock / Change Current mode */}
              {(flow === 'unlock' || flow === 'change_current') && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setResetText('');
                      setFlow('reset');
                    }}
                    className="text-xs text-slate-500 dark:text-white/50 hover:text-sky-700 dark:hover:text-[#FAF8EC] hover:underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Forgot Vault PIN?' : 'ลืมรหัสตู้เซฟเงินฉุกเฉิน?'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
