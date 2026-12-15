import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.CAT_PLAYWRIGHT || 'playwright');
const engine = process.env.CAT_BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ headless: true, executablePath: engine === chromium ? process.env.CAT_CHROME : undefined });
const origin = process.env.CAT_INTERFACE_ORIGIN || 'http://127.0.0.1:8829';
const baseline = process.env.CAT_BASELINE_ORIGIN;
const out = process.env.CAT_INTERFACE_EVIDENCE;
const studio = '/?release=mvp&brand=b&look=clay';
const names = ['橘光小貓', '莓果午睡', '窗邊小貓', '暮光散步'];
const items = names.map((title, i) => {
 const publicId = 'e81c0231-156a-4b29-baa2-' + (100000000001 + i);
 return { publicId, title, displayName: '匿名創作者', featured: i === 0, remixAllowed: false,
  publishedAt: '2026-01-02T03:04:05Z', designImage: '/api/gallery?action=design-image&id=' + publicId + '&revision=1' };
});

async function verify(app, width, height, candidate) {
 const mobile = width < 761;
 const context = await browser.newContext({viewport: {width,height}, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
 let pictures = [], publicRead = true, withdrawn = false, showItems = true;
 const errors = [], networkViolations = [];
 await context.route('**/*', route => {
  const request = route.request(), url = new URL(request.url()), action = url.searchParams.get('action');
  if (url.origin !== app || request.method() !== 'GET') {
   networkViolations.push([url.origin, request.method()]);
   return route.abort();
  }
  if (url.pathname === '/api/gallery') {
   const caps = { publicRead, management: false, remix: false, submissions: false };
   const id = url.searchParams.get('id'), itemIndex = items.findIndex(item => item.publicId === id);
   if (action === 'bootstrap') return route.fulfill({json: {capabilities: caps, result:
    !publicRead || withdrawn && id ? null : id ? {...items[itemIndex], story: '午後的窗邊，光慢慢落在貓咪身上。'} :
     {items: !showItems ? [] : url.searchParams.get('filter') === 'featured' ? items.slice(0, 1) : items, next: null}}});
   if (action === 'capabilities') return route.fulfill({json: caps});
   if (action === 'design-image' && pictures[itemIndex]) return route.fulfill({body: pictures[itemIndex], contentType: 'image/png'});
  }
  if (url.pathname === '/api/studio' && action === 'calibrated-inspiration')
   return route.fulfill({json: {paletteVersion: null, items: [], hiddenIds: []}});
  if (url.pathname.startsWith('/api/')) return route.fulfill({status: 503, json: {error: 'fixture_disabled'}});
  return route.continue();
 });
 const page = await context.newPage();
 page.setDefaultTimeout(12000);
 page.on('pageerror', e => errors.push(e.message));
 const find = selector => page.locator(selector);
 const tap = selector => mobile ? find(selector).tap() : find(selector).click();
 const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
 const shot = async label => {
  await noOverflow();
  if (out) await page.screenshot({path: path.join(out, (candidate ? 'after-' : 'before-') + width + '-' + label + '.png')});
 };
 try {
  await page.goto(app + (candidate ? '/' : studio));
  await tap('#catB02Start');
  await tap('#v42Back');
  await find('.v42-gallery-empty').waitFor();
  await shot('collection-empty');
  await tap('#v42GalleryBack');
  for (const [i, name] of names.entries()) {
   await find('#drawPalette [data-draw-color]').nth(i+2).click();
   const canvas = find('#drawSvg');
   await canvas.scrollIntoViewIfNeeded();
   const points = await canvas.evaluate((svg, offset) => [[51,68],[55,75],[61,79],[65,79]].map(([x,y]) => {
    const p = new DOMPoint((x+offset)*1.38,(y+offset)*1.38+55).matrixTransform(svg.getScreenCTM());
    return [p.x,p.y];
   }), i*5);
   await page.mouse.move(...points[0]);await page.mouse.down();
   for (const point of points.slice(1)) await page.mouse.move(...point,{steps: 4});
   await page.mouse.up();
   await tap('#v42DoneTop');
   if(!await find('#v42Name').isVisible()) await tap('.clay-naming summary');
   await find('#v42Name').fill(name);
   await tap('#v42SaveFinal');
   await find('#v42SaveFinal[data-finish-saved=true]').waitFor();
   if (i < names.length-1) await tap('#v42EditAgain');
  }
  if(candidate)await page.goto(app+'/#my-cats');else await tap('#v42FinishGallery');
  await find('#v42Gallery').waitFor();
  assert.equal(await find('#v42GalleryGrid .v42-gallery-card').count(), 4);
  if(candidate) {
   assert.equal(await find('#v42GalleryTitle').textContent(), '我的收藏');
   if(mobile) assert.equal(await find('#v42GalleryGrid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);
   assert.equal(await find('[data-del42]:visible').count(), 0);
  }
  await shot('collection');
  for (const name of names) {
   const data = await find('#v42GalleryGrid .v42-gallery-card').filter({hasText:name}).locator('svg').evaluate(async source => {
    const svg = source.cloneNode(true);
    svg.setAttribute('viewBox','78 51 372 182');
    svg.setAttribute('width','1024');
    svg.setAttribute('height','512');
    const bytes = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([bytes],{type:'image/svg+xml'}));
    try {
     const image = new Image();
     image.src = url;
     await image.decode();
     const canvas = document.createElement('canvas');
     canvas.width = 1024;canvas.height = 512;
     canvas.getContext('2d').drawImage(image,0,0);
     return canvas.toDataURL('image/png').split(',')[1];
    } finally { URL.revokeObjectURL(url); }
   });
   pictures.push(Buffer.from(data,'base64'));
  }
  if(candidate) {
   if(out&&width===390) await Promise.all(pictures.map((picture,i)=>fs.writeFile(path.join(out,'fixture-'+i+'.png'),picture)));
   await tap('#clayBookManage');
   assert.equal(await find('[data-del42]:visible').count(), 4);
   await tap('[data-del42="0"]');
   await page.getByRole('button',{name:'保留作品'}).click();
   assert.equal(await find('#v42GalleryGrid .v42-gallery-card').count(), 4);
   await tap('[data-del42="3"]');
   await page.getByRole('button',{name:'刪除',exact:true}).last().click();
   assert.equal(await find('#v42GalleryGrid .v42-gallery-card').count(),3);
   await tap('#clayBookManage');
  }
  await tap('[data-open42="0"]');
  assert.equal(await find('#v42Name').inputValue(), names.at(-1));
  await tap('#v42DoneTop');
  if(!await find('#v42Order').isVisible()) await tap('.clay-appearance > summary');
  await tap('#v42Order');
  await find('#v42OrderPanel').waitFor();
  await find('#v42OrderPanel img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
  await shot('craft');
  if(candidate&&width===390) {
   const bottom = await find('#v42OrderPanel > a').evaluate(e=>e.getBoundingClientRect().bottom);
   assert(bottom<=height,'Workshop contact is reachable in the first mobile viewport');
  }
  assert.match(await find('#v42OrderPanel a').getAttribute('href'), /^https:\/\/www\.instagram\.com\/wapiti\.earring\/$/);
  if(candidate) {
   for (const [selector, check] of [
    ['#v42OrderImage', b => assert.equal(b.subarray(0,8).toString('hex'), '89504e470d0a1a0a')],
    ['#v42OrderSpec', b => {
     const design = JSON.parse(b);
     assert.equal(design.title, names.at(-1));
     assert(design.left.drawing.length > 0);
    }],
   ]) {
    const download = page.waitForEvent('download',{timeout:15000});
    await tap(selector);
    check(await fs.readFile(await (await download).path()));
   }
   await tap('.clay-craft-back');
   assert.equal(await find('#v42Order').evaluate(e => e===document.activeElement), true);
   assert.equal(await find('#v42OrderPanel').isVisible(), false);
   assert(await find('#v42SaveFinal').isVisible());
   if(mobile) await tap('#clayMobileMenu > summary');
   await tap('#catGalleryNav');
  } else await page.goto(app + '/gallery.html?look=clay');
  const gallery = find('#cgGrid .work');
  await gallery.first().waitFor();
  assert.equal(await gallery.count(),4);
  assert.equal(await page.locator('html.cat-clay-public').count(), candidate ? 1 : 0);
  await gallery.first().locator('img').evaluate(img=>img.decode());
  if (candidate && mobile) assert.equal(await find('#cgGrid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1);
  await shot('gallery');
  await tap('#cgFeatured');
  await gallery.first().waitFor();
  assert.equal(await gallery.count(),1);
  await gallery.first().click();
  await find('#cgDetail').waitFor();
  await find('#cgImage').evaluate(img=>img.decode());
  assert.equal(await find('#cgStory').textContent(),'午後的窗邊，光慢慢落在貓咪身上。');
  if(candidate) assert.equal(new URL(page.url()).searchParams.has('look'),false);
  await shot('gallery-detail');
  if(candidate) {
   await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('fixture_denied')}}}));
   await tap('#cgShare');
   await find('#cgLink').waitFor();
   assert.equal(new URL(await find('#cgLink').inputValue()).search,'?id='+items[0].publicId);
   withdrawn=true;
   await page.reload();
   await find('#cgReturn').waitFor();
   assert.equal(await find('#cgDetail').isVisible(),false);
   await tap('#cgReturn');
   await gallery.first().waitFor();
   showItems=false;
   await page.reload();
   await find('#cgStatus').filter({hasText:'目前還沒有公開作品'}).waitFor();
   publicRead=false;
   await page.reload();
   await find('#cgStatus').filter({hasText:'尚未開放'}).waitFor();
   assert.equal(await gallery.count(),0);
   publicRead=true;showItems=true;
   await page.goto(app+'/gallery.html?look=classic');
   await gallery.first().waitFor();
   assert.equal(await page.locator('html.cat-clay-public').count(),0);
   assert.equal(await gallery.first().getAttribute('href'),'./gallery.html?id='+items[0].publicId+'&look=classic');
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(networkViolations, []);
  console.log('PASS', candidate ? 'candidate' : 'baseline', width+'×'+height, 'collection, craft, public stories');
 } finally {
  await context.close();
 }
}

try {
 if (out) await fs.mkdir(out,{recursive:true});
 for (const [width,height] of [[320,568],[390,844],[1280,900]]) {
  if(baseline) await verify(baseline,width,height,false);
  await verify(origin,width,height,true);
 }
} finally { await browser.close(); }
