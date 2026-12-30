'use client';

import React, { useEffect } from 'react';
import { useAppContext } from './AppContext.tsx';

export type FeatureTheme =
  | 'eastern'
  | 'celestial-indigo'
  | 'velvet-mystique';

export function ThemeScope({
  featureTheme,
  children,
}: {
  featureTheme: FeatureTheme;
  children: React.ReactNode;
}) {
  const { easternVariant } = useAppContext();
  const resolvedTheme =
    featureTheme === 'eastern' ? easternVariant : featureTheme;

  useEffect(() => {
    if (document.documentElement.dataset.theme !== resolvedTheme) {
      document.documentElement.dataset.theme = resolvedTheme;
    }
  }, [resolvedTheme]);

  return (
    <div
      data-theme={resolvedTheme}
      className="min-h-screen bg-bg text-ink transition-colors duration-150"
    >
      {children}
    </div>
  );
}
