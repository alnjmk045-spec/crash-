import { describe, expect, it } from 'vitest';
import { isHttpUrl, isCloudinaryImageUrl } from '../src/lib/offers';
import { cloudinaryMediaSignature, mediaPurposeConfig } from '../src/lib/storage';

describe('offer link/image validation', () => {
  it('accepts only http(s) links', () => {
    expect(isHttpUrl('https://example.com/a')).toBe(true);
    expect(isHttpUrl('http://example.com')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('data:text/html,x')).toBe(false);
    expect(isHttpUrl('ftp://x.com')).toBe(false);
    expect(isHttpUrl('not a url')).toBe(false);
  });
  it('accepts only cloudinary image urls', () => {
    expect(isCloudinaryImageUrl('https://res.cloudinary.com/x/image/upload/a.png')).toBe(true);
    expect(isCloudinaryImageUrl('https://evil.com/a.png')).toBe(false);
    expect(isCloudinaryImageUrl('http://res.cloudinary.com/x/a.png')).toBe(false);
    expect(isCloudinaryImageUrl('https://res.cloudinary.com/x/a.svg')).toBe(false);
  });
  it('media purposes have limits', () => {
    expect(mediaPurposeConfig('offer-image').maxBytes).toBe(5 * 1024 * 1024);
    expect(mediaPurposeConfig('chat-image').formats).not.toContain('svg');
    expect(cloudinaryMediaSignature('chat-image', 'u1')).toBeNull();
  });
});
