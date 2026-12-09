import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buttonClass } from './button.ts';

interface ConfirmButtonProps {
  children: ReactNode;
  /** Accessible name of the first button when its visible text is not explicit enough */
  label?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  className?: string;
}

const DANGER =
  'border-(length:--border-width) border-one-way bg-bg text-one-way hover:bg-one-way-tint';

// Destructive actions take two clicks, confirmed inline (no blocking browser dialog)
export function ConfirmButton({
  children,
  label,
  confirmLabel,
  cancelLabel,
  onConfirm,
  className,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  // Keyboard focus follows the step: onto "confirm", then back after a cancel
  useEffect(() => {
    if (confirming) confirmButton.current?.focus();
    else if (wasConfirming.current) firstButton.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  if (!confirming) {
    return (
      <button
        ref={firstButton}
        type="button"
        aria-label={label}
        className={buttonClass('quiet', `${DANGER} ${className ?? ''}`)}
        onClick={() => {
          setConfirming(true);
        }}
      >
        {children}
      </button>
    );
  }

  return (
    <span className={`flex flex-wrap gap-2 ${className ?? ''}`}>
      <button
        ref={confirmButton}
        type="button"
        className={buttonClass('quiet', 'border-one-way bg-one-way text-bg hover:opacity-90')}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        className={buttonClass('quiet')}
        onClick={() => {
          setConfirming(false);
        }}
      >
        {cancelLabel}
      </button>
    </span>
  );
}
