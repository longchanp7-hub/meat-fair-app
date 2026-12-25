import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {campaignStatus,temporarilyPaused,asakumaHolidayNotice} from '../app/status.mjs';
import {catalogEntryCurrent,renderCatalog} from '../app/catalog.mjs';
import {selectMedia} from '../app/gallery.mjs';
import {reviewSemanticallySupported} from '../scripts/review-guard.mjs';
const date=s=>new Date(s);
const before=date('2026-12-25T14:59:59Z'),start=date('2026-12-25T15:00:00Z'),end=date('2027-01-04T14:59:59Z'),after=date('2027-01-04T15:00:00Z');
const base={brandId:'asakuma',title:'休止対象',lifecycleStatus:'current'};
const u=p=>'https://www.asakuma.co.jp/'+p;
const rows=['fair_gakusei-hamburg.html','fair_house-steak.html','menu_gyumabushi.html','menu_recommended-lunch-menu.html','menu_recommended-lunch-menu_without-sb.html','menu/lunchmenu-01.html'].map(p=>({...base,officialUrl:u(p)}));
test('official holiday hold is temporary, local JST and exact brand/paths',()=>{
  for(const r of rows){assert.equal(campaignStatus(r,before).state,'active');assert.equal(campaignStatus(r,start).paused,true);assert.equal(campaignStatus(r,end).paused,true);assert.equal(campaignStatus(r,after).state,'active');}
  for(const p of ['29day.html','salad-bar/','menu/grandmenu-01.html'])assert.equal(temporarilyPaused({...base,officialUrl:u(p)},start),false);
  assert.equal(temporarilyPaused({...rows[0],brandId:'other'},start),false);
  assert.equal(temporarilyPaused({...rows[0],officialUrl:'https://example.org/fair_gakusei-hamburg.html'},start),false);
  assert.equal(campaignStatus({...rows[0],endDate:'2026-12-24'},start).paused,undefined);
});
test('December Meat Day reviewed exact hash, does not recur automatically',async()=>{
  const reviews=JSON.parse(await fs.readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url),'utf8')).reviews;
  const r=reviews.find(x=>x.officialUrl===u('29day.html'));
  assert.equal(r.contentHash,'908a27dcb884e9efdc5446cba80696a9f50765c43e0d2a8fa515c494f4cb2285');
  assert.equal(reviewSemanticallySupported(r,{title:'肉の日',bodyText:'12/26（土）・27（日）は肉の日 50%増量'},{}),false);
  const c={...base,...r.fields,officialUrl:r.officialUrl};
  assert.equal(campaignStatus(c,before).state,'upcoming');assert.equal(campaignStatus(c,start).state,'active');
  assert.equal(campaignStatus(c,date('2026-12-27T14:59:59Z')).state,'active');assert.equal(campaignStatus(c,date('2026-12-27T15:00:00Z')).state,'ended');
  assert.equal(c.allYouCanEat,false);assert.equal(c.price,null);assert.ok(c.targetStores.includes('asakuma-gamagori'));
});
test('catalog and gallery hide held material on same day while other menus remain eligible',()=>{
  const check=start.toISOString(),lunch={...rows[2],sourceUrl:rows[2].officialUrl,checkedAt:check};
  assert.equal(catalogEntryCurrent(lunch,{campaigns:[]},start),false);
  assert.equal(catalogEntryCurrent({...lunch,checkedAt:after.toISOString()},{campaigns:[]},after),true);
  assert.equal(catalogEntryCurrent({...lunch,officialUrl:u('salad-bar/'),sourceUrl:u('salad-bar/')},{campaigns:[]},start),true);
  const c={...rows[1],id:'house',contentHash:'test',imageUrl:u('images/house.jpg')};
  assert.equal(selectMedia([c],'asakuma',{assets:[]},'active',start).length,0);
  const brand={id:'asakuma',homeUrl:u('')},fairs={campaigns:[]};
  assert.match(renderCatalog(brand,null,fairs,{},start),/12\/26〜1\/4.*休止/);
  assert.doesNotMatch(renderCatalog(brand,null,fairs,{},after),/年末年始案内/);
  assert.equal(asakumaHolidayNotice('other',start),false);
});
