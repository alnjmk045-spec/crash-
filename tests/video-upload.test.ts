import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_VIDEO_FORMATS,
  DEFAULT_VIDEO_MAX_MB,
  DEFAULT_VIDEO_MAX_SECONDS,
  checkVideoUpload,
  fileExtension,
  formatsLabel,
  megabytes,
  videoLimits
} from '../src/lib/video-upload';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

const MB = 1024 * 1024;

describe('video upload limits', () => {
  it('keeps a ceiling that the free storage tier can afford', () => {
    const limits = videoLimits({});
    expect(limits.maxBytes).toBe(DEFAULT_VIDEO_MAX_MB * MB);
    expect(limits.maxSeconds).toBe(DEFAULT_VIDEO_MAX_SECONDS);
    expect(limits.formats).toEqual([...ALLOWED_VIDEO_FORMATS]);
    expect(limits.maxBytes).toBeLessThanOrEqual(100 * MB);
    expect(limits.maxSeconds).toBeLessThanOrEqual(300);
  });

  it('lets the environment lower the ceiling without a deploy', () => {
    const limits = videoLimits({ MAX_VIDEO_MB: '25', MAX_VIDEO_SECONDS: '60' });
    expect(limits.maxBytes).toBe(25 * MB);
    expect(limits.maxSeconds).toBe(60);
  });

  it('ignores nonsense values instead of accepting unlimited uploads', () => {
    const limits = videoLimits({ MAX_VIDEO_MB: '0', MAX_VIDEO_SECONDS: 'abc' });
    expect(limits.maxBytes).toBe(DEFAULT_VIDEO_MAX_MB * MB);
    expect(limits.maxSeconds).toBe(DEFAULT_VIDEO_MAX_SECONDS);
  });

  it('reads the extension of a URL, not of its query string', () => {
    expect(fileExtension('https://res.cloudinary.com/x/video/upload/a.mp4')).toBe('mp4');
    expect(fileExtension('https://res.cloudinary.com/x/video/upload/a.MOV?x=1.png')).toBe('mov');
    expect(fileExtension('https://res.cloudinary.com/x/video/upload/noext')).toBe(null);
    expect(fileExtension('not a url')).toBe(null);
  });

  it('prints the formats the uploader is allowed to send', () => {
    expect(formatsLabel(['mp4', 'webm', 'mov'])).toBe('MP4 · WebM · MOV');
    expect(megabytes(60 * MB)).toBe(60);
  });
});

describe('checkVideoUpload', () => {
  it('accepts a normal clip', () => {
    expect(
      checkVideoUpload({ url: 'https://res.cloudinary.com/x/video/upload/a.mp4', durationSec: 30, sizeBytes: 5 * MB })
    ).toEqual({ ok: true });
  });

  it('refuses an unsupported format with a message that names the allowed ones', () => {
    const r = checkVideoUpload({ url: 'https://res.cloudinary.com/x/video/upload/a.avi', durationSec: 10 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe('FORMAT');
      expect(r.message).toContain('MP4');
    }
  });

  it('refuses a clip longer than the limit', () => {
    const r = checkVideoUpload({ url: 'https://res.cloudinary.com/x/video/upload/a.mp4', durationSec: 400 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe('DURATION');
      expect(r.message).toContain(String(DEFAULT_VIDEO_MAX_SECONDS));
    }
  });

  it('refuses a file heavier than the limit', () => {
    const r = checkVideoUpload({
      url: 'https://res.cloudinary.com/x/video/upload/a.mp4',
      durationSec: 20,
      sizeBytes: 500 * MB
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe('SIZE');
      expect(r.message).toContain(String(DEFAULT_VIDEO_MAX_MB));
    }
  });
});

describe('upload path wiring', () => {
  it('signs the allowed formats so the provider enforces them too', () => {
    const storage = src('lib/storage.ts');
    expect(storage).toContain('allowed_formats=${allowed}');
    expect(storage).toContain('videoLimits()');
  });

  it('saves a normal upload as a draft and only publishes for a moderator', () => {
    const route = src('app/api/videos/route.ts');
    expect(route).toContain("'videos.moderate'");
    expect(route).toContain("canPublish ? 'PUBLISHED' : 'DRAFT'");
    expect(route).toContain('checkVideoUpload');
  });

  it('never shows a draft to the public', () => {
    const page = src('app/v/[id]/page.tsx');
    expect(page).toContain("video.status !== 'PUBLISHED' && video.authorId !== viewer?.id");
  });

  it('gives the admin panel a review queue and an upload path', () => {
    const api = src('app/api/admin/[...path]/route.ts');
    expect(api).toContain("z.enum(['DRAFT', 'PUBLISHED', 'BLOCKED', 'REJECTED'])");
    expect(api).toContain("prisma.video.count({ where: { status: 'DRAFT' } })");
    expect(src('app/upload/page.tsx')).toContain('/api/videos');
    expect(src('components/admin/VideoUploadPanel.tsx')).toContain('رفع فيديو');
  });
});
