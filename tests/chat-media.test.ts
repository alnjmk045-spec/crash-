import { describe, expect, it } from 'vitest';
import { isChatMediaUrl } from '../src/lib/chat-media';

const B = 'fortress';
describe('chat media url validation', () => {
  it('accepts own-folder cloudinary urls of the right kind', () => {
    expect(isChatMediaUrl('https://res.cloudinary.com/c/image/upload/v1/fortress/chat/images/u1/a.jpg', 'image', 'u1', B)).toBe(true);
    expect(isChatMediaUrl('https://res.cloudinary.com/c/video/upload/v1/fortress/chat/audio/u1/a.webm', 'audio', 'u1', B)).toBe(true);
    expect(isChatMediaUrl('https://res.cloudinary.com/c/video/upload/v1/fortress/chat/videos/u1/a.mp4', 'video', 'u1', B)).toBe(true);
  });
  it('rejects other users, kinds, hosts, schemes, extensions', () => {
    expect(isChatMediaUrl('https://res.cloudinary.com/c/image/upload/v1/fortress/chat/images/u2/a.jpg', 'image', 'u1', B)).toBe(false);
    expect(isChatMediaUrl('https://res.cloudinary.com/c/image/upload/v1/fortress/chat/images/u1/a.jpg', 'audio', 'u1', B)).toBe(false);
    expect(isChatMediaUrl('https://evil.com/fortress/chat/images/u1/a.jpg', 'image', 'u1', B)).toBe(false);
    expect(isChatMediaUrl('http://res.cloudinary.com/c/image/upload/fortress/chat/images/u1/a.jpg', 'image', 'u1', B)).toBe(false);
    expect(isChatMediaUrl('javascript:alert(1)', 'image', 'u1', B)).toBe(false);
    expect(isChatMediaUrl('https://res.cloudinary.com/c/image/upload/fortress/chat/images/u1/a.svg', 'image', 'u1', B)).toBe(false);
  });
});

import { createHash } from 'crypto';
import { cloudinaryMediaSignature } from '../src/lib/storage';
describe('media signature', () => {
  it('signs only params the client sends (allowed_formats, folder, timestamp)', () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'c';
    process.env.CLOUDINARY_API_KEY = 'k';
    process.env.CLOUDINARY_API_SECRET = 'sec';
    const s = cloudinaryMediaSignature('chat-image', 'u1')!;
    const expect1 = createHash('sha1')
      .update(`allowed_formats=${s.allowedFormats.join(',')}&folder=${s.folder}&timestamp=${s.timestamp}sec`)
      .digest('hex');
    expect(s.signature).toBe(expect1);
  });
});
