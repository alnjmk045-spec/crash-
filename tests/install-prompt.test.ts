import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('install prompt', () => {
  const component = src('components/InstallPrompt.tsx');

  it('only appears when the browser itself offers an install', () => {
    expect(component).toContain('beforeinstallprompt');
    expect(component).toContain('e.preventDefault()');
  });

  it('stays out of the way when the app is already installed or was dismissed', () => {
    expect(component).toContain("display-mode: standalone");
    expect(component).toContain('localStorage.getItem(DISMISS_KEY)');
  });

  it('does not compete with the download page instructions', () => {
    // The prompt is hidden on /download, which carries its own instructions.
    expect(component).toContain("path !== '/download'");
  });

  it('is mounted once, in the app shell', () => {
    const layout = src('app/layout.tsx');
    expect(layout).toContain('<InstallPrompt />');
    expect(layout.match(/<InstallPrompt \/>/g)?.length).toBe(1);
  });
});
