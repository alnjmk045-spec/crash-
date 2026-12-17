import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { formatBytes } from '../src/lib/apk-artifact';

/**
 * The download page used to carry the version and the size as copy, so it
 * promised 4.0.0 in about 25 MB and served 3.4.0 in 6.9 MB. These tests hold
 * the size formatter, and hold the dialog to reading the artifact instead of
 * writing a number into the source.
 */
describe('download page artifact', () => {
  it('shows a size the way Android shows it, in decimal MB', () => {
    // The APK that ships today, 6,861,936 bytes.
    expect(formatBytes(6_861_936)).toBe('6.9 MB');
    expect(formatBytes(1_000_000)).toBe('1.0 MB');
    expect(formatBytes(12_500_000)).toBe('12.5 MB');
    expect(formatBytes(500_000)).toBe('500 KB');
  });

  it('has no size to show when the file is missing or empty', () => {
    expect(formatBytes(null)).toBeNull();
    expect(formatBytes(0)).toBeNull();
    expect(formatBytes(Number.NaN)).toBeNull();
  });

  it('the dialog reads the artifact, and no version or size is written into it', () => {
    const src = readFileSync('src/app/download/DownloadClient.tsx', 'utf8');
    expect(src).toContain('artifact.versionName');
    expect(src).toContain('formatBytes(artifact.bytes)');
    // The two literals that drifted from the served file.
    expect(src).not.toContain('4.0.0');
    expect(src).not.toMatch(/25\s?MB/i);
    // And the download button uses the same record the dialog describes.
    expect(src).toContain('artifact.url');
  });
});
