import { promises as fs } from 'node:fs';
import path from 'node:path';
import { prisma } from './db';
import { APP_UPDATE_KEY, parseAppUpdate } from './app-update';

/**
 * The APK the download page is about to hand over.
 *
 * The version comes from the same record the installed app polls for updates
 * (/downloads/version.json), and the size comes from the file itself. The page
 * used to carry both as copy, which is how it promised 4.0.0 in "about 25 MB"
 * and served 3.4.0 in 6.9 MB. Reading them here means the dialog and the file
 * cannot drift apart again.
 */
export type { ApkArtifact } from './apk-format';
export { formatBytes } from './apk-format';

import type { ApkArtifact } from './apk-format';

export async function apkArtifact(): Promise<ApkArtifact> {
  const row = await prisma.setting.findUnique({ where: { key: APP_UPDATE_KEY } }).catch(() => null);
  const update = parseAppUpdate(row?.value);
  let bytes: number | null = null;
  try {
    // update.url is validated to /downloads/<name>.apk by appUpdateSchema.
    const file = path.join(process.cwd(), 'public', ...update.url.split('/').filter(Boolean));
    bytes = (await fs.stat(file)).size;
  } catch {
    bytes = null;
  }
  return { versionName: update.versionName, versionCode: update.versionCode, url: update.url, bytes };
}
