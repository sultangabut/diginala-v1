import { useEffect, useRef, useState } from 'react';

interface OtpStepProps {
  description: string;
  submitLabel: string;
  onVerify: (code: string) => void | Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
  onResend?: () => void | Promise<void>;
}

const OTP_LENGTH = 6;

export function OtpStep({
  description,
  submitLabel,
  onVerify,
  onCancel,
  cancelLabel = 'Kembali',
  onResend,
}: OtpStepProps) {
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const code = digits.join('');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (error) setError('');

    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const chars = clean.slice(0, OTP_LENGTH).split('');
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < OTP_LENGTH; i++) {
          next[i] = chars[i] ?? '';
        }
        return next;
      });
      const focusIdx = Math.min(chars.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      setDigits((prev) => {
        const next = [...prev];
        next[index - 1] = '';
        return next;
      });
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    if (error) setError('');
    setDigits(() => {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < pasted.length; i++) {
        next[i] = pasted[i];
      }
      return next;
    });
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Masukkan 6 digit angka kode OTP');
      return;
    }
    setError('');
    setIsSubmitting(true);
    Promise.resolve(onVerify(code))
      .then(() => setError(''))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Kode OTP tidak dapat diverifikasi.'))
      .finally(() => setIsSubmitting(false));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-[#525252] leading-relaxed">{description}</p>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-[#111111]">Kode OTP</legend>
        <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ke-${index + 1}`}
              maxLength={index === 0 ? OTP_LENGTH : 1}
              value={digit}
              onChange={(e) => updateDigit(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full h-11 sm:h-12 rounded-lg border border-[#d4d4d4] bg-white text-center text-base font-semibold tabular-nums text-[#111111] focus:border-[#171717] focus:outline-none transition-colors"
            />
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#9a3b26]">
          {error}
        </p>
      )}

      <div className="space-y-3 pt-1">
        <button
          type="submit"
          disabled={code.length !== OTP_LENGTH || isSubmitting}
          className="w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {isSubmitting ? 'Memverifikasi…' : submitLabel}
        </button>

        <div className="flex items-center justify-between gap-2 text-xs">
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="font-medium text-[#525252] hover:text-[#111111] transition-colors cursor-pointer"
            >
              {cancelLabel}
            </button>
          ) : (
            <span />
          )}

          <p className="text-[#6b6b6b] tabular-nums" aria-live="polite">
            {secondsLeft > 0 ? (
              `Kirim ulang (${secondsLeft} dtk)`
            ) : (
              <button
                type="button"
                disabled={isResending || !onResend}
                onClick={() => {
                  if (!onResend) return;
                  setIsResending(true);
                  Promise.resolve(onResend())
                    .then(() => {
                      setSecondsLeft(60);
                      setDigits(Array(OTP_LENGTH).fill(''));
                      setError('');
                      inputRefs.current[0]?.focus();
                    })
                    .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Kode OTP tidak dapat dikirim ulang.'))
                    .finally(() => setIsResending(false));
                }}
                className="font-semibold text-[#111111] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResending ? 'Mengirim…' : 'Kirim ulang'}
              </button>
            )}
          </p>
        </div>
      </div>
    </form>
  );
}
