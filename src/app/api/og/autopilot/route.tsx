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

const ARABIC = /[\u0600-\u06FF]/;

/**
 * Satori does not run the Unicode bidi algorithm, so a plain Arabic sentence
 * comes out with its words in the wrong order. Rendering every word as its own
 * flex item inside a `row-reverse` container gives exact right-to-left order
 * (and still wraps correctly on long headlines).
 */
function Rtl({
  text,
  gap = 14,
  style
}: {
  text: string;
  gap?: number;
  style?: React.CSSProperties;
}) {
  if (!ARABIC.test(text)) {
    return <div style={{ display: 'flex', ...style }}>{text}</div>;
  }
  const words = text.split(/\s+/).filter(Boolean).reverse();
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap,
        ...style
      }}
    >
      {words.map((word, i) => (
        <div key={`${word}-${i}`} style={{ display: 'flex' }}>
          {word}
        </div>
      ))}
    </div>
  );
}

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


/** Greedy wrap that keeps logical word order, so RTL lines stack top-to-bottom. */
function wrapWords(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Pick a font size + line breaks that always fit the 1200x630 card. */
function layoutTitle(title: string): { lines: string[]; size: number } {
  const plans = [
    { size: 62, chars: 24 },
    { size: 52, chars: 28 },
    { size: 44, chars: 34 },
    { size: 36, chars: 41 },
    { size: 30, chars: 50 }
  ];
  for (const plan of plans) {
    const lines = wrapWords(title, plan.chars);
    if (lines.length <= 2) return { lines, size: plan.size };
  }
  const last = plans[plans.length - 1];
  return { lines: wrapWords(title, last.chars).slice(0, 3), size: last.size };
}

const row: React.CSSProperties = { display: 'flex', alignItems: 'center' };
const col: React.CSSProperties = { display: 'flex', flexDirection: 'column' };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const title = clamp(url.searchParams.get('title'), 80, 'FORTRESS');
  const author = clamp(url.searchParams.get('author'), 34);
  const stat = clamp(url.searchParams.get('stat'), 16);
  const label = clamp(url.searchParams.get('label'), 24, 'مشاهدة');
  const kind = (url.searchParams.get('kind') || 'video').toLowerCase();
  const meta = KIND_META[kind] ?? KIND_META.video;
  const titleLayout = layoutTitle(title);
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
        {/* accent halo */}
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            top: -190,
            left: -150,
            width: 540,
            height: 540,
            borderRadius: 540,
            background: meta.accent,
            opacity: 0.15
          }}
        />
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            bottom: -220,
            right: -120,
            width: 460,
            height: 460,
            borderRadius: 460,
            background: '#d4af37',
            opacity: 0.07
          }}
        />

        {/* header: tag (left) + wordmark (right) */}
        <div style={{ ...row, justifyContent: 'space-between', width: '100%' }}>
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
            <Rtl text={meta.tag} gap={10} />
          </div>

          <div style={{ ...row, gap: 18 }}>
            <div style={col}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 40,
                  fontWeight: 800,
                  color: '#ffffff',
                  letterSpacing: 6
                }}
              >
                FORTRESS
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: 18,
                  color: meta.accent,
                  letterSpacing: 8,
                  fontWeight: 700
                }}
              >
                V3.0
              </div>
            </div>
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
          </div>
        </div>

        {/* title + author, right aligned */}
        <div style={{ ...col, gap: 24, width: '100%', alignItems: 'flex-end' }}>
          <div style={{ ...col, gap: 4, alignItems: 'flex-end', width: '100%' }}>
            {titleLayout.lines.map((line, i) => (
              <Rtl
                key={`${line}-${i}`}
                text={line}
                gap={10}
                style={{
                  fontSize: titleLayout.size,
                  fontWeight: 800,
                  color: '#ffffff',
                  lineHeight: 1.3
                }}
              />
            ))}
          </div>

          {author ? (
            <div style={{ ...row, gap: 16 }}>
              <div style={col}>
                <div
                  style={{
                    display: 'flex',
                    fontSize: 30,
                    color: '#ffffff',
                    fontWeight: 700,
                    justifyContent: 'flex-end'
                  }}
                >
                  @{author}
                </div>
                <div
                  style={{
                    display: 'flex',
                    fontSize: 20,
                    color: 'rgba(255,255,255,0.5)',
                    justifyContent: 'flex-end'
                  }}
                >
                  <Rtl text="على منصة FORTRESS" gap={6} style={{ justifyContent: 'flex-end' }} />
                </div>
              </div>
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
            </div>
          ) : (
            <div style={{ display: 'flex' }} />
          )}
        </div>

        {/* footer: cta (left) + stat (right) */}
        <div style={{ ...row, alignItems: 'flex-end', justifyContent: 'space-between', width: '100%' }}>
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
            <Rtl text="افتح المنصة" gap={10} />
          </div>

          {stat ? (
            <div style={{ ...col, alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', fontSize: 54, fontWeight: 800, color: meta.accent }}>
                {stat}
              </div>
              <Rtl
                text={label}
                gap={8}
                style={{ fontSize: 22, color: 'rgba(255,255,255,0.55)' }}
              />
            </div>
          ) : (
            <div style={{ display: 'flex' }} />
          )}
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
