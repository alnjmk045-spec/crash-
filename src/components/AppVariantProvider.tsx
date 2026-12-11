'use client';
import { createContext, useContext } from 'react';
import type { AppVariant } from '@/lib/app-variant';

const AppVariantContext = createContext<AppVariant>('web');

/**
 * Carries the variant the server resolved (see src/lib/app-variant.ts) into
 * client components. The value is known at render time on the server, so the
 * first paint already matches: no flash of a money button that then vanishes.
 */
export function AppVariantProvider({ variant, children }: { variant: AppVariant; children: React.ReactNode }) {
  return <AppVariantContext.Provider value={variant}>{children}</AppVariantContext.Provider>;
}

export function useAppVariant(): AppVariant {
  return useContext(AppVariantContext);
}

export function useIsPlayBuild(): boolean {
  return useContext(AppVariantContext) === 'play';
}
