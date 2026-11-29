// Store screenshots with a caption above each (the plain ones in store/screenshots
// and store/ios/iphone are taken by tools/store-screenshots.js):
//   node tools/store-captions.js
// Writes store/captioned/play (1080 x 1920), store/captioned/iphone-6.9 (1320 x 2868)
// and store/captioned/iphone-6.3 (1206 x 2622).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SHOTS = [
  ['1-menu', 'Slide the eels free', 'one glowing eel at a time'],
  ['2-puzzle', '600 levels', 'from Easy to Insane'],
  ['3-twins', 'Twin eels', 'that move together'],
  ['4-daily-picture', 'Reveal a new picture', 'every single day'],
  ['5-daily', '4 new daily puzzles', 'Easy, Medium, Hard, Insane'],
  ['6-marine', 'Build your own', 'aquarium'],
  ['7-tropical', 'Fill your tanks with', 'fish, plants & treasure'],
  ['8-fish-shop', 'Earn pearls', 'for every puzzle you solve'],
];
const SIZES = [
  // name, output width, height, source folder, CSS scale
  ['play', 1080, 1920, 'store/screenshots', 3],
  ['iphone-6.9', 1320, 2868, 'store/ios/iphone', 3],
  ['iphone-6.3', 1206, 2622, 'store/ios/iphone', 3],
];

// The game's Fredoka, embedded (a page made with setContent can't load it from the server).
const FONTS = [600, 700].map((w) => `@font-face { font-family: 'Fredoka'; font-weight: ${w}; src: url(data:font/woff2;base64,${
  fs.readFileSync(path.join(__dirname, '..', 'fonts', `fredoka-latin-${w}-normal.woff2`)).toString('base64')}) format('woff2'); }`).join('\n');

const page = (img, a, b) => `<!doctype html><html><head><meta charset="utf-8">
<style>${FONTS}
  html, body { margin: 0; height: 100%; }
  body { background: radial-gradient(120% 70% at 50% 0%, #0f4f7a 0%, #062743 45%, #031127 100%);
    display: flex; flex-direction: column; align-items: center; overflow: hidden; font-family: 'Fredoka', sans-serif; }
  .cap { margin-top: 6vh; text-align: center; color: #eafcff; line-height: 1.08; }
  .a { font-size: 9.2vw; font-weight: 700; color: #5ef2ff; text-shadow: 0 0 18px rgba(94, 242, 255, 0.55); }
  .b { font-size: 6.4vw; font-weight: 600; margin-top: 1.2vh; }
  .phone { margin-top: 4.5vh; width: 78vw; border-radius: 6vw; overflow: hidden;
    box-shadow: 0 0 0 0.6vw rgba(140, 220, 255, 0.35), 0 2vh 6vh rgba(0, 0, 0, 0.6), 0 0 8vh rgba(94, 242, 255, 0.25); }
  .phone img { display: block; width: 100%; }
</style></head><body>
<div class="cap"><div class="a">${a}</div><div class="b">${b}</div></div>
<div class="phone"><img src="data:image/png;base64,${img}"></div>
</body></html>`;

(async () => {
  const root = path.join(__dirname, '..');
  const b = await chromium.launch();
  for (const [name, w, h, src, scale] of SIZES) {
    const out = path.join(root, 'store/captioned', name);
    fs.mkdirSync(out, { recursive: true });
    const p = await b.newPage({ viewport: { width: Math.round(w / scale), height: Math.round(h / scale) }, deviceScaleFactor: scale });
    for (const [file, a, bText] of SHOTS) {
      const img = fs.readFileSync(path.join(root, src, `${file}.png`)).toString('base64');
      await p.setContent(page(img, a, bText), { waitUntil: 'networkidle' });
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: path.join(out, `${file}.png`), clip: { x: 0, y: 0, width: Math.round(w / scale), height: Math.round(h / scale) } });
    }
    await p.close();
    console.log(`${out}: ${SHOTS.length} screenshots`);
  }
  await b.close();
})();
