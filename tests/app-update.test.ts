import { describe, expect, it } from 'vitest';
import { isApkPath, parseAppUpdate, appUpdateSchema, APP_UPDATE_DEFAULT } from '../src/lib/app-update';

describe('app update setting', () => {
  it('only allows same-site /downloads/*.apk paths', () => {
    expect(isApkPath('/downloads/fortress-v4.apk')).toBe(true);
    expect(isApkPath('https://evil.com/a.apk')).toBe(false);
    expect(isApkPath('/downloads/../x.apk')).toBe(false);
    expect(isApkPath('/downloads/a.exe')).toBe(false);
  });
  it('falls back to defaults on bad stored data', () => {
    expect(parseAppUpdate(null)).toEqual(APP_UPDATE_DEFAULT);
    expect(parseAppUpdate({ versionCode: 'x' })).toEqual(APP_UPDATE_DEFAULT);
  });
  it('validates admin input', () => {
    expect(appUpdateSchema.safeParse({ versionCode: 4, versionName: '3.3.0', url: '/downloads/fortress-v4.apk' }).success).toBe(true);
    expect(appUpdateSchema.safeParse({ versionCode: 0, versionName: '3.3.0', url: '/downloads/a.apk' }).success).toBe(false);
  });
});
