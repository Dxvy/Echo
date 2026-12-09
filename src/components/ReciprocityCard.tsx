import { useTranslation } from 'react-i18next';
import { reciprocity } from '../core/stats.ts';
import type { Comparison } from '../core/types.ts';

interface ReciprocityCardProps {
  /** The whole export, not the filtered view: the rate describes the account itself */
  comparison: Comparison;
  className?: string;
}

export function ReciprocityCard({ comparison, className }: ReciprocityCardProps) {
  const { t, i18n } = useTranslation();
  const stats = reciprocity(comparison);
  if (!stats) return null;

  const rate = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 });
  return (
    <section
      aria-label={t('stats.reciprocity')}
      className={`flex flex-col gap-1 rounded-card border border-border-subtle bg-bg p-5 ${className ?? ''}`}
    >
      <span className="text-muted">{t('stats.reciprocity')}</span>
      <span className="text-3xl font-bold">{rate.format(stats.rate)}</span>
      <span className="text-sm text-muted">
        {t('stats.reciprocityDetail', { mutuals: stats.mutuals, following: stats.following })}
      </span>
    </section>
  );
}
