'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const origin = 'http://127.0.0.1:4173';
const source = 'https://www.war.gov/medialink/ufo/docs-112026-release-08/DOW-UAP-D172-BAASS_Ten_Month_Report_July-2009.pdf';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:393,height:852},permissions:['clipboard-read','clipboard-write']});
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'));
    await context.addInitScript(() => Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
    const page = await context.newPage();
    async function check(group, url=source) {
      await group.waitFor({state:'visible'});
      const link = group.locator('a[href^="https://www.war.gov/medialink/ufo/"]').first();
      assert.equal(await link.getAttribute('href'),url);
      assert.equal(await link.getAttribute('target'),'_blank');
      await group.locator('[data-baass-share]').click();
      await group.locator('[data-baass-status]').filter({hasText:'Official PDF link copied.'}).waitFor();
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),url);
    }
    await page.goto(origin+'/?dd_tab=archivePage');
    await page.locator('#ddArchiveSourceTools > summary').click();
    await check(page.locator('[data-baass-release]'));
    await page.goto(origin+'/pursue#record-r08-dow-uap-d172');
    await check(page.locator('section[data-baass-release]'));
    await check(page.locator('#record-r08-dow-uap-d172'));
    await page.goto(origin+'/baass-ten-month-report#page=89&q=radar');
    await check(page.locator('[data-baass-release]'),source+'#page=89');
    assert.equal(await page.locator('#reader,#local-pdf,#document-query').count(),0);
    assert.equal(await page.locator('a[href="https://uapreadingroom.com/file/dow-uap-d172/"]').count(),1);
    await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>{window.testShare=data},configurable:true}));
    await page.locator('[data-baass-share]').click();
    await page.locator('[data-baass-status]').filter({hasText:'PDF link shared.'}).waitFor();
    const share = await page.evaluate(()=>window.testShare);
    assert.equal(share.url,source+'#page=89');
    assert.match(share.text,/Disclosure Desk/);
    await page.goto(origin+'/baass-ten-month-report#page=999&q=ignored');
    await page.waitForFunction(expected=>document.getElementById('official-pdf').href===expected,source);
    await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
    await check(page.locator('[data-baass-release]'));
    for (const width of [320,393,820,1280]) {
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Overflow at '+width);
    }
    const manifest = JSON.parse(require('node:fs').readFileSync('.release-staging/public-site/release-manifest.json','utf8'));
    assert.ok(!manifest.files.some(x=>/pdfjs|baass-reader|baass-report\.pdf/.test(x.path)));
    console.log('PASS native source and clipboard sharing, Archive/PURSUE/record links, safe legacy page, no empty reader or PDF assets, responsive source details.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
