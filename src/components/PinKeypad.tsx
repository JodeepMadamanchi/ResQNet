import React, {useCallback, useEffect, useState} from 'react';
import {useI18n} from '../contexts/I18nContext';

interface PinKeypadProps {
  title: string;
  demoHint: string;
  expectedPin: string;
  onSuccess: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
}

const KEYPAD_ROWS: (string | 'clear' | 'back')[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'back'],
];

export const PinKeypad: React.FC<PinKeypadProps> = ({
  title,
  demoHint,
  expectedPin,
  onSuccess,
  onCancel,
  cancelLabel,
}) => {
  const {t} = useI18n();
  const [digits, setDigits] = useState('');
  const [hasError, setHasError] = useState(false);

  const handleDigit = useCallback(
    (digit: string) => {
      if (digits.length >= 4) return;
      const next = digits + digit;
      setHasError(false);
      setDigits(next);

      if (next.length === 4) {
        if (next === expectedPin) {
          setTimeout(() => {
            setDigits('');
            setHasError(false);
            onSuccess();
          }, 80);
        } else {
          setTimeout(() => {
            setHasError(true);
            setDigits('');
          }, 120);
        }
      }
    },
    [digits, expectedPin, onSuccess],
  );

  const handleBackspace = useCallback(() => {
    setHasError(false);
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setHasError(false);
    setDigits('');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' && onCancel) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, onCancel]);

  return (
    <div className="w-full max-w-sm mx-auto">
      <h2 className="text-[22px] font-bold text-[#202923]">{title}</h2>

      {/* 4-Digit PIN Slots */}
      <div
        className="mt-5 grid grid-cols-4 gap-3"
        aria-label={title}
        role="status"
        aria-live="polite"
      >
        {[0, 1, 2, 3].map((slot) => {
          const filled = slot < digits.length;
          return (
            <div
              key={slot}
              className={`flex h-16 items-center justify-center rounded-xl border-2 font-mono text-[28px] font-bold transition-colors ${
                hasError
                  ? 'border-[#A94D48] bg-[#FBF2F1] text-[#A94D48]'
                  : filled
                    ? 'border-[#526B59] bg-[#EDF3EE] text-[#202923]'
                    : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#718477]'
              }`}
            >
              {filled ? '•' : ''}
            </div>
          );
        })}
      </div>

      {/* Wrong PIN Red Message */}
      {hasError && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-2.5 text-center text-[15px] font-bold text-[#A94D48]"
        >
          {t.security.wrongPinError}
        </p>
      )}

      {/* Large 0-9 Number Pad */}
      <div className="mt-5 grid grid-cols-3 gap-3">
        {KEYPAD_ROWS.flat().map((key) => {
          if (key === 'clear') {
            return (
              <button
                key="clear"
                type="button"
                onClick={handleClear}
                className="min-h-[58px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] text-[15px] font-bold text-[#4B584F] transition-colors hover:bg-[#E7E9E2] active:scale-[0.98] cursor-pointer"
              >
                {t.security.pinClearBtn}
              </button>
            );
          }
          if (key === 'back') {
            return (
              <button
                key="back"
                type="button"
                onClick={handleBackspace}
                className="min-h-[58px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] text-[15px] font-bold text-[#4B584F] transition-colors hover:bg-[#E7E9E2] active:scale-[0.98] cursor-pointer"
              >
                {t.security.pinBackBtn}
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleDigit(key)}
              className="min-h-[58px] rounded-xl border border-[#E3E5DF] bg-white font-mono text-[24px] font-bold text-[#202923] transition-colors hover:bg-[#EDF3EE] hover:border-[#526B59] active:bg-[#526B59] active:text-white cursor-pointer"
            >
              {key}
            </button>
          );
        })}
      </div>

      {/* Neat Demo PIN Hint & Optional Cancel */}
      <p className="mt-4 text-center text-[14px] font-semibold text-[#718477]">{demoHint}</p>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-4 min-h-[48px] w-full rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2.5 text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
        >
          {cancelLabel ?? t.common.close}
        </button>
      )}
    </div>
  );
};
