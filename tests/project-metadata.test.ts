import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type PackageManifest = {
  name: string;
  version: string;
};

type PackageLock = PackageManifest & {
  packages: {
    '': PackageManifest;
  };
};

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), file), 'utf8')) as T;
}

describe('FORTRESS project identity', () => {
  it('keeps package and lockfile metadata aligned on the V4 release', () => {
    const manifest = readJson<PackageManifest>('package.json');
    const lock = readJson<PackageLock>('package-lock.json');

    expect(manifest.name).toBe('fortress-v4');
    expect(manifest.version).toBe('4.0.0');
    expect(lock.name).toBe(manifest.name);
    expect(lock.version).toBe(manifest.version);
    expect(lock.packages[''].name).toBe(manifest.name);
    expect(lock.packages[''].version).toBe(manifest.version);
  });
});
