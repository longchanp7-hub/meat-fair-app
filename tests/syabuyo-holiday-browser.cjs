/* The entry point is real deployed code. Dates and response rows below are
 * synthetic, isolated in this disposable browser; no future availability is claimed. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
module.exports=async function checkSyabuyoHoliday({browser,base}){
 const originals=Object.fromEntries(await Promise.all(['brands','fairs','stores','gallery','catalog','offers'].map(async name=>[name,JSON.parse(await fs.readFile('app/data/'+name+'.json','utf8'))])));
 const home='https://www.skylark.co.jp/syabuyo/',enkai=home+'menu/enkai/',lunch=home+'menu/lunch.html';
 const course=(id,title,sourceUrl,extra={})=>({id:'holiday-'+id,brandId:'syabuyo',kind:'course',title,sourceUrl,officialUrl:sourceUrl,price:{amount:3000,text:'税込3,000円',taxIncluded:true},context:{service:'ディナー',days:'平日',audience:'大人'},verificationState:'confirmed',...extra});
 const rows=[
  course('banquet','【平日ディナー限定】宴会コース',enkai),
  course('banquet-drink','宴会コースの飲み放題',enkai,{kind:'drink'}),
  course('lunch','平日限定¥999(税込¥1,099)豚肉2皿ランチ',lunch,{price:{amount:1099,text:'税込1,099円',taxIncluded:true}}),
  course('sushi','しゃぶしゃぶ寿司コース',enkai),
  course('other-drink','ソフトドリンク飲み放題',enkai,{kind:'drink'}),
  course('other-lunch','平日ランチ 豚2種食べ放題',lunch)
 ];
 const offers=[
  {id:'holiday-review-banquet',brandId:'syabuyo',kind:'course',title:'【平日ディナー限定】宴会コース',sourceUrl:home,officialUrl:enkai,priceText:'税込3,000円',conditions:['平日','ディナー'],verificationState:'reviewed_fallback'},
  {id:'holiday-review-banquet-drink',brandId:'syabuyo',kind:'drink',title:'宴会コースの飲み放題',sourceUrl:home,officialUrl:enkai,priceText:'料金に含む',conditions:['平日'],verificationState:'reviewed_fallback'},
  {id:'holiday-review-lunch',brandId:'syabuyo',kind:'course',title:'2皿限定ランチ（60分）',sourceUrl:home,officialUrl:lunch,priceText:'税込1,099円',conditions:['平日','ランチ'],verificationState:'reviewed_fallback'}
 ];
 const page=await browser.newPage({viewport:{width:390,height:900},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const cases=[
  ['2026-12-27T23:58:30+09:00',false,false,true],
  ['2026-12-28T00:00:01+09:00',true,false,true],
  ['2026-12-29T00:00:01+09:00',true,true,true],
  ['2027-01-03T23:59:59+09:00',true,true,true],
  ['2027-01-04T00:00:01+09:00',true,false,true],
  ['2027-01-05T00:00:01+09:00',false,false,false]
 ];
 let checkedAt=new Date(cases[0][0]).toISOString();
 await page.route('**/meat-fair-app/data/*.json',route=>{
  const key=new URL(route.request().url()).pathname.split('/').at(-1).replace('.json','');
  if(!originals[key])return route.continue();
  let data=originals[key];
  if(key==='catalog')data={...data,entries:[...data.entries.filter(x=>x.brandId!=='syabuyo'),...rows.map(x=>({...x,checkedAt}))]};
  if(key==='offers')data={...data,offers:[...data.offers.filter(x=>x.brandId!=='syabuyo'),...offers.map(x=>({...x,checkedAt}))]};
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 const card=page.locator('[data-brand-card="syabuyo"] [data-catalog-brand="syabuyo"]');
 const tile=id=>card.locator('[data-catalog-id="'+id+'"]');
 const result=[];
 try{
  for(const [i,[iso,banquet,pausedLunch,notice]] of cases.entries()){
   const date=new Date(iso);await page.clock.setFixedTime(date);
   if(i===1){
    // Same payload and freshness on both sides of midnight: no reload or
    // changed source stamp can conceal a date-boundary rendering failure.
    const refresh=page.waitForResponse(r=>r.url().endsWith('/data/fairs.json'));
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await refresh;
    await page.waitForFunction(()=>!document.querySelector('[data-catalog-id="holiday-banquet"]'));
   }else{
    checkedAt=date.toISOString();
    await page.goto(base+'?holiday-synthetic='+i,{waitUntil:'domcontentloaded'});
    await page.locator('body[data-ready="true"]').waitFor({timeout:30000});
    await page.locator('[data-brand="syabuyo"]').click();
   }
   await card.waitFor();
   for(const id of ['holiday-banquet','holiday-banquet-drink','reviewed-holiday-review-banquet','reviewed-holiday-review-banquet-drink'])assert.equal(await tile(id).count(),banquet?0:1,iso+' '+id);
   for(const id of ['holiday-lunch','reviewed-holiday-review-lunch'])assert.equal(await tile(id).count(),pausedLunch?0:1,iso+' '+id);
   for(const id of ['holiday-sushi','holiday-other-drink','holiday-other-lunch'])assert.equal(await tile(id).count(),1,iso+' '+id);
   const note=card.locator('.catalog-note').filter({hasText:'年末年始の休止期間'});
   assert.equal(await note.count(),notice?1:0,iso+' notice');
   if(notice){const text=await note.innerText();assert.ok(text.includes('12/28〜1/4')&&text.includes('12/29〜1/3'));}
   result.push({jst:iso,banquetPaused:banquet,twoPlateLunchPaused:pausedLunch,notice,synthetic:true});
  }
  assert.deepEqual(errors,[]);
  return {passed:true,syntheticClock:true,fixtureResponsesOnly:true,midnightRefreshWithoutReload:true,cases:result};
 }finally{await page.close();}
};
