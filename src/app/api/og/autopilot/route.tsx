import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Branded card rendered on demand for AutoPilot broadcasts.
 *
 * Every field comes from real platform data, so the picture that lands in the
 * Telegram channel always shows the actual creator name, the actual numbers and
 * the FORTRESS identity — never a generic stock image.
 *
 *   /api/og/autopilot?title=...&author=...&stat=...&label=...&kind=video
 */
function clamp(value: string | null, max: number, fallback = ''): string {
  const text = (value ?? '').trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

const KIND_META: Record<string, { tag: string; accent: string }> = {
  video: { tag: 'فيديو جديد', accent: '#d4af37' },
  offer: { tag: 'عرض حصري', accent: '#ff5c8a' },
  milestone: { tag: 'أرقام المنصة', accent: '#7fd1e0' },
  tip: { tag: 'نصيحة احترافية', accent: '#a78bfa' },
  vip: { tag: 'مستوى VIP', accent: '#ffb020' }
};

/**
 * Satori (the renderer behind ImageResponse) needs a real Arabic-capable font —
 * the built-in Noto subset cannot shape Arabic ligatures and throws
 * `lookupType: 5 - substFormat: 3 is not yet supported`. Cairo Bold ships with
 * the function bundle and is cached for the lifetime of the instance.
 */
let fontCache: ArrayBuffer | null = null;

async function loadFont(): Promise<ArrayBuffer> {
  if (fontCache) return fontCache;
  const path = join(process.cwd(), 'src/app/api/og/autopilot/fonts/cairo-bold.ttf');
  const buf = await readFile(path);
  fontCache = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  return fontCache;
}

const row: React.CSSProperties = { display: 'flex', alignItems: 'center' };
const col: React.CSSProperties = { display: 'flex', flexDirection: 'column' };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const title = clamp(url.searchParams.get('title'), 90, 'FORTRESS');
  const author = clamp(url.searchParams.get('author'), 34);
  const stat = clamp(url.searchParams.get('stat'), 16);
  const label = clamp(url.searchParams.get('label'), 24);
  const kind = (url.searchParams.get('kind') || 'video').toLowerCase();
  const meta = KIND_META[kind] ?? KIND_META.video;
  const font = await loadFont();

  return new ImageResponse(
    (
      <div
        style={{
          ...col,
          width: '100%',
          height: '100%',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0a0a0b 0%, #141110 45%, #1c1610 100%)',
          padding: 64,
          position: 'relative',
          fontFamily: 'Cairo'
        }}
      >
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            top: -180,
            right: -140,
            width: 520,
            height: 520,
            borderRadius: 520,
            background: meta.accent,
            opacity: 0.16
          }}
        />

        {/* header: wordmark + tag */}
        <div style={{ ...row, justifyContent: 'space-between' }}>
          <div style={{ ...row, gap: 18 }}>
            <div
              style={{
                display: 'flex',
                width: 64,
                height: 64,
                borderRadius: 18,
                background: 'linear-gradient(135deg, #f5d67b 0%, #d4af37 55%, #a8842a 100%)',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 36,
                fontWeight: 800,
                color: '#0a0a0b'
              }}
            >
              F
            </div>
            <div style={col}>
              <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, color: '#ffffff', letterSpacing: 6 }}>
                FORTRESS
              </div>
              <div style={{ display: 'flex', fontSize: 18, color: meta.accent, letterSpacing: 8, fontWeight: 700 }}>
                V3.0
              </div>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              padding: '12px 26px',
              borderRadius: 999,
              background: `${meta.accent}22`,
              border: `2px solid ${meta.accent}66`,
              color: meta.accent,
              fontSize: 24,
              fontWeight: 700
            }}
          >
            {meta.tag}
          </div>
        </div>

        {/* title + author */}
        <div style={{ ...col, gap: 22 }}>
          <div
            style={{
              display: 'flex',
              fontSize: 62,
              fontWeight: 800,
              color: '#ffffff',
              lineHeight: 1.3,
              letterSpacing: -1
            }}
          >
            {title}
          </div>

          {author ? (
            <div style={{ ...row, gap: 16 }}>
              <div
                style={{
                  display: 'flex',
                  width: 58,
                  height: 58,
                  borderRadius: 999,
                  background: 'linear-gradient(135deg, #2a2622, #141110)',
                  border: `2px solid ${meta.accent}88`,
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 28,
                  color: meta.accent,
                  fontWeight: 800
                }}
              >
                {author.slice(0, 1).toUpperCase()}
              </div>
              <div style={col}>
                <div style={{ display: 'flex', fontSize: 30, color: '#ffffff', fontWeight: 700 }}>@{author}</div>
                <div style={{ display: 'flex', fontSize: 20, color: 'rgba(255,255,255,0.5)' }}>
                  على منصة FORTRESS
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex' }} />
          )}
        </div>

        {/* footer: stat + cta */}
        <div style={{ ...row, alignItems: 'flex-end', justifyContent: 'space-between' }}>
          {stat ? (
            <div style={col}>
              <div style={{ display: 'flex', fontSize: 54, fontWeight: 800, color: meta.accent }}>{stat}</div>
              <div style={{ display: 'flex', fontSize: 22, color: 'rgba(255,255,255,0.55)' }}>
                {label || 'مشاهدة'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex' }} />
          )}
          <div
            style={{
              display: 'flex',
              padding: '16px 34px',
              borderRadius: 16,
              background: 'linear-gradient(135deg, #f5d67b 0%, #d4af37 55%, #a8842a 100%)',
              color: '#0a0a0b',
              fontSize: 26,
              fontWeight: 800
            }}
          >
            افتح المنصة
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: 'Cairo', data: font, style: 'normal', weight: 700 }]
    }
  );
}
