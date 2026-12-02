/* Site checks: run with `npm test`. Serves the folder locally and checks every page at
   desktop, tablet and phone widths for errors, broken links, missing media, layout overflow,
   SEO basics, WCAG 2.2 AA (axe-core) and that the interactive parts work. */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
const widths = [['desktop', 1440, 900], ['tablet', 820, 1100], ['phone', 390, 800]];
let pass = 0; const fails = [];
function ok(cond, name, detail) { if (cond) pass++; else fails.push(name + (detail ? ' -> ' + detail : '')); }

(async () => {
  await new Promise(r => server.listen(0, r)); const base = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();
  for (const file of pages) {
    for (const [label, w, h] of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage(); const tag = file + ' [' + label + ']';
      const errs = [], bad = [];
      page.on('pageerror', e => errs.push(String(e)));
      page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errs.push(m.text()); });
      page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
      const resp = await page.goto(base + file, { waitUntil: 'load' });
      ok(resp.status() === 200, tag + ' loads');
      await page.evaluate(() => document.querySelectorAll('img[loading]').forEach(i => i.removeAttribute('loading')));
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += h * 0.6) { await page.mouse.wheel(0, h * 0.6); await page.waitForTimeout(60); }
      await page.waitForTimeout(1400);
      const d = await page.evaluate(() => {
        const root = document.querySelector('.ar'); const vis = e => { const s = getComputedStyle(e); return e.getClientRects().length && s.visibility !== 'hidden'; };
        return {
          h1: document.querySelectorAll('h1').length, title: document.title.length, desc: (document.querySelector('meta[name=description]') || {}).content || '',
          canonical: !!document.querySelector('link[rel=canonical]'), lang: document.documentElement.lang,
          noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length,
          broken: [...document.images].filter(i => vis(i) && (!i.complete || !i.naturalWidth)).map(i => i.getAttribute('src')),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          unrevealed: [...document.querySelectorAll('[data-rv]')].filter(e => vis(e) && !e.classList.contains('is-in') && root.classList.contains('ar-js')).length,
          small: [...document.querySelectorAll('a,button,summary,input,textarea')].filter(e => vis(e) && !e.closest('.prose,.article,p,address,.base,.crumbs') && e.type !== 'radio' && e.type !== 'file' && (e.getBoundingClientRect().height < 43.5)).map(e => (e.textContent || e.name || '').trim().slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height)),
          links: [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))],
          ids: [...document.querySelectorAll('[id]')].map(e => e.id), dupIds: [...document.querySelectorAll('[id]')].map(e => e.id).filter((v, i, a) => a.indexOf(v) !== i),
          placeholder: /lorem ipsum|\[YOUR|TODO/i.test(document.body.innerText), labels: [...document.querySelectorAll('input:not([type=radio]),textarea')].filter(i => !document.querySelector('label[for="' + i.id + '"]')).length,
        };
      });
      ok(errs.length === 0, tag + ' no script errors', errs.join(' | '));
      ok(bad.length === 0, tag + ' no failed requests', bad.join(' | '));
      ok(d.overflow <= 1, tag + ' no horizontal scroll', d.overflow + 'px');
      ok(d.broken.length === 0, tag + ' all images load', d.broken.join(', '));
      ok(d.unrevealed === 0, tag + ' all scroll reveals complete', d.unrevealed + ' hidden');
      ok(d.small.length === 0, tag + ' controls at least 44px tall', d.small.slice(0, 4).join(' ; '));
      if (label === 'desktop') {
        ok(d.h1 === 1, tag + ' exactly one H1', String(d.h1)); ok(d.title > 20 && d.title <= 110, tag + ' title present', String(d.title));
        ok(d.desc.length >= 80 && d.desc.length <= 200, tag + ' meta description 80-200 chars', String(d.desc.length)); ok(d.canonical, tag + ' canonical'); ok(d.lang === 'en-AU', tag + ' lang');
        ok(d.noAlt === 0, tag + ' every image has alt'); ok(d.dupIds.length === 0, tag + ' unique ids', d.dupIds.join(',')); ok(!d.placeholder, tag + ' no placeholder text'); ok(d.labels === 0, tag + ' every field labelled');
        for (const href of d.links) {
          if (/^(https?:|tel:|mailto:)/.test(href)) { ok(/^(https:|tel:\d+$|mailto:\S+@\S+)/.test(href), tag + ' external link well formed', href); continue; }
          const [f, hash] = href.split('#'); const target = f || file;
          ok(fs.existsSync(path.join(ROOT, target)), tag + ' link target exists', href);
          if (hash && fs.existsSync(path.join(ROOT, target))) ok(new RegExp('id="' + hash + '"').test(fs.readFileSync(path.join(ROOT, target), 'utf8')), tag + ' anchor exists', href);
        }
      }
      await page.evaluate(() => window.scrollTo(0, 0)); await page.addScriptTag({ content: AXE });
      const ax = await page.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }); return r.violations.map(v => v.id + ' x' + v.nodes.length + ' (' + v.nodes[0].target.join(' ') + ')'); });
      ok(ax.length === 0, tag + ' WCAG 2.2 AA (axe)', ax.join(' ; '));
      await ctx.close();
    }
  }
  /* interactions */
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  await p.goto(base + 'index.html'); await p.waitForTimeout(500);
  await p.click('nav.nav details >> nth=0 >> summary'); ok(await p.isVisible('.dd a[href="ndis.html"]'), 'Services dropdown opens');
  await p.keyboard.press('Escape'); ok(!(await p.isVisible('.dd a[href="ndis.html"]')), 'Escape closes dropdown');
  await p.keyboard.press('Tab'); ok(await p.evaluate(() => !!document.activeElement && document.activeElement !== document.body), 'keyboard focus moves');
  const before = await p.textContent('[data-count]'); await p.click('[data-next]'); ok((await p.textContent('[data-count]')) !== before, 'testimonial slider advances');
  await p.click('[data-vtoggle]'); ok(await p.evaluate(() => document.querySelector('.hero video').paused), 'pause button stops the hero video');
  await p.click('.hero .btn-gold'); await p.waitForLoadState(); ok(p.url().endsWith('before-you-book.html'), 'Book Now goes to Before You Book');
  await p.goto(base + 'resources-blog.html'); const all = await p.locator('.posts li:visible').count(); await p.click('[data-f="pro"]'); const pro = await p.locator('.posts li:visible').count(); ok(pro > 0 && pro < all, 'blog filter narrows the list', all + ' -> ' + pro);
  await p.goto(base + 'exercise-physiology.html'); await p.click('.toc a[href="#hydrotherapy"]'); await p.waitForTimeout(900); ok(await p.evaluate(() => { const t = document.getElementById('hydrotherapy').getBoundingClientRect().top; return t > 0 && t < 400; }), 'on-page link scrolls to its section clear of the sticky header');
  await ctx.close();
  const m = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }); const q = await m.newPage(); await q.goto(base + 'index.html'); await q.waitForTimeout(400);
  ok(!(await q.isVisible('nav.nav')), 'phone hides the desktop menu'); await q.click('details.mnav > summary'); ok(await q.isVisible('.mpanel a[href="contact.html"]'), 'phone menu opens');
  await q.click('.mpanel a[href="contact.html"]'); await q.waitForLoadState(); ok(q.url().endsWith('contact.html'), 'phone menu navigates'); ok(await q.isVisible('.mbar'), 'phone call/book bar is visible');
  const r = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const s = await r.newPage(); await s.goto(base + 'index.html'); await s.waitForTimeout(600);
  ok(await s.evaluate(() => !document.querySelector('.ar').classList.contains('ar-js') && document.querySelector('.hero video').paused), 'reduced motion: no scroll animation, video stays paused');
  await browser.close(); server.close();
  console.log('\n' + pass + ' checks passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
