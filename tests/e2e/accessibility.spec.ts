import {test,expect,Page} from '@playwright/test';
import {build} from 'vite';import react from '@vitejs/plugin-react';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const root=process.cwd(),base=path.join(root,'work/proofs/accessibility');
const catalogSize=JSON.parse(fs.readFileSync(path.join(root,'compatibility/clients.json'),'utf8')).records.length;
const run=path.join(base,'ui-'+crypto.randomUUID());fs.mkdirSync(run,{recursive:true});
const bundle=path.join(run,'bundle');
const sourceFiles=[...['src','tests'].flatMap(d=>fs.readdirSync(d,{recursive:true}).map(p=>path.join(d,String(p))).filter(p=>fs.statSync(p).isFile())),
 'src-tauri/icons/icon.png','package.json','pnpm-lock.yaml','compatibility/clients.json','runtime/manifest.json'];
const fingerprint=()=>Object.fromEntries(sourceFiles.map(p=>[p.replaceAll('\\','/'),crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')]));
const before=fingerprint(),checks:any[]=[],violations:any[]=[],timings:number[]=[],outcomes:any[]=[];
test.afterEach(async({},info)=>{outcomes.push({name:info.title,status:info.status,expected:info.expectedStatus});});
test.beforeAll(async()=>{
 const mock=path.join(root,'tests/fixtures/desktopTransport.ts');
 await build({configFile:false,logLevel:'silent',plugins:[react(),{name:'no-native',generateBundle(){
  if([...this.getModuleIds()].some(p=>/[\\/]node_modules[\\/]@tauri-apps[\\/]api[\\/]/.test(p)))throw Error('native_api_in_test');
 }}],resolve:{alias:{'@tauri-apps/api/core':mock,'@tauri-apps/api/event':mock,'@tauri-apps/api/webview':mock}},
 define:{'process.env.NODE_ENV':'"production"'},build:{minify:true,emptyOutDir:false,outDir:bundle,
  lib:{entry:path.join(root,'tests/fixtures/desktop.tsx'),name:'DesktopFixture',formats:['iife'],fileName:()=> 'fixture.js',cssFileName:'fixture'}}});
});
async function setup(page:Page,language='tr',theme='dark',scenario='data'){
 await page.route('http://127.0.0.1:54328/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><title>PennyPinch isolated accessibility fixture</title></head><body><div id="root"></div></body></html>'}));
 await page.goto('http://127.0.0.1:54328/');await page.addStyleTag({path:path.join(bundle,'fixture.css')});await page.addScriptTag({path:path.join(bundle,'fixture.js')});
 await page.addScriptTag({path:path.join(root,'node_modules/axe-core/axe.min.js')});
 await page.evaluate(v=>(window as any).DesktopFixture.mount(v.language,v.theme,v.scenario),{language,theme,scenario});
 await expect(page.locator('html')).toHaveAttribute('lang',language);await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
 await expect(page.locator('.overview__metric')).toBeVisible();
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));});
}
async function audit(page:Page,label:string){
 // Theme and top-layer styles may still be committing after an immediate AX assertion.
 await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const result=await page.evaluate(async()=>(window as any).axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
 const failures=result.violations.map((v:any)=>({id:v.id,impact:v.impact,nodes:v.nodes.map((n:any)=>({target:n.target,checks:n.any.map((a:any)=>({id:a.id,data:a.data}))}))}));
 violations.push(...failures.map((v:any)=>({label,...v})));checks.push({label,violations:failures.length,passes:result.passes.length});
}
test('five screens: names, contrast, empty/error/data and responsive actions',async({page})=>{
 for(const language of ['tr','en'])for(const theme of ['dark','light'])for(const scenario of ['data','empty','error']){
  await setup(page,language,theme,scenario);
  const brand=page.getByRole('link',{name:language==='tr'?'PennyPinch genel bakış':'PennyPinch overview',exact:true});
  await expect(brand).toBeVisible();
  const image = await brand.locator('.brand-mark').evaluate(mark => getComputedStyle(mark).backgroundImage);
  const encoded = image.match(/^url\("data:image\/png;base64,([^"]+)"\)$/)?.[1];
  const applied = encoded ? crypto.createHash('sha256').update(Buffer.from(encoded, 'base64')).digest('hex') : null;
  expect(applied).toBe(before[`src/assets/pennypinch-symbol-${theme}.png`]);
  for(const screen of ['overview','sessions','applications','activity','settings']){
   await page.evaluate(()=>{(window as any).__navPaint=null;document.querySelector('.primary-nav')!.addEventListener('click',()=>{const start=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>{(window as any).__navPaint=performance.now()-start;}));},{once:true,capture:true});});
   const navItem=page.locator(`.primary-nav [data-screen="${screen}"]`);
   await navItem.click();
   await expect(navItem).toHaveAttribute('aria-current','page');
   if(screen==='settings'){
    const about=page.getByRole('heading',{name:language==='tr'?'PennyPinch hakkında':'About PennyPinch',exact:true});
    await expect(about).toBeVisible();
    await expect(about.locator('..')).toContainText(/Headroom/);
    const artwork=page.locator('.operating-settings__about img');
    await artwork.scrollIntoViewIfNeeded();
    await expect(artwork).toHaveJSProperty('naturalWidth',1254);
   }
   await expect.poll(()=>page.evaluate(()=>(window as any).__navPaint)).not.toBeNull();timings.push(await page.evaluate(()=>(window as any).__navPaint));
   // Give fixture effects one frame; every IPC stays inside the explicit transport.
   await page.waitForTimeout(40);await audit(page,`${language}-${theme}-${scenario}-${screen}`);
   for(const scale of [1,1.25,1.5]){
    await page.setViewportSize({width:Math.floor(1024/scale),height:Math.floor(720/scale)});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);expect(overflow).toBe(false);
    for(const element of await page.locator('main button:visible,main select:visible,main summary:visible').all()){
     await element.scrollIntoViewIfNeeded();const box=await element.boundingBox();expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(-1);expect(box!.x+box!.width).toBeLessThanOrEqual(page.viewportSize()!.width+1);
    }
   }
   await page.setViewportSize({width:1024,height:720});
  }
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>({label:v.label,id:v.id,targets:v.nodes.map((n:any)=>n.target)}))).toEqual([]);
 expect([...timings].sort((a,b)=>a-b)[Math.ceil(timings.length*.95)-1]).toBeLessThanOrEqual(250);
});
test('keyboard navigation and modal focus stay usable',async({page})=>{
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  await setup(page,language,theme);await page.setViewportSize({width:1024,height:720});
  await page.keyboard.press('Tab');await expect(page.locator('.skip-navigation')).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('main')).toBeFocused();
  await page.locator('.export-button__trigger').focus();await page.keyboard.press('Enter');await expect(page.locator('.export-button__panel')).toBeVisible();await audit(page,`${language}-${theme}-export`);
  await page.keyboard.press('Escape');await expect(page.locator('.export-button__trigger')).toBeFocused();
  await page.locator('.primary-nav [data-screen="activity"]').click();
  await page.locator('.activity__filters summary').click();await page.locator('[name="model-kind"]').selectOption('exact');await page.locator('.activity__filter-actions button[type="submit"]').click();
  await expect(page.locator('[name="model-value"]')).toBeFocused();await expect(page.locator('#activity-model-error')).toHaveAttribute('role','alert');
  await page.locator('.activity__filters summary').click();await page.locator('.activity__rows button').first().click();
  const detail=page.locator('dialog[open]');await expect(detail).toBeVisible();await audit(page,`${language}-${theme}-detail`);await page.keyboard.press('Escape');await expect(page.locator('.activity__rows button').first()).toBeFocused();
  await page.locator('.primary-nav [data-screen="applications"]').click();await page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Codex',exact:true})}).getByRole('button',{name:language==='tr'?'Bağla':'Connect',exact:true}).click();
  const connection=page.locator('.connection-dialog[open]');await expect(connection).toBeVisible();
  await expect(connection.locator('.connection-dialog__actions .button-primary')).toBeEnabled();
  await audit(page,`${language}-${theme}-connect`);
  for(let i=0;i<15;i++){await page.keyboard.press('Tab');expect(await connection.evaluate(d=>d.contains(document.activeElement))).toBe(true);}
  await page.keyboard.press('Escape');await expect(connection).toHaveCount(0);
  await page.locator('.desktop-lifecycle__exit').click();const exit=page.locator('dialog[open]');await expect(exit).toBeVisible();await audit(page,`${language}-${theme}-exit`);await page.keyboard.press('Escape');await expect(page.locator('.desktop-lifecycle__exit')).toBeFocused();
  await page.evaluate(v=>(window as any).DesktopFixture.disconnect(v),language);const remove=page.locator('dialog[open]');await expect(remove).toBeVisible();await audit(page,`${language}-${theme}-remove`);
  for(let i=0;i<6;i++){await page.keyboard.press(i%2?'Shift+Tab':'Tab');expect(await remove.evaluate(d=>d.contains(document.activeElement))).toBe(true);}
  await page.keyboard.press('Escape');await expect(page.locator('#return-focus')).toBeFocused();
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>({label:v.label,id:v.id,targets:v.nodes.map((n:any)=>n.target)}))).toEqual([]);
});
test('compact navigation exposes all five destinations at narrow widths', async ({page})=>{
 const screens=['overview','sessions','applications','activity','settings'];
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  await setup(page,language,theme);
  const tr=language==='tr';
  const names=tr?['Genel bakış','Oturumlar','Uygulamalar','Etkinlik','Ayarlar']:['Overview','Sessions','Applications','Activity','Settings'];
  const navigation=page.getByRole('navigation',{name:tr?'Ana gezinme':'Primary navigation'});
  const destinations=navigation.getByRole('button');
  await expect(destinations).toHaveText(names);
  for(const width of [640,421,420,320]){
   await page.setViewportSize({width,height:720});
   const geometry=await destinations.evaluateAll(nodes=>nodes.map(node=>{
    const box=node.getBoundingClientRect();
    return {left:box.left,right:box.right,top:box.top,height:box.height};
   }));
   expect(new Set(geometry.map(box=>box.top)).size).toBe(width<=420?2:1);
   expect(geometry.every(box=>box.left>=0&&box.right<=width+1&&box.height>=48)).toBe(true);
   expect(await navigation.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  }
  await page.locator('.brand').focus();
  for(let index=0;index<screens.length;index++){
   const button=destinations.nth(index);
   await page.keyboard.press('Tab');await expect(button).toBeFocused();
   await page.keyboard.press('Enter');await expect(button).toHaveAttribute('aria-current','page');
   await expect(button).toHaveAttribute('data-screen',screens[index]);
   await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
   await expect(page.locator('main h1')).toHaveText(names[index]);
   const controls=await page.locator('main button:visible,main select:visible,main summary:visible').evaluateAll(nodes=>nodes.map(node=>{
    const box=node.getBoundingClientRect();
    return [box.left,box.right];
   }));
   expect(controls.every(([left,right])=>left>=-1&&right<=321)).toBe(true);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await audit(page,`${language}-${theme}-compact-${screens[index]}`);
   await expect(button).toBeFocused();
   if(index===0&&tr&&theme==='dark')await page.screenshot({path:path.join(run,'compact-320-tr-dark.png')});
  }
  await expect(page.locator('.desktop-lifecycle__exit')).toBeVisible();
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact))).toEqual([]);
});

test('activity separates comparable input changes from unknown and conflicting measurements', async ({page})=>{
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  const tr=language==='tr';
  await setup(page,language,theme,'activity-comparisons');
  await page.setViewportSize({width:683,height:720});
  await page.locator('.primary-nav [data-screen="activity"]').click();
  const rows=page.locator('.activity__row');
  const cases=[
   {id:'aaaaaaaa',label:tr?'Azaldı':'Reduced',value:tr?'−50 token · %50':'−50 tokens · 50%',counts:['100','50']},
   {id:'bbbbbbbb',label:tr?'Arttı':'Increased',value:tr?'+25 token · %25':'+25 tokens · 25%',counts:['100','125']},
   {id:'11111111',label:tr?'Değişmedi':'Unchanged',value:tr?'0 token · %0':'0 tokens · 0%',counts:['100','100']},
   {id:'22222222',label:tr?'Arttı':'Increased',value:tr?'+10 token':'+10 tokens',counts:['0','10']},
   {id:'33333333',label:tr?'Ölçülemedi':'Unmeasurable',value:null,counts:[]},
   {id:'44444444',label:tr?'Ölçüm çakışması':'Measurement conflict',value:null,counts:[]},
   {id:'cccccccc',label:tr?'Ölçülemedi':'Unmeasurable',value:null,counts:[]},
  ];
  await expect(rows).toHaveCount(cases.length);
  for(const {id,label,value,counts} of cases){
   const record=rows.filter({has:page.locator('.activity__row-id').filter({hasText:id})});
   await expect(record.locator('.activity__change-label')).toHaveText(label);
   if(value===null)await expect(record.locator('.activity__change-value')).toHaveCount(0);
   else await expect(record.locator('.activity__change-value')).toHaveText(value);
   await record.press('Enter');
   const dialog=page.locator('.activity__dialog[open]');
   const summary=dialog.getByRole('region',{name:tr?'Girdi tokenları':'Input tokens',exact:true});
   await expect(summary.locator('.activity__change-label')).toHaveText(label);
   await expect(summary.locator('.activity__input-counts dd')).toHaveText(counts);
   if(value===null)await expect(summary.locator('.activity__change-value')).toHaveCount(0);
   else await expect(summary.locator('.activity__change-value')).toHaveText(value);
   if(id==='33333333')await expect(dialog.locator('.activity__measurement .activity__change-value')).toHaveCount(2);
   await page.keyboard.press('Escape');
   await expect(record).toBeFocused();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await audit(page,`${language}-${theme}-input-changes`);
  if(tr&&theme==='dark')await page.screenshot({path:path.join(run,'activity-comparisons-tr-dark.png'),fullPage:true});
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact))).toEqual([]);
});

test('compatibility: scoped records, responsive details, stale replies and context changes',async({page})=>{
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  for(const scenario of ['data','empty','error']){
   await setup(page,language,theme,scenario);await page.setViewportSize({width:1024,height:720});
   await page.locator('.primary-nav [data-screen="applications"]').click();
   await expect(page.getByRole('button',{name:language==='tr'?'Yeniden tara':'Scan again',exact:true})).toBeEnabled();
   const panel=page.locator('.compatibility');
   await expect(panel.locator('.compatibility__records')).toHaveCount(0);
   const summary=panel.locator(':scope > summary');
   await expect(summary).toHaveText(language==='tr'?'Test edilen sürümler ve bağlantılar':'Tested versions and connections');
   await summary.press('Enter');
   await expect(panel.locator('button')).toBeEnabled();
   if(scenario==='error')await expect(panel.locator('.compatibility__notice')).toContainText(/could not|okunamadı/);
   else{
    await expect(panel.locator('.compatibility__records > li')).toHaveCount(catalogSize);
    await expect(panel).toContainText(/current connection|güncel bağlantı/);
    if(scenario==='empty')await expect(panel).toContainText(/No installations|kurulum yok/);
    if(scenario==='data'){
     await panel.locator('.compatibility__records details > summary').first().click();await audit(page,`${language}-${theme}-catalog-detail`);
     if(language==='tr'&&theme==='dark'||language==='en'&&theme==='light'){
      await panel.locator('summary').first().evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:path.join(run,`catalog-${language}-${theme}.png`)});
     }
    }
   }
   await audit(page,`${language}-${theme}-catalog-${scenario}`);
   for(const scale of [1,1.25,1.5]){
    await page.setViewportSize({width:Math.floor(1024/scale),height:Math.floor(720/scale)});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
    for(const element of await panel.locator('button:visible,summary:visible').all()){
     await element.scrollIntoViewIfNeeded();const box=await element.boundingBox();expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(-1);expect(box!.x+box!.width).toBeLessThanOrEqual(page.viewportSize()!.width+1);
    }
   }
  }
 }
 await setup(page,'en','dark');await page.setViewportSize({width:1024,height:720});await page.locator('.primary-nav [data-screen="applications"]').click();
 await page.evaluate(()=>(window as any).DesktopFixture.blockCompatibility());await page.locator('.compatibility > summary').click();
 const panel=page.locator('.compatibility');await expect(panel.locator('button')).toBeDisabled();
 await page.getByRole('button',{name:'Scan again',exact:true}).click();await expect(panel.locator('button')).toBeDisabled();
 await page.evaluate(()=>(window as any).DesktopFixture.releaseCompatibility());await expect(panel.locator('button')).toBeEnabled();
 await expect(panel.locator('.compatibility__notice')).toContainText('context changed');await expect(panel.locator('.compatibility__records')).toHaveCount(0);
 await panel.locator('button').click();await expect(panel.locator('.compatibility__records > li')).toHaveCount(catalogSize);
 await page.evaluate(()=>(window as any).DesktopFixture.blockDiscoveryScan());await page.getByRole('button',{name:'Scan again',exact:true}).click();
 await expect(panel.locator('.compatibility__records')).toHaveCount(0);await expect(panel.locator('.compatibility__notice')).toContainText('operation is in progress');
 await page.evaluate(()=>(window as any).DesktopFixture.releaseDiscoveryScan());await expect(page.getByRole('button',{name:'Scan again',exact:true})).toBeEnabled();
 await panel.locator('button').click();await expect(panel.locator('.compatibility__records > li')).toHaveCount(catalogSize);
 await page.evaluate(()=>(window as any).DesktopFixture.bumpCompatibilityContext());await panel.locator('button').click();await expect(panel.locator('.compatibility__notice')).toContainText('settings context changed');
 expect(violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>({label:v.label,id:v.id}))).toEqual([]);
});

test('savings tips respect the preference and fresh observations', async ({page})=>{
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  const title=language==='tr'?'Tasarruf ipuçları':'Savings tips';
  const nav=(screen:string)=>page.locator(`.primary-nav [data-screen="${screen}"]`);
  await page.setViewportSize({width:683,height:720});
  await setup(page,language,theme,'recommendations');
  const panel=page.getByRole('region',{name:title,exact:true});
  await expect(page.locator('.overview__percent')).toHaveClass(/is-increase/);
  await expect(panel).toHaveCount(0);
  await nav('settings').click();
  const toggle=page.getByRole('checkbox',{name:title,exact:true});
  await expect(toggle).not.toBeChecked();await toggle.focus();await page.keyboard.press('Space');
  await expect(toggle).toBeChecked();
  await nav('overview').click();
  await expect(panel.getByRole('article')).toHaveCount(4);
  await expect(panel.getByRole('button')).toHaveCount(2);
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await expect(panel.locator('time')).toHaveAttribute('datetime','2026-11-08T12:00:00Z');
  await expect(panel.getByText('fixture-provider · fixture-model',{exact:true})).toBeVisible();
  await audit(page,`${language}-${theme}-recommendations`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  if(language==='tr'&&theme==='dark'){
   await panel.evaluate(element=>element.scrollIntoView({block:'start'}));
   await page.screenshot({path:path.join(run,'recommendations-tr-dark.png')});
  }
  const activity=panel.getByRole('button',{name:language==='tr'?'Etkinlikleri aç':'Open activity'});
  await activity.focus();await page.keyboard.press('Enter');
  await expect(nav('activity')).toHaveAttribute('aria-current','page');
  await nav('overview').click();
  await panel.getByRole('button',{name:language==='tr'?'Uygulamaları denetle':'Review applications'}).click();
  await expect(nav('applications')).toHaveAttribute('aria-current','page');
  await nav('overview').click();
  await page.evaluate(()=>(window as any).DesktopFixture.resolveRecommendations());
  await page.getByRole('button',{name:language==='tr'?'Yenile':'Refresh',exact:true}).click();
  await expect(panel).toHaveCount(0);
  await nav('settings').click();await expect(toggle).toBeChecked();await toggle.uncheck();await expect(toggle).not.toBeChecked();
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>({label:v.label,id:v.id}))).toEqual([]);
});

test('settings guidance keeps optional tools collapsed and separates local trials from advice', async ({page})=>{
 await page.addInitScript(()=>{
  // Exercise the Windows-only file controls with the isolated IPC fixture on every host.
  Object.defineProperty(navigator,'userAgent',{get:()=> 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'});
 });
 for(const language of ['tr','en'])for(const theme of ['dark','light']){
  const tr=language==='tr';
  const nav=(screen:string)=>page.locator(`.primary-nav [data-screen="${screen}"]`);
  await page.setViewportSize({width:683,height:720});
  await setup(page,language,theme,'settings-guidance');
  await nav('settings').click();
  const learn=page.locator('.learn-settings');
  const learnSummary=learn.locator(':scope > summary');
  const choose=learn.getByRole('button',{name:tr?'Oturum dosyası seç':'Choose session file',exact:true});
  const trials=learn.getByRole('checkbox',{name:tr?'Kural denemeleri (deneysel)':'Rule trials (experimental)',exact:true});
  const chooseTrial=learn.getByRole('button',{name:tr?'Deneme için oturum seç':'Choose a session to test',exact:true});
  await expect(learnSummary).toHaveText(tr?'Oturumdan öğren (Learn)':'Learn from a session');
  await expect(choose).toBeHidden();
  await learnSummary.press('Enter');
  await expect(learn).toContainText(tr?'dosya yolu':'file path');
  await expect(trials).not.toBeChecked();
  await expect(chooseTrial).toHaveCount(0);
  if(tr&&theme==='light'){
   await learnSummary.evaluate(element=>element.scrollIntoView({block:'start'}));
   await page.screenshot({path:path.join(run,'settings-guidance-tr-light.png')});
  }
  await choose.click();
  await expect(learn).toContainText(tr?'3 başarısız çağrı':'3 failed calls');
  await trials.check();
  await expect(page.getByRole('region',{name:tr?'Gelişmiş':'Advanced',exact:true}).getByRole('status').filter({hasText:tr?'Tercihler kaydedildi.':'Preferences saved.'})).toBeVisible();
  await chooseTrial.click();
  await expect(learn).toContainText(tr?'Oturum hazır.':'The session is ready.');
  await expect(learn).not.toContainText(tr?'art arda en az üç kez başarısız':'failed at least three times in a row');
  await learn.getByRole('button',{name:tr?'Kayıtlı çıktıda dene':'Try on saved output',exact:true}).click();
  await expect(learn).toContainText(tr?'300 → 120 bayt':'300 → 120 bytes');
  await learnSummary.press('Enter');
  await expect(trials).toBeHidden();
  await learnSummary.press('Enter');
  await expect(trials).toBeChecked();
  await expect(learn).toContainText(tr?'300 → 120 bayt':'300 → 120 bytes');

  const protection=page.locator('details').filter({has:page.locator('#protected-tools')});
  const tools=page.getByRole('textbox',{name:tr?'Korunacak araç adları':'Tool names to protect',exact:true});
  await expect(tools).toBeHidden();
  await protection.locator(':scope > summary').press('Enter');
  await expect(tools).toBeVisible();
  await expect(tools).toHaveAccessibleDescription(/sıkıştırmadan|without compression/);
  await expect(tools).toHaveAccessibleDescription(/elle|manually/);
  await audit(page,`${language}-${theme}-settings-guidance`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await nav('overview').click();await nav('settings').click();
  await learnSummary.press('Enter');
  await expect(trials).toBeChecked();
  await trials.uncheck();
  await expect(chooseTrial).toHaveCount(0);
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact))).toEqual([]);
});

test('settings groups save only their own changes and keep feedback local', async ({page})=>{
 await setup(page,'en','light','settings-guidance');
 const nav=(screen:string)=>page.locator(`.primary-nav [data-screen="${screen}"]`);
 await nav('settings').click();
 const groups=page.locator('.settings-card > section > h2,.settings-card > section > div > h2');
 await expect(groups).toHaveText(['Appearance','Window','Data and privacy','Updates','Advanced','About PennyPinch']);
 const group=(name:string)=>page.getByRole('region',{name,exact:true});
 const appearance=group('Appearance'), window=group('Window'), data=group('Data and privacy'), advanced=group('Advanced');
 const saved=(region:ReturnType<typeof group>)=>region.getByRole('status').filter({hasText:'Preferences saved.'});
 const retention=data.getByRole('combobox',{name:'Local measurement retention',exact:true});
 const saveRetention=data.getByRole('button',{name:'Save retention period',exact:true});
 const confirm=data.getByRole('checkbox',{name:'I understand this permanent cleanup warning',exact:true});
 const tray=window.getByRole('checkbox',{name:'Keep running in the tray',exact:true});
 await retention.selectOption('7');
 await expect(saveRetention).toBeDisabled();
 await expect(confirm).toBeVisible();
 await tray.uncheck();
 await window.getByRole('button',{name:'Save window setting',exact:true}).press('Enter');
 await expect(saved(window)).toBeVisible();
 await expect(saved(data)).toHaveCount(0);
 await expect(retention).toHaveValue('7');
 await expect(confirm).not.toBeChecked();
 await expect(saveRetention).toBeDisabled();
 await appearance.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');
 await expect(saved(appearance)).toBeVisible();
 await expect(retention).toHaveValue('7');
 await confirm.check();
 await saveRetention.press('Enter');
 await expect(saved(data)).toBeVisible();
 await expect(saved(appearance)).toHaveCount(0);
 await expect(confirm).toHaveCount(0);

 const protection=advanced.getByText('Tool output protection',{exact:true});
 const tools=advanced.getByRole('textbox',{name:'Tool names to protect',exact:true});
 await protection.press('Enter');
 const saveTools=advanced.getByRole('button',{name:'Save tool list',exact:true});
 await tools.fill('invalid name');
 await expect(saveTools).toBeDisabled();
 await tools.fill('fixture_tool');
 await page.evaluate(()=>(window as any).DesktopFixture.failNextPreferenceSave());
 await saveTools.press('Enter');
 await protection.press('Enter');
 await expect(advanced.getByRole('alert')).toContainText('PennyPinch could not save preferences.');
 await expect(appearance.getByRole('alert')).toHaveCount(0);
 await advanced.getByRole('button',{name:'Read again',exact:true}).click();
 await protection.press('Enter');
 await expect(tools).toHaveValue('fixture_tool');
 await saveTools.press('Enter');
 await expect(saved(advanced)).toBeVisible();
 await nav('overview').click();
 await nav('settings').click();
 await expect(tray).not.toBeChecked();
 await expect(retention).toHaveValue('7');
 await protection.press('Enter');
 await expect(tools).toHaveValue('fixture_tool');
 await audit(page,'en-dark-settings-saved');
});

test('first use: one entry, OpenCode review before Apply, and a saved connection', async ({page})=>{
 for (const [language, theme] of [['tr','dark'],['en','light']]) {
  await setup(page,language,theme,'first-connection');
  const tr=language==='tr';
  await page.setViewportSize(tr?{width:1180,height:770}:{width:682,height:540});
  const history=()=>page.evaluate(()=>(window as any).DesktopFixture.connectionHistory());
  const choose=page.getByRole('button',{name:tr?'Uygulama seç':'Choose an application',exact:true});
  await expect(choose).toBeVisible();
  await expect(page.locator('.problem-notice')).toBeHidden();
  await page.screenshot({path:path.join(run,`first-overview-${language}.png`)});
  await choose.click();
  const card=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'OpenCode',exact:true})});
  const connect=card.getByRole('button',{name:tr?'Bağla':'Connect',exact:true});
  await expect(connect).toBeEnabled();
  await page.screenshot({path:path.join(run,`first-applications-${language}.png`)});
  expect(await history()).toEqual([]);
  await connect.click();
  const dialog=page.getByRole('dialog',{name:/OpenCode/});
  await dialog.getByRole('button',{name:tr?'Bağlantıyı incele':'Review connection',exact:true}).click();
  await expect(dialog).toContainText(tr?'1 sağlayıcı rotası':'1 provider route');
  await page.screenshot({path:path.join(run,`first-review-${language}.png`)});
  expect(await history()).toEqual(['start','preview']);
  await audit(page,`${language}-${theme}-first-review`);
  await dialog.getByRole('button',{name:tr?'Bağlan':'Connect',exact:true}).click();
  await expect(dialog.getByText(tr?'Bağlantı kaydedildi':'Connection saved',{exact:true})).toBeVisible();
  expect(await history()).toEqual(['start','preview','remember','apply']);
  await dialog.getByRole('button',{name:tr?'Bitti':'Done',exact:true}).click();
  await expect(card.getByRole('status')).toHaveText(tr?'Bağlantı kaydedildi':'Connection saved');
  await page.locator('.connection-help > summary').press('Enter');
  await expect(page.locator('.problem-notice__check')).toBeVisible();
  await page.locator('.primary-nav [data-screen="overview"]').click();
  await expect(page.getByText(tr?'İlk istek bekleniyor':'Waiting for the first request',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:tr?'Uygulama seç':'Choose an application',exact:true})).toHaveCount(0);
 }
 expect(violations.filter(v=>['critical','serious'].includes(v.impact))).toEqual([]);
});

test.afterAll(async()=>{
 const after=fingerprint();const sorted=[...timings].sort((a,b)=>a-b),p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]??null;
 fs.writeFileSync(path.join(run,'result.json'),JSON.stringify({passed:outcomes.length===9&&checks.length===131&&outcomes.every(v=>v.status===v.expected)&&violations.every(v=>!['critical','serious'].includes(v.impact))&&JSON.stringify(before)===JSON.stringify(after),outcomes,checks,violations,timing:{samples:timings.length,p95_ms:p95,threshold_ms:250,scope:'browser click event to second animation frame; excludes test-driver waiting'},before,after,environment:{node:process.version,platform:process.platform,scope:'real App, isolated transport; viewport equivalents are not real OS DPI'}},null,2)+'\n');
 console.log(JSON.stringify({run:path.relative(root,run),audits:checks.length,violations:violations.length,navigation_p95_ms:p95}));
});
