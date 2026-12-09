export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

const BASE =
  'inline-flex min-h-touch items-center justify-center gap-2 rounded-control px-5 py-2 text-base font-bold transition-colors';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-90',
  secondary:
    'border-(length:--border-width) border-primary bg-bg text-primary hover:bg-primary-tint',
  // No text color: inherits, so callers can tint it
  quiet: 'border-(length:--border-width) border-border-subtle bg-bg hover:bg-surface',
};

export function buttonClass(variant: ButtonVariant, extra?: string): string {
  return [BASE, VARIANTS[variant], extra].filter(Boolean).join(' ');
}
