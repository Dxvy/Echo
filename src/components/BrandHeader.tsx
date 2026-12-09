import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Logo } from './Logo.tsx';

interface BrandHeaderProps {
  subtitle?: string;
  actions?: ReactNode;
}

export function BrandHeader({ subtitle, actions }: BrandHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="border-b border-border-subtle bg-bg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-8">
        <div className="flex items-center gap-3">
          <Logo className="h-9 w-7 text-primary" />
          <div className="flex flex-col lg:flex-row lg:items-baseline lg:gap-3">
            <span className="text-2xl font-bold">{t('app.name')}</span>
            {subtitle ? <span className="text-sm text-muted">{subtitle}</span> : null}
          </div>
        </div>
        {actions}
      </div>
    </header>
  );
}
