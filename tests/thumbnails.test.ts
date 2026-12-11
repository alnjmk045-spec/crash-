import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { ownThumbnail, FALLBACK_THUMBNAIL } from '@/lib/thumbnails';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('a thumbnail never reaches a third-party host', () => {
  it('maps a bundled stock photo to the copy we serve', () => {
    expect(ownThumbnail('https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=800&q=70')).toBe(
      '/art/thumbs/1447752875215.webp'
    );
  });

  it('falls back to a local image for a stock photo we did not bundle', () => {
    const out = ownThumbnail('https://images.unsplash.com/photo-1000000000000-deadbeef?w=800&q=70');
    expect(out).toBe(FALLBACK_THUMBNAIL);
    expect(out).not.toContain('unsplash');
  });

  it('leaves media we host ourselves alone', () => {
    for (const url of [
      'https://res.cloudinary.com/fortress/image/upload/v1/x.jpg',
      'https://image.mux.com/abc/thumbnail.jpg',
      '/art/thumbs/1447752875215.webp'
    ]) {
      expect(ownThumbnail(url)).toBe(url);
    }
  });

  it('has a real file behind every mapped path', () => {
    const lib = read('src/lib/thumbnails.ts');
    const paths = [...lib.matchAll(/'(\/art\/thumbs\/[^']+)'/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(8);
    for (const p of paths) {
      expect(existsSync(join(__dirname, '..', 'public', p)), p).toBe(true);
    }
  });

  it('is what every render path uses, not the raw column', () => {
    const files = [
      'src/components/VideoCard.tsx',
      'src/components/WatchStage.tsx',
      'src/components/HomeSearch.tsx',
      'src/components/AdSlot.tsx',
      'src/app/studio/StudioClient.tsx',
      'src/app/v/[id]/page.tsx'
    ];
    for (const f of files) {
      const src = read(f);
      expect(src, f).toContain('ownThumbnail');
      expect(src, f).not.toMatch(/src=\{(video|ad|v)\.thumbnailUrl\}/);
      expect(src, f).not.toMatch(/poster=\{(video|ad)\.thumbnailUrl \|\| undefined\}/);
    }
  });
});
