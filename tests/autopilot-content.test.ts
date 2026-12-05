import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DAILY_CAP } from '../src/lib/autopilot-content';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('autopilot content', () => {
  it('creates drafts only, never publishes them by itself', () => {
    const lib = src('lib/autopilot-content.ts');
    expect(lib).toContain('autopilotDraft.create');
    expect(lib).not.toContain('video.create');
    expect(lib).toContain("status: 'NEEDS_MEDIA'");
    expect(DEFAULT_DAILY_CAP).toBeLessThanOrEqual(5);
  });

  it('is off unless the setting says otherwise', () => {
    expect(src('lib/autopilot-content.ts')).toContain("'autopilot.content.enabled'");
    expect(src('app/api/cron/autopilot/route.ts')).toContain('contentAutopilotEnabled()');
  });

  it('has no AI image generation at all: the free tier grants zero image quota', () => {
    // The image models answer 429 with "limit: 0" on the free tier, and a button
    // that always fails is worse than no button, so the path is gone on purpose.
    expect(existsSync(join(__dirname, '..', 'src', 'lib', 'media-gen.ts'))).toBe(false);
    const lib = src('lib/autopilot-content.ts');
    expect(lib).not.toContain('generateImage');
    expect(lib).not.toContain('media-gen');
    expect(lib).toContain('NEEDS_MEDIA');
  });

  it('keeps the text model path that does work', () => {
    const lib = src('lib/autopilot-content.ts');
    expect(lib).toContain('askModel');
    expect(lib).toContain('loadPlatformContext');
  });

  it('only falls back to Gemini model ids that exist', () => {
    const ai = src('lib/ai.ts');
    expect(ai).not.toContain('gemini-3.5-flash-lite');
    expect(ai).not.toContain('gemini-3.7-flash');
    expect(ai).toContain("'gemini-3.1-flash-lite'");
  });

  it('remembers the last provider failure instead of swallowing it', () => {
    const ai = src('lib/ai.ts');
    expect(ai).toContain('export function lastAiError');
    expect(ai).toContain('rememberError');
    expect(src('app/api/admin/ai-config/route.ts')).toContain('lastError: lastAiError()');
  });

  it('rejects a model id the key cannot use before saving it', () => {
    const route = src('app/api/admin/ai-config/route.ts');
    expect(route).toContain('providerModels');
    expect(route).toContain('AI_MODEL_UNKNOWN');
  });

  it('ships the draft table and an admin queue', () => {
    const migration = 'prisma/migrations/20261239000000_autopilot_drafts/migration.sql';
    expect(existsSync(join(__dirname, '..', migration))).toBe(true);
    expect(repo(migration)).toContain('CREATE TABLE IF NOT EXISTS "AutopilotDraft"');
    expect(src('app/api/admin/autopilot/content/route.ts')).toContain("requirePermission(user, 'videos.moderate')");
  });

  it('never touches money or earnings code', () => {
    // ai.ts mentions payouts in its prompt copy, which is fine; what must never
    // appear is a call into the money layer.
    const lib = src('lib/autopilot-content.ts');
    expect(lib).not.toContain('earningsLedger');
    expect(lib).not.toContain('transitionEarning');
    expect(lib).not.toContain('points/redeem');
    const ai = src('lib/ai.ts');
    expect(ai).not.toContain('earningsLedger');
    expect(ai).not.toContain('transitionEarning');
  });
});
