import puppeteer from 'puppeteer-core';
import fs from 'fs';

const shots = [
  { url: 'http://localhost:3010/', out: '/tmp/shot-phone-home.png', w: 390, h: 844, dpr: 2 },
  { url: 'http://localhost:3010/', out: '/tmp/shot-desktop-home.png', w: 1440, h: 900, dpr: 1 },
  { url: 'http://localhost:3010/games', out: '/tmp/shot-phone-games.png', w: 390, h: 844, dpr: 2 },
  { url: 'http://localhost:3010/games', out: '/tmp/shot-desktop-games.png', w: 1440, h: 900, dpr: 1 }
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars','--force-color-profile=srgb']
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message));

for (const s of shots) {
  await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: s.dpr });
  await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  // dev compiles on first hit; wait for the stage image or the hero to be there
  await page.waitForFunction(
    () => document.querySelector('.d3-stage__img, .d3-tile, h1') !== null,
    { timeout: 90000 }
  );
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: s.out });
  console.log('saved', s.out, fs.statSync(s.out).size);
}
await browser.close();
