/**
 * FORTRESS DESIGN STUDIO tokens.
 *
 * Brand-level design values live in the Setting table under one key: no new
 * table, no migration. The site reads them through `getDesignTokens()` and
 * `designCssVariables()`, so the lead wires one provider and every surface
 * follows.
 */
import { prisma } from './db';

export const DESIGN_KEY = 'design.tokens';

export type DesignTokens = {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  radius: number;
  logoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
};

export const DEFAULT_TOKENS: DesignTokens = {
  primary: '#c8a24a',
  accent: '#f0d48a',
  background: '#07070a',
  surface: '#12121a',
  text: '#f5f5f7',
  radius: 16,
  logoUrl: '',
  heroTitle: '',
  heroSubtitle: ''
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value);
}

export function sanitizeTokens(input: unknown): DesignTokens {
  const raw = (input ?? {}) as Partial<Record<keyof DesignTokens, unknown>>;
  const pick = (key: keyof DesignTokens, fallback: string) => (isHex(raw[key]) ? (raw[key] as string) : fallback);
  const radius = typeof raw.radius === 'number' && Number.isFinite(raw.radius) ? Math.min(40, Math.max(0, Math.round(raw.radius))) : DEFAULT_TOKENS.radius;
  const str = (key: keyof DesignTokens, fallback: string, max = 200) =>
    typeof raw[key] === 'string' ? (raw[key] as string).slice(0, max) : fallback;
  return {
    primary: pick('primary', DEFAULT_TOKENS.primary),
    accent: pick('accent', DEFAULT_TOKENS.accent),
    background: pick('background', DEFAULT_TOKENS.background),
    surface: pick('surface', DEFAULT_TOKENS.surface),
    text: pick('text', DEFAULT_TOKENS.text),
    radius,
    // Only https or same-site paths: a logo URL is rendered in the header.
    logoUrl: /^(https:\/\/|\/)/.test(str('logoUrl', '')) ? str('logoUrl', '') : '',
    heroTitle: str('heroTitle', '', 120),
    heroSubtitle: str('heroSubtitle', '', 200)
  };
}

export async function getDesignTokens(): Promise<DesignTokens> {
  const row = await prisma.setting.findUnique({ where: { key: DESIGN_KEY } }).catch(() => null);
  return sanitizeTokens(row?.value ?? null);
}

/** CSS custom properties the layout provider can drop on :root. */
export function designCssVariables(tokens: DesignTokens): Record<string, string> {
  return {
    '--fx-primary': tokens.primary,
    '--fx-accent': tokens.accent,
    '--fx-bg': tokens.background,
    '--fx-surface': tokens.surface,
    '--fx-text': tokens.text,
    '--fx-radius': `${tokens.radius}px`
  };
}
