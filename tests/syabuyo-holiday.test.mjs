import test from 'node:test';
import assert from 'node:assert/strict';
import {temporarilyPaused,syabuyoHolidayNotice,campaignStatus} from '../app/status.mjs';
import {catalogEntryCurrent,renderCatalog} from '../app/catalog.mjs';

const brand={id:'syabuyo',homeUrl:'https://www.skylark.co.jp/syabuyo/'};
const banquetUrl=brand.homeUrl+'menu/enkai/',lunchUrl=brand.homeUrl+'menu/lunch.html';
const dates=[
 ['2026-12-27T23:59:59+09:00',false,false,true],
 ['2026-12-28T00:00:00+09:00',true,false,true],
 ['2026-12-29T00:00:00+09:00',true,true,true],
 ['2027-01-03T23:59:59+09:00',true,true,true],
 ['2027-01-04T00:00:00+09:00',true,false,true],
 ['2027-01-04T23:59:59+09:00',true,false,true],
 ['2027-01-05T00:00:00+09:00',false,false,false]
];
const f={updatedAt:'fixture',campaigns:[]};
function course(id,title,sourceUrl,extra={}){
 return {id,brandId:brand.id,kind:'course',title,officialUrl:sourceUrl,sourceUrl,price:{amount:3000,text:'税込3,000円',taxIncluded:true},context:{service:'ディナー',days:'平日',audience:'大人'},verificationState:'confirmed',...extra};
}
const normal=[
 course('banquet','【平日ディナー限定】宴会コース',banquetUrl),
 course('banquet-drink','宴会コースの飲み放題',banquetUrl,{kind:'drink'}),
 course('lunch','平日限定¥999(税込¥1,099)豚肉2皿ランチ',lunchUrl,{price:{amount:1099,text:'税込1,099円',taxIncluded:true}}),
 course('sushi','しゃぶしゃぶ寿司コース',banquetUrl),
 course('drink','ソフトドリンク飲み放題',banquetUrl,{kind:'drink',evidenceText:'同じ公式ページには宴会コース休止の案内も記載'}),
 course('other-lunch','平日ランチ 豚2種食べ放題',lunchUrl,{evidenceText:'同じ公式ページには2皿限定ランチ休止の案内も記載'})
];
const student=course('student','学生限定食べ放題 豚コース',brand.homeUrl+'gakusei/index.html');
const fallback=normal.map(e=>({id:e.id,brandId:e.brandId,kind:e.kind,title:e.title,sourceUrl:e.sourceUrl,officialUrl:e.officialUrl,priceText:e.price.text,verificationState:'reviewed_fallback',conditions:['平日','ディナー']}));
function checkHtml(html,prefix,banquet,lunch){
 for(const id of ['banquet','banquet-drink'])assert.equal(html.includes('data-catalog-id="'+prefix+id+'"'),!banquet,id);
 assert.equal(html.includes('data-catalog-id="'+prefix+'lunch"'),!lunch,'lunch');
 for(const id of ['sushi','drink','other-lunch'])assert.ok(html.includes('data-catalog-id="'+prefix+id+'"'),id);
}
test('しゃぶ葉 holiday holds are separate JST-inclusive intervals and title-scoped',()=>{
 for(const [iso,banquet,lunch,notice] of dates){
  const now=new Date(iso);
  assert.equal(temporarilyPaused(normal[0],now),banquet,iso+' banquet');
  assert.equal(temporarilyPaused(normal[1],now),banquet,iso+' banquet drinks');
  assert.equal(temporarilyPaused(normal[2],now),lunch,iso+' lunch');
  assert.equal(temporarilyPaused({...normal[2],title:'２皿限定ランチ（60分）'},now),lunch,'official variant');
  assert.equal(temporarilyPaused(student,now),banquet,iso+' student');
  assert.equal(syabuyoHolidayNotice(brand.id,now),notice);
  for(const row of normal.slice(3))assert.equal(temporarilyPaused(row,now),false,row.title);
  for(const row of [normal[0],normal[2]])assert.equal(catalogEntryCurrent({...row,checkedAt:now.toISOString()},f,now),!temporarilyPaused(row,now));
 }
 const held=new Date('2026-12-30T12:00:00+09:00');
 assert.equal(temporarilyPaused({...normal[0],brandId:'yuzuan'},held),false);
 assert.equal(temporarilyPaused({...normal[0],officialUrl:'https://example.org/syabuyo/menu/enkai/',sourceUrl:'https://example.org/syabuyo/menu/enkai/'},held),false);
 assert.equal(syabuyoHolidayNotice('yuzuan',held),false);
 assert.equal(campaignStatus({...normal[0],endDate:'2026-12-27'},held).paused,undefined,'expired offer is not revived');
});
test('normal catalog, reviewed fallback and explicit current banquet price use the same holds',()=>{
 for(const [iso,banquet,lunch,notice] of dates){
  const now=new Date(iso),checkedAt=now.toISOString();
  const data={schemaVersion:1,fairsUpdatedAt:f.updatedAt,entries:normal.map(e=>({...e,checkedAt}))};
  const html=renderCatalog(brand,data,f,{assets:[]},now);
  checkHtml(html,'',banquet,lunch);
  const reviewed=renderCatalog(brand,null,f,{assets:[]},now,{offers:fallback.map(e=>({...e,checkedAt}))});
  checkHtml(reviewed,'reviewed-',banquet,lunch);
  const explicit=renderCatalog(brand,null,f,{assets:[]},now,{offers:[{...fallback[0],checkedAt,verificationState:undefined}]});
  assert.equal(explicit.includes('data-catalog-id="explicit-banquet"'),!banquet);
  for(const value of [html,reviewed,explicit]){
   assert.equal(value.includes('公式年末年始案内'),notice);
   if(notice){assert.match(value,/12\/28〜1\/4は宴会コース・学生限定食べ放題/);assert.match(value,/12\/29〜1\/3は豚肉2皿ランチ/);}
  }
 }
});
