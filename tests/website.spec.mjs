import {test,expect} from '@playwright/test';
test('approved illustration, real details and readable desktop layout', async ({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await expect(page).toHaveTitle(/Bibi & Matt/);
 await expect(page.locator('.hero-art').first()).toBeVisible();
 expect(await page.locator('.hero-art').first().evaluate(i=>i.complete&&i.naturalWidth>1000)).toBe(true);
 await expect(page.locator('#ceremony h3')).toHaveText('Paróquia São João Batista');
 await expect(page.locator('#ceremony .text-link')).toHaveAttribute('href','https://maps.app.goo.gl/K4VxHE4jRkmT7xyH6');
 await expect(page.locator('.date-note')).toContainText('confirmed');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});
test('language and visual theme are independent, translated and persistent', async({page})=>{
 await page.goto('/?invite=guest#home');
 await page.getByRole('button',{name:'PT-BR',exact:true}).click();
 await expect(page).toHaveURL(/\?invite=guest&lang=pt#home$/);
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
 await expect(page.locator('#hero-title')).toContainText('Nossa forma');
 await expect(page.locator('label[for=guest-name]')).toHaveText('Seu nome');
 await page.getByRole('switch').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','australia');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
 await expect(page.locator('#heritage-note')).toContainText('sol australiano');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('data-theme','australia');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
 await page.getByRole('button',{name:'EN',exact:true}).click();
 await expect(page.locator('#hero-title')).toContainText('Our favourite');
 await expect(page.locator('html')).toHaveAttribute('data-theme','australia');
});
test('shared language links override browser and saved preferences',async({page})=>{
 await page.goto('/?lang=pt');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
 await expect(page.locator('#hero-title')).toContainText('Nossa forma');
 await expect(page.locator('label[for=guest-name]')).toHaveText('Seu nome');
 await page.evaluate(() => localStorage.setItem('bm-language','pt'));
 await page.goto('/?lang=en');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('#hero-title')).toContainText('Our favourite');
 await expect(page.locator('label[for=guest-name]')).toHaveText('Your name');
 await page.goto('/?lang=fr');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');
});
test('Brazilian Portuguese browser gets Portuguese on first visit',async({browser})=>{
 const context=await browser.newContext({locale:'pt-BR'});
 const page=await context.newPage();await page.goto('http://127.0.0.1:8080');
 await expect(page.locator('html')).toHaveAttribute('lang','pt-BR');await context.close();
});
test('mobile hero artwork extends behind the invitation in both languages and themes',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.emulateMedia({reducedMotion:'reduce'});
 for (const [lang, title] of [['en','Our favourite'],['pt','Nossa forma']]) {
  await page.goto('/?lang='+lang);
  await expect(page.locator('#hero-title')).toContainText(title);
  const art = page.locator(lang === 'en' ? '.hero-art:not(.hero-art-au)' : '.hero-art-au');
  if (lang === 'pt') await page.getByRole('switch').click();
  await expect(art).toHaveCSS('opacity','1');
  const copyBounds = await page.locator('.hero-copy').boundingBox();
  const artBounds = await art.boundingBox();
  expect(artBounds.y).toBeLessThanOrEqual(copyBounds.y);
  expect(artBounds.y + artBounds.height).toBeGreaterThanOrEqual(copyBounds.y + copyBounds.height);
  expect(artBounds.x).toBeLessThanOrEqual(copyBounds.x);
  expect(artBounds.x + artBounds.width).toBeGreaterThanOrEqual(copyBounds.x + copyBounds.width);
 }
});
for (const width of [360,390,768,1440]) {
 test('no horizontal overflow at '+width+'px, in both languages',async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.goto('/');
  for(const lang of ['en','pt']){
   await page.locator('[data-language='+lang+']').click();
   await page.locator('#rsvp').scrollIntoViewIfNeeded();
   if(await page.locator('#open-letter').isVisible()) await page.locator('#open-letter').click();
   await expect(page.locator('#envelope-stage')).toHaveClass(/is-open/);
   await expect(page.locator('#rsvp-letter')).not.toHaveAttribute('inert','');
   await page.waitForTimeout(1100);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+' overflow at '+width).toBe(true);
   await expect(page.locator('#guest-name')).toBeVisible();
   await expect(page.locator('.send-button')).toBeVisible();
  }
 });
}
async function fillRsvp(page){
 await page.goto('/');await page.locator('#rsvp').scrollIntoViewIfNeeded();
 await page.locator('#open-letter').click();
   await expect(page.locator('#envelope-stage')).toHaveClass(/is-open/);
   await expect(page.locator('#rsvp-letter')).not.toHaveAttribute('inert','');
 await page.locator('#guest-name').fill('Website test - never emailed');
 await page.locator('#guest-email').fill('test@example.com');
 await page.locator('input[name=Attendance][value=Yes]').check();
 await page.locator('#guest-count').selectOption('2');
}
test('RSVP submits in-page to the configured recipients without sending test mail',async({page})=>{
 let payload;
 await page.route('https://formsubmit.co/ajax/**',async route=>{
  payload=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({success:'true',message:'Form submitted successfully'})});
 });
 await fillRsvp(page);
 await page.getByRole('button',{name:'Send RSVP',exact:true}).click();
 await expect(page.locator('#rsvp-success')).toBeVisible();
 expect(payload._cc).toBe('matt@mattcarolan.net');
 expect(payload['Number of guests']).toBe('2');
 expect(payload['Dietary requirements']).toBeUndefined();
 expect(payload['Wedding date']).toContain('2028');
});
test('service failure keeps the answers and offers a retry',async({page})=>{
 await page.route('https://formsubmit.co/ajax/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"success":false}'}));
 await fillRsvp(page);await page.locator('.send-button').click();
 await expect(page.locator('#form-status')).toContainText("couldn't confirm");
 await expect(page.locator('#guest-name')).toHaveValue('Website test - never emailed');
 await expect(page.locator('.send-button')).toBeEnabled();
 await expect(page.locator('#rsvp-success')).toBeHidden();
});
test('activation acknowledgement never pretends an RSVP was delivered',async({page})=>{
 await page.route('https://formsubmit.co/ajax/**',route=>route.fulfill({status:200,contentType:'application/json',body:'{"success":true,"message":"Please activate your form by checking your email"}'}));
 await fillRsvp(page);await page.locator('.send-button').click();
 await expect(page.locator('#form-status')).toContainText('awaiting activation');
 await expect(page.locator('#rsvp-success')).toBeHidden();
});
test('declining records zero guests and preserves form accessibility',async({page})=>{
 let payload;
 await page.route('https://formsubmit.co/ajax/**',async route=>{payload=route.request().postDataJSON();await route.fulfill({contentType:'application/json',body:'{"success":true}'});});
 await fillRsvp(page);await page.locator('input[name=Attendance][value=No]').check();
 await expect(page.locator('#guest-count')).toBeDisabled();
 await page.locator('.send-button').click();
 await expect(page.locator('#rsvp-success')).toBeVisible();
 expect(payload['Number of guests']).toBe('0');
});
test('reduced motion opens envelope and permits keyboard form use',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');await page.locator('#rsvp').scrollIntoViewIfNeeded();
 await page.locator('#open-letter').focus();await page.keyboard.press('Enter');
 await expect(page.locator('#rsvp-letter')).not.toHaveAttribute('inert','');
 await page.locator('#guest-name').focus();await expect(page.locator('#guest-name')).toBeFocused();
});
test('the translated RSVP prompt points to the seal and also opens the form', async ({page}) => {
 for (const [lang, width, height, name] of [
  ['en', 1440, 900, /wax seal below to open the RSVP form/],
  ['pt', 320, 650, /lacre de cera abaixo para abrir o formulário/],
 ]) {
  await page.setViewportSize({width, height});
  await page.goto(`/?lang=${lang}#rsvp`);
  const prompt = page.getByRole('button', {name});
  const seal = page.locator('#open-letter');
  await expect(prompt).toBeVisible();
  await expect(prompt).toHaveAttribute('aria-expanded', 'false');
  const arrows = await prompt.locator('svg').boundingBox();
  const wax = await seal.boundingBox();
  expect(arrows.y + arrows.height).toBeLessThan(wax.y);
  expect(Math.abs(arrows.x + arrows.width / 2 - wax.x - wax.width / 2)).toBeLessThan(2);
  if (lang === 'en') await prompt.press('Enter');
  else await prompt.click();
  await expect(prompt).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#rsvp-open-prompt')).toBeHidden();
  await expect(page.locator('#guest-name')).toBeFocused();
  await expect(page.locator('#guest-name')).toBeInViewport({ratio: 1});
 }
});
 test('scroll leaves letter sealed until the wax seal is activated',async({page})=>{
 await page.goto('/');await page.locator('#rsvp').scrollIntoViewIfNeeded();
 await page.waitForTimeout(1200);
 await expect(page.locator('#envelope-stage')).not.toHaveClass(/is-open/);
 await expect(page.locator('#rsvp-letter')).toHaveAttribute('inert','');
 await expect(page.locator('#open-letter')).toHaveText(/Click to Open/);
 await expect(page.locator('#dietary')).toHaveCount(0);
 await expect(page).toHaveTitle(/2028/);
 await page.locator('#open-letter').click();
 await expect(page.locator('#rsvp-letter')).not.toHaveAttribute('inert','');
 await expect(page.locator('#guest-name')).toBeFocused();
 });

test('activation rejection is specific even when service success is false',async({page})=>{
 await page.route('https://formsubmit.co/ajax/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({success:false,message:'Please activate your form'})}));
 await fillRsvp(page);await page.locator('.send-button').click();
 await expect(page.locator('#form-status')).toContainText('awaiting activation');
 await expect(page.locator('#guest-name')).toHaveValue('Website test - never emailed');
 await expect(page.locator('#rsvp-success')).toBeHidden();
});
test('required name, email and attendance prevent requests',async({page})=>{
 let requests=0;await page.route('https://formsubmit.co/ajax/**',route=>{requests++;return route.abort()});
 await page.goto('/');await page.locator('#open-letter').click();
 await expect(page.locator('#rsvp-letter')).not.toHaveAttribute('inert','');
 await page.locator('.send-button').click();expect(requests).toBe(0);
 await page.locator('#guest-name').fill('Validation test');await page.locator('#guest-email').fill('invalid-email');
 await page.locator('.send-button').click();expect(requests).toBe(0);
 await page.locator('#guest-email').fill('test@example.com');await page.locator('.send-button').click();expect(requests).toBe(0);
});
