import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  ANALYSE_NO_REPORTS,
  ANALYSE_NO_STAFF,
  CONVERSATION_EMPTY,
  CONVERSATION_PICK,
  EMPTY_STATES,
  ERROR_STATES,
  KNOWLEDGE_NO_MATCH,
  MODEL_UNAVAILABLE,
  MONITOR_NO_MODELS,
  MONITOR_NO_SOURCES,
  NO_ANSWER,
  hasBothLanguages,
  type ScreenKey,
  type StateCopy
} from '@/lib/oracle/states';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const routeExists = (href: string) => existsSync(join(__dirname, '..', 'src', 'app', href, 'page.tsx'));

const SCREENS: ScreenKey[] = ['chat', 'conversations', 'knowledge', 'analyse', 'monitor', 'settings', 'proposals'];

const ALL_COPY: [string, StateCopy][] = [
  ...SCREENS.map((s) => [`empty:${s}`, EMPTY_STATES[s]] as [string, StateCopy]),
  ...SCREENS.map((s) => [`error:${s}`, ERROR_STATES[s]] as [string, StateCopy]),
  ['pick', CONVERSATION_PICK],
  ['conversation-empty', CONVERSATION_EMPTY],
  ['knowledge-nomatch', KNOWLEDGE_NO_MATCH],
  ['analyse-no-reports', ANALYSE_NO_REPORTS],
  ['analyse-no-staff', ANALYSE_NO_STAFF],
  ['monitor-no-sources', MONITOR_NO_SOURCES],
  ['monitor-no-models', MONITOR_NO_MODELS],
  ['model-unavailable', MODEL_UNAVAILABLE],
  ['no-answer', NO_ANSWER]
];

describe('ORACLE empty and error states', () => {
  it('gives every screen a real empty state and a real error state', () => {
    for (const screen of SCREENS) {
      expect(EMPTY_STATES[screen], screen).toBeTruthy();
      expect(ERROR_STATES[screen], screen).toBeTruthy();
    }
  });

  it('writes both languages for every state, and keeps English free of Arabic', () => {
    for (const [name, copy] of ALL_COPY) {
      expect(hasBothLanguages(copy), name).toBe(true);
      expect(copy.titleAr.length, name).toBeGreaterThan(4);
      expect(copy.titleEn.length, name).toBeGreaterThan(4);
      expect(copy.bodyAr.length, name).toBeGreaterThan(30);
      expect(copy.bodyEn.length, name).toBeGreaterThan(30);
    }
  });

  it('does not reuse one sentence across screens', () => {
    const titles = ALL_COPY.map(([, c]) => c.titleAr);
    expect(new Set(titles).size).toBe(titles.length);
    const enTitles = ALL_COPY.map(([, c]) => c.titleEn);
    expect(new Set(enTitles).size).toBe(enTitles.length);
  });

  it('keeps every empty state different from its error state', () => {
    for (const screen of SCREENS) {
      expect(EMPTY_STATES[screen].titleAr).not.toBe(ERROR_STATES[screen].titleAr);
      expect(EMPTY_STATES[screen].bodyAr).not.toBe(ERROR_STATES[screen].bodyAr);
      expect(EMPTY_STATES[screen].bodyEn).not.toBe(ERROR_STATES[screen].bodyEn);
    }
  });

  it('points every action at a page that exists', () => {
    for (const [name, copy] of ALL_COPY) {
      if (!copy.action) continue;
      expect(copy.action.href.startsWith('/admin/'), name).toBe(true);
      expect(routeExists(copy.action.href), `${name} -> ${copy.action.href}`).toBe(true);
      expect(copy.action.labelAr.length, name).toBeGreaterThan(2);
      expect(copy.action.labelEn.length, name).toBeGreaterThan(2);
    }
  });

  it('never presents a failed read as an empty result', () => {
    // The monitor is where this matters most: zeros must not stand in for an error.
    const err = ERROR_STATES.monitor;
    expect(err.bodyEn).toContain('not because usage is zero');
    expect(err.bodyAr).toContain('مش لأن الاستخدام صفر');
    expect(EMPTY_STATES.monitor.bodyAr).toContain('مفيش محادثات');
  });

  it('keeps the member-facing states honest about the missing model', () => {
    expect(MODEL_UNAVAILABLE.bodyAr).toContain('قاعدة المعرفة');
    expect(MODEL_UNAVAILABLE.bodyEn.toLowerCase()).toContain('no live ai model is configured');
    expect(MODEL_UNAVAILABLE.hintEn?.toLowerCase()).toContain('nothing is performed without approval');
    expect(NO_ANSWER.bodyEn.toLowerCase()).toContain('does not guess');
    expect(NO_ANSWER.bodyEn.toLowerCase()).toContain('ticket');
  });

  it('rejects a half-written copy block', () => {
    const arabicOnly: StateCopy = { titleAr: 'عنوان', titleEn: 'Title', bodyAr: 'نص عربي طويل بما يكفي', bodyEn: '' };
    expect(hasBothLanguages(arabicOnly)).toBe(false);
    const mixedEnglish: StateCopy = { titleAr: 'عنوان', titleEn: 'عنوان إنجليزي', bodyAr: 'نص عربي طويل بما يكفي', bodyEn: 'English body text here' };
    expect(hasBothLanguages(mixedEnglish)).toBe(false);
  });
});

describe('ORACLE screens render the states they own', () => {
  const cases: [string, string[]][] = [
    ['src/app/admin/oracle/page.tsx', ['ErrorState', 'ERROR_STATES.chat']],
    ['src/components/oracle/ChatPanel.tsx', ['EmptyState', 'ModelUnavailableBanner', 'NO_ANSWER', 'EMPTY_STATES.chat']],
    ['src/app/admin/oracle/conversations/page.tsx', ['EMPTY_STATES.conversations', 'CONVERSATION_PICK', 'CONVERSATION_EMPTY', 'ErrorState']],
    ['src/app/admin/oracle/knowledge/page.tsx', ['EMPTY_STATES.knowledge', 'KNOWLEDGE_NO_MATCH', 'ErrorState']],
    ['src/app/admin/oracle/analyse/page.tsx', ['EMPTY_STATES.analyse', 'ANALYSE_NO_REPORTS', 'ANALYSE_NO_STAFF', 'ErrorState']],
    ['src/app/admin/oracle/monitor/page.tsx', ['EMPTY_STATES.monitor', 'MONITOR_NO_SOURCES', 'MONITOR_NO_MODELS', 'ErrorState']],
    ['src/app/admin/oracle/settings/page.tsx', ['EMPTY_STATES.settings', 'ErrorState']],
    ['src/app/admin/oracle/proposals/page.tsx', ['EMPTY_STATES.proposals', 'ErrorState']]
  ];

  it('imports the copy instead of inlining one language', () => {
    for (const [file, needles] of cases) {
      const src = read(file);
      expect(src, file).toContain("@/lib/oracle/states");
      for (const needle of needles) expect(src, `${file} :: ${needle}`).toContain(needle);
    }
  });

  it('gives every screen an empty state and an error state, not one or the other', () => {
    for (const [file] of cases) {
      const src = read(file);
      // The chat home renders its empty state through ChatPanel, the component
      // that actually holds the transcript. Every other screen owns its own.
      const hasEmpty =
        src.includes('EmptyState') || src.includes('ModelUnavailableBanner') || src.includes('<ChatPanel');
      expect(hasEmpty, `${file} has no empty state`).toBe(true);
      expect(src.includes('ErrorState'), `${file} has no error state`).toBe(true);
    }
  });

  it('shows a retry on every error state that can retry', () => {
    for (const [file] of cases) {
      if (file.endsWith('ChatPanel.tsx')) continue;
      const src = read(file);
      expect(src, file).toContain('onRetry');
    }
  });
});
