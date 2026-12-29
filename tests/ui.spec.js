import {test, expect} from '@playwright/test';
import fs from 'node:fs';

const baseline = JSON.parse(fs.readFileSync(new URL('./dashboard-baseline.json', import.meta.url), 'utf8'));

test('desktop menus fit directly and Solutions links to each product', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', {name:'Visit website'}).click();
  const nav = page.getByRole('navigation', {name:'Website navigation'});
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({width,height:1000});
    for (const name of ['Sectors we serve','Meet buyers and sellers','How it works','About us','Resources','FAQs','Contact']) {
      await expect(nav.getByRole('link', {name,exact:true})).toBeVisible();
    }
    expect(await page.locator('.site-nav').evaluate(e => {
      const children = [...e.children].map(c => c.getBoundingClientRect());
      return children[0].right <= children[1].left && children[1].right <= children[2].left && children[2].right <= e.getBoundingClientRect().right + 1;
    })).toBeTruthy();
  }
  await expect(nav.getByText('More', {exact:true})).toHaveCount(0);
  await nav.locator('summary').click();
  await expect(nav.getByRole('link', {name:'Agri credit line',exact:true})).toBeVisible();
  await expect(nav.getByRole('link', {name:'Buyer financing',exact:true})).toBeVisible();
  await expect(nav.getByRole('link', {name:'Stockist financing',exact:true})).toBeVisible();
  await nav.getByRole('link', {name:'Supplier financing',exact:true}).click();
  await expect(page).toHaveURL(/#solution-supplier-financing$/);
  await expect(page.locator('#solution-supplier-financing')).toBeInViewport();
  await expect(nav.locator('details')).not.toHaveAttribute('open','');
});

test('mobile buyers and sellers menu opens introduction forms and saves a demo request',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'Visit website'}).click();
  await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.getByRole('navigation',{name:'Website navigation'}).getByRole('link',{name:'Meet buyers and sellers',exact:true}).click();
  await expect(page).toHaveURL(/\/buyers-and-sellers$/);
  await expect(page.getByRole('button',{name:'Toggle navigation'})).toHaveAttribute('aria-expanded','false');
  await page.getByRole('button',{name:'Find sellers',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Find sellers for your business'});
  await expect(dialog).toBeVisible();
  expect(await dialog.locator('form').evaluate(e=>e.checkValidity())).toBeFalsy();
  for(const [name,value] of Object.entries({business:'Test Trading',contact:'Test Buyer',email:'buyer@example.com',phone:'+254700000000',location:'Nairobi',products:'Maize',quantity:'500 kg weekly'}))await dialog.locator(`[name="${name}"]`).fill(value);
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Request introduction'}).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('farmtech-introductions'))[0])).toMatchObject({side:'buyer',products:'Maize',quantity:'500 kg weekly'});
  await page.getByRole('button',{name:'Find buyers',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Find buyers for your products'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Find buyers',exact:true})).toBeFocused();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth',390);
});

for(const width of [390,1440]){
  test(`buyers and sellers has its own refreshable page at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:1000});
    await page.goto('/buyers-and-sellers');
    await expect(page).toHaveTitle('Meet buyers and sellers | Farmtech');
    await expect(page.getByRole('heading',{level:1})).toHaveText('Meet buyersand sellers.');
    await expect(page.locator('.site-banner-hero')).toHaveCount(0);
    await expect(page.locator('#solutions')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Find buyers',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Find sellers',exact:true})).toBeVisible();
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth',width);
    await page.reload();
    await expect(page.getByRole('heading',{level:1})).toContainText('Meet buyers');
    await page.getByRole('navigation',{name:'Breadcrumb'}).getByRole('link',{name:'Home',exact:true}).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.site-banner-hero')).toBeVisible();
    await expect(page.locator('#buyers-and-sellers')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/buyers-and-sellers$/);
    await expect(page.locator('.trade-network-page')).toBeVisible();
    if(width<1201)await page.getByRole('button',{name:'Toggle navigation'}).click();
    await page.getByRole('navigation',{name:'Website navigation'}).getByRole('link',{name:'Sectors we serve',exact:true}).click();
    await expect(page).toHaveURL(/\/#sectors$/);
    await expect(page.locator('#sectors')).toBeInViewport();
  });
}

test('expanded application validates business details and submits the demo', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 1000});
  await page.goto('/');
  await page.getByRole('button', {name: 'Visit website'}).click();
  await page.getByRole('button', {name: 'Find your financing', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Business financing application'});
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('Your growth starts here.');
  await expect(dialog).not.toContainText('Demo only. No funds will be transferred.');
  expect((await dialog.boundingBox()).width).toBeGreaterThan(800);
  expect(await dialog.locator('form').evaluate(e => e.checkValidity())).toBeFalsy();
  const values = {contactName:'Test Applicant', email:'test@example.com', phone:'+254700000000', business:'Test Agri Business', location:'Nairobi', monthlyTurnover:'500000', amountRequested:'250000', purpose:'Purchase feed inventory for a confirmed trade order.'};
  for (const [name, value] of Object.entries(values)) await dialog.locator(`[name="${name}"]`).fill(value);
  const selections = {contactRole:'Business owner',businessStructure:'Limited company',sector:'Grains & cereals',county:'Nairobi',registrationStatus:'Business registration',timeInBusiness:'2–5 years',product:'Agri credit line',preferredTerm:'30 days'};
  for (const [name, value] of Object.entries(selections)) await dialog.locator(`[name="${name}"]`).selectOption(value);
  await dialog.locator('[name="authorized"]').check();
  expect(await dialog.locator('form').evaluate(e => e.checkValidity())).toBeTruthy();
  await dialog.getByRole('button', {name:'Submit application'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Demo application received');
});

test('application fits mobile, keeps actions visible, and closes with Escape', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button', {name:'Visit website'}).click();
  const trigger = page.getByRole('button', {name:'Find your financing',exact:true});
  await trigger.click();
  const dialog = page.getByRole('dialog');
  const bounds = await dialog.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  expect(await dialog.evaluate(e => e.scrollWidth <= e.clientWidth)).toBeTruthy();
  const submit = await dialog.getByRole('button', {name:'Submit application'}).boundingBox();
  expect(submit.y + submit.height).toBeLessThan(844);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

for (const width of [390, 768, 1024, 1440, 1600]) {
  test(`larger dashboard typography preserves card dimensions at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 1100});
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    for (const selector of ['.credit-card', '.stat-card', '.product-card', '.page-heading', '.workspace', '.nav-item', '.account']) {
      const bounds = await page.locator(selector).first().boundingBox();
      expect(bounds.height).toBeLessThanOrEqual(baseline[width][selector].h + 1);
      expect(Math.abs(bounds.width - baseline[width][selector].w)).toBeLessThan(1);
    }
    expect(await page.locator('.nav-item').first().evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(12);
    for (const card of await page.locator('.product-card').all()) {
      expect(await card.evaluate(e => e.scrollHeight <= e.clientHeight + 1)).toBeTruthy();
    }
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', width);
  });
}

test('website sectors, solution finder, FAQs, and field notes work', async ({page}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', {name: 'Visit website'}).click();
  await expect(page.locator('.sector-card')).toHaveCount(6);
  await page.getByRole('button', {name: 'Processing', exact: true}).click();
  await expect(page.locator('.sector-card')).toHaveCount(1);
  await expect(page.locator('.sector-card h3')).toHaveText('Food processing');
  await page.getByRole('button', {name: 'All sectors', exact: true}).click();
  await expect(page.locator('.sector-card')).toHaveCount(6);
  await page.getByRole('button', {name: 'Unlock an unpaid invoice'}).click();
  await expect(page.locator('.fit-result h3')).toHaveText('Supplier financing');
  await page.locator('.faq-list summary').first().click();
  await expect(page.locator('.faq-list details').first()).toHaveAttribute('open', '');
  await page.locator('.resource-card').first().click();
  await expect(page.locator('.field-note')).toBeVisible();
  await page.getByRole('button', {name: 'Close field note'}).click();
  await expect(page.locator('.field-note')).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const width of [390, 768, 1024, 1440]) {
  test(`website fits ${width}px screens`, async ({page}) => {
    await page.setViewportSize({width, height: 1000});
    await page.goto('/');
    await page.getByRole('button', {name: 'Visit website'}).click();
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', width);
    const banner = await page.locator('.site-banner-hero').boundingBox();
    for (const selector of ['.site-nav', '.trade-strip', '.site-section', '.site-footer']) {
      for (const element of await page.locator(selector).all()) {
        const bounds = await element.boundingBox();
        expect(Math.abs(bounds.x - banner.x)).toBeLessThan(1);
        expect(Math.abs(bounds.width - banner.width)).toBeLessThan(1);
      }
    }
    if (width < 850) {
      await page.getByRole('button', {name: 'Toggle navigation'}).click();
      await expect(page.getByRole('navigation', {name: 'Website navigation'})).toBeVisible();
      await page.getByRole('link', {name: 'Sectors we serve', exact: true}).first().click();
      await expect(page.getByRole('button', {name: 'Toggle navigation'})).toHaveAttribute('aria-expanded', 'false');
    }
  });
}
