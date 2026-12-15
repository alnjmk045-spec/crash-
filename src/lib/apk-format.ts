/**
 * The download page's numbers, in a module a browser can import.
 *
 * Kept apart from apk-artifact.ts on purpose: that one reads the file system and
 * the database, and importing it from a client component drags node:fs into the
 * browser bundle and breaks the build.
 */
export type ApkArtifact = {
  versionName: string;
  versionCode: number;
  url: string;
  /** Real size of the served file, or null when it is missing. */
  bytes: number | null;
};

/** MB in decimal, the way Android shows a download, not binary MiB. */
export function formatBytes(bytes: number | null | undefined): string | null {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}
