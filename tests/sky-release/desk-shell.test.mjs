import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const sky=fs.readFileSync(new URL('../../research-tools/sky/what-was-in-the-sky.html',import.meta.url),'utf8');
const nav=fs.readFileSync(new URL('../../assets/secondary-editorial-nav.js',import.meta.url),'utf8');
test('historical sky page uses the shared branded Desk shell, theme and destination dock',()=>{
 assert.match(sky,/<header class="top"><div class="wrap"><a href="\/" class="brand"><img src="\/assets\/disclosure-desk-mark\.svg"/);
 assert.match(sky,/href="\/assets\/research-public\.css/);
 assert.match(sky,/href="\/assets\/secondary-editorial-nav\.css/);
 assert.match(sky,/<script defer src="\/assets\/site-dock\.js[^"]*"><\/script><script defer src="\/assets\/secondary-editorial-nav\.js[^"]*"><\/script>/);
 assert.match(nav,/page === '\/research-tools\/sky\/what-was-in-the-sky'/);
 assert.match(sky,/id="main-content" class="wrap sky-main"/);
 assert.match(sky,/<details class="sky-privacy"><summary>Data coverage &amp; privacy<\/summary>/);
 assert.match(sky,/exact coordinates stay in your browser/);
 assert.match(sky,/connect-src 'self'/);
 assert.match(sky,/form-action 'none'/);
});
