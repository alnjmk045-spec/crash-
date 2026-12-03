import { z } from 'zod';

export const APP_UPDATE_KEY = 'app_update';

/** Defaults mirror the APK that ships in public/downloads. */
export const APP_UPDATE_DEFAULT = {
  versionCode: 3,
  versionName: '3.2.0',
  url: '/downloads/fortress-v3.apk',
  changelog: '',
  force: false
};

export type AppUpdate = typeof APP_UPDATE_DEFAULT;

/**
 * The installed app only trusts a same-host https URL, so the APK must be a file
 * served from this site: /downloads/<name>.apk. No external hosts, no traversal.
 */
export function isApkPath(url: string): boolean {
  return /^\/downloads\/[A-Za-z0-9._-]+\.apk$/.test(url) && !url.includes('..');
}

export const appUpdateSchema = z.object({
  versionCode: z.number().int().min(1).max(1_000_000),
  versionName: z.string().trim().min(1).max(20),
  url: z.string().trim().refine(isApkPath, 'مسار الـ APK لازم يكون /downloads/اسم.apk'),
  changelog: z.string().trim().max(600).default(''),
  force: z.boolean().default(false)
});

export function parseAppUpdate(raw: unknown): AppUpdate {
  const r = appUpdateSchema.safeParse(raw);
  return r.success ? r.data : APP_UPDATE_DEFAULT;
}
