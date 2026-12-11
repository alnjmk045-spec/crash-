import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';

/**
 * The launch-readiness pass at 390 as a brand-new visitor. Each block here is
 * one defect that pass found, pinned so it cannot come back quietly.
 */
const read = (p: string) => readFileSync(p, 'utf8');

describe('every game the engine settles is accepted by the play API', () => {
  const route = read('src/app/api/club/play/route.ts');
  const enumBlock = route.slice(route.indexOf('game: z.enum(['), route.indexOf(']),', route.indexOf('game: z.enum([')));

  it('lists the six that used to answer "Invalid input"', () => {
    for (const g of ['LIMBO', 'TOWER', 'HILO', 'CRAPS', 'POKER', 'SLOTS']) {
      expect(enumBlock, `${g} must be accepted`).toContain(`'${g}'`);
    }
  });

  it('routes blackjack through its own endpoints and says so when asked here', () => {
    // Accepted in the enum only so the answer is the specific guard below,
    // never a generic "invalid input".
    expect(enumBlock).toContain("'BLACKJACK'");
    expect(read('src/lib/club/play.ts')).toContain('USE_BLACKJACK');
    expect(read('src/app/api/club/play/blackjack/route.ts')).toContain('dealClubBlackjack');
  });
});

describe('blackjack demos without an account', () => {
  const client = read('src/components/club/PlayClient.tsx');

  it('deals and plays a demo hand in the browser with the same engine', () => {
    expect(client).toContain('dealBlackjack');
    expect(client).toContain('blackjackAction');
    expect(client).toContain('bjDemoState');
  });

  it('takes the demo branch before it calls the server', () => {
    const deal = client.slice(client.indexOf('async function bjDeal()'));
    const branch = deal.indexOf('if (!signedIn || demo)');
    const call = deal.indexOf("'/api/club/play/blackjack'");
    expect(branch).toBeGreaterThan(-1);
    expect(call).toBeGreaterThan(branch);
  });
});

describe('the club header works at 390', () => {
  const css = read('src/app/club/club.css');

  it('lets the nav shrink and gives it its own scrollable line on a phone', () => {
    expect(css).toMatch(/\.club-nav \{ min-width: 0; \}/);
    const mq = css.slice(css.indexOf('@media (max-width: 680px)'));
    expect(mq).toMatch(/\.club-header \{[^}]*flex-wrap: wrap/);
    expect(mq).toMatch(/\.club-nav \{[^}]*order: 10/);
    expect(mq).toMatch(/\.club-nav \{[^}]*overflow-x: auto/);
  });

  it('does not advertise the cash-agent door from the lobby or the nav', () => {
    expect(read('src/components/club/ClubShell.tsx')).not.toMatch(/href: '\/club\/agent'/);
    expect(read('src/app/club/page.tsx')).not.toMatch(/href="\/club\/agent"/);
  });
});

describe('gradient titles stop clipping their own glyphs', () => {
  const globals = read('src/app/globals.css');
  const club = read('src/app/club/club.css');

  it('gives every gradient title vertical room', () => {
    const start = globals.indexOf('.fx-title,');
    expect(start).toBeGreaterThan(-1);
    const rule = globals.slice(start, globals.indexOf('}', start) + 1);
    // background-clip:text paints only inside the border box, so the box has to
    // be taller than the ink: 0.12em still clipped a 900-weight face.
    expect(rule).toMatch(/padding-block: 0\.22em/);
    expect(rule).toMatch(/line-height: 1\.4/);
    for (const sel of ['.fx-casino-tile h3', '.fx-stat b', '.fortress-splash__word']) {
      expect(rule).toContain(sel);
    }
  });

  it('puts the club brand on its own line with room for the glyphs', () => {
    expect(club).toMatch(/\.club-hero h1 em \{[^}]*display: block/);
    expect(club).toMatch(/\.club-hero h1 em \{[^}]*padding-block/);
  });
});

describe('prompts stop stacking over content', () => {
  it('never offers an app update to someone who never installed the app', () => {
    const update = read('src/components/UpdatePrompt.tsx');
    expect(update).toContain('(display-mode: standalone)');
    expect(update).toMatch(/if \(!installed\) return;/);
  });

  it('keeps the in-flow reminder card out while a bottom card is up', () => {
    const channel = read('src/components/ChannelPrompt.tsx');
    expect(channel).toContain('useFloatingActive');
    expect(channel).toMatch(/floatingActive\) return null/);
  });

  it('reserves the floating space on club pages too', () => {
    expect(read('src/app/club/club.css')).toMatch(/\.club-main \{[^}]*var\(--float-space/);
  });
});

describe('Arabic pages read in Arabic', () => {
  it('has no English subtitle or bilingual field labels on /register', () => {
    const page = read('src/app/register/page.tsx');
    expect(page).not.toContain('Create your FORTRESS account');
    expect(page).not.toMatch(/الاسم الظاهر \/ Display name/);
    expect(page).not.toMatch(/كلمة المرور \/ Password/);
  });

  it('marks a creator in Arabic', () => {
    expect(read('src/app/shorts/page.tsx')).not.toContain('>Creator<');
    expect(read('src/components/WatchStage.tsx')).not.toContain('>Creator<');
  });

  it('hides the English legal block from an Arabic reader', () => {
    for (const p of ['privacy', 'terms', 'disclaimer', 'about']) {
      const src = read(`src/app/${p}/page.tsx`);
      expect(src, p).toContain("cookies().get('fortress_lang')");
      expect(src, p).toContain('{!ar && (');
    }
  });

  it('does not open the club birth-date field on a mm/dd/yyyy widget', () => {
    const form = read('src/components/club/ClubRegisterForm.tsx');
    expect(form).not.toContain('type="date"');
    expect(form).toContain('سنة-شهر-يوم');
  });
});

describe('the club play surface is a game, not a settings page', () => {
  const client = read('src/components/club/PlayClient.tsx');
  const css = read('src/app/club/club.css');

  it('has no decorative placeholder box before the first round', () => {
    expect(client).not.toContain('◇');
    expect(client).toContain('club-idle');
    expect(css).toMatch(/\.club-board\[data-idle='1'\]/);
  });

  it('keeps the stake and the play action in the same card under the board', () => {
    const main = client.slice(0, client.indexOf('<aside'));
    expect(main).toContain("'العب'");
    expect(main).toContain("'Play'");
    expect(main).toContain('club-chip-row');
    // Blackjack must not use this button: it posted BLACKJACK to the one-shot route.
    expect(main).toMatch(/!isCrash && !isPlinko && !isBlackjack &&/);
  });

  it('styles the dice range input instead of leaving the browser default', () => {
    expect(css).toMatch(/input\[type='range'\]\.club-input::-webkit-slider-thumb/);
    expect(css).toMatch(/input\[type='range'\]\.club-input::-moz-range-track/);
  });
});

describe('empty destinations stay out of the navigation', () => {
  const shell = read('src/components/Shell.tsx');
  it('has no coupons entry', () => {
    expect(shell).not.toContain("href: '/coupons'");
  });
  // The store, clubs, partners and verification are real pages now, so they may
  // sit in the shell — but only while the page behind them exists.
  it('links only destinations that have a page', () => {
    for (const href of ['/store', '/clubs', '/partner', '/verify']) {
      if (shell.includes(`href: '${href}'`)) {
        expect(existsSync(`src/app${href}/page.tsx`)).toBe(true);
      }
    }
  });
});

describe('no prompt floats over a control', () => {
  it('renders the install and notification asks as in-flow bars', () => {
    for (const p of ['src/components/InstallPrompt.tsx', 'src/components/PushSetup.tsx']) {
      const src = read(p);
      expect(src, p).not.toMatch(/className="fixed /);
      expect(src, p).toContain('role="status"');
    }
  });

  it('mounts them at the top of the page, not after the content', () => {
    const layout = read('src/app/layout.tsx');
    // The prompt is mounted before the shell; the shell now also carries the
    // app variant prop, so match the opening tag rather than the exact props.
    expect(layout.indexOf('<InstallPrompt />')).toBeLessThan(layout.indexOf('<Shell '));
    const shell = read('src/components/Shell.tsx');
    expect(shell).toMatch(/<main className="container-fx fx-main py-6">\s*\{me && <PushSetup \/>\}/);
  });
});

describe('the assistant launcher never floats over a form on a phone', () => {
  it('hides the floating bubble below the desktop breakpoint', () => {
    const src = read('src/components/Assistant.tsx');
    expect(src).toMatch(/z-50 hidden items-center gap-2 rounded-full/);
    expect(src).toContain('lg:flex');
  });

  it('gives the mobile bar a fifth item that opens the assistant', () => {
    const shell = read('src/components/Shell.tsx');
    expect(shell).toContain("dispatchEvent(new Event('fortress:assistant'))");
    const assistant = read('src/components/Assistant.tsx');
    expect(assistant).toContain("addEventListener('fortress:assistant'");
  });
});
