import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {SOURCES} from '../scripts/source-registry.mjs';
import {allowedDetail,canonicalPressUrl,discoverLinks,extractPage,datesFor,FOOD_TITLE,NON_FOOD,dedupCampaigns} from '../scripts/site-profiles.mjs';
import {reviewSemanticallySupported} from '../scripts/review-guard.mjs';
import {campaignStatus} from '../app/status.mjs';

const reviews=JSON.parse(await fs.readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url),'utf8')).reviews;
const url='https://prtimes.com/main/html/rd/p/000000419.000130952.html';
const brand=SOURCES.find(b=>b.brandId==='amiyakitei');
const plus=SOURCES.find(b=>b.brandId==='amiyakitei-plus');
const r=reviews.find(x=>x.brandId===brand.brandId&&canonicalPressUrl(x.officialUrl)===canonicalPressUrl(url));
const headline='【あみやき亭中部地区店舗】年末年始限定の特別メニュー 松阪牛ロースが主役の豪華6種盛';
const body='松阪牛ロースが主役の豪華6種盛 販売価格：税込3,828円 内容量：3～4人前（合計24切れ） 販売期間：2026年12月28日（月）～2027年1月4日（月） 販売店舗：あみやき亭中部地区店舗 数量限定';
const html=`<main><h1>${headline}</h1><p>${body}</p></main>`;
const read=content=>extractPage(brand,content,url,headline);

test('explicit issuer review covers platter title without widening global food filters or sharing the review with Plus',()=>{
  assert.ok(r);assert.equal(FOOD_TITLE.test(headline),false);assert.ok(allowedDetail(brand,url));
  const index='https://prtimes.com/topics/keywords/あみやき亭';
  const links=`<a href="${url}">${headline}</a>`;
  assert.equal(discoverLinks(brand,links,index).length,1);
  assert.equal(discoverLinks(plus,links,index).length,0);
  assert.equal(reviews.some(x=>x.brandId===plus.brandId&&canonicalPressUrl(x.officialUrl)===canonicalPressUrl(url)),false);
  for(const title of ['年末年始の営業時間のお知らせ','フォロー＆プレゼントキャンペーン'])assert.ok(NON_FOOD.test(title));
  assert.equal(canonicalPressUrl(url),canonicalPressUrl(url.replace('.com/','.jp/')));
});

test('price, servings, dated scope and sellout evidence must remain supported',()=>{
  const p=read(html),d=datesFor(p,url);
  assert.deepEqual(d,{startDate:'2026-12-28',endDate:'2027-01-04',endDateText:null});
  assert.ok(reviewSemanticallySupported(r,p,d));
  for(const [from,to] of [['税込3,828円','税込4,828円'],['3～4人前','1人前'],['合計24切れ','合計12切れ'],['販売店舗：あみやき亭中部地区店舗','販売店舗：あみやき亭Plus'],['数量限定',''],['2027年1月4日','2027年1月5日']]){
    const altered=read(html.replace(from,to));
    assert.equal(reviewSemanticallySupported(r,altered,datesFor(altered,url)),false,from);
  }
  assert.equal(r.fields.price,3828);
  assert.match(r.fields.priceText,/1皿.*3～4人前/);
  assert.equal(r.fields.regionScope,'regional');assert.equal(r.fields.allYouCanEat,false);
  assert.match(r.fields.imageUrl,/130952\/419\/.*\.jpg$/);
});

test('platter expires at the Jan 5 JST boundary and never merges with the separate banquet',()=>{
  const c={brandId:r.brandId,officialUrl:r.officialUrl,...r.fields};
  assert.equal(campaignStatus(c,new Date('2026-12-27T14:59:59Z')).state,'upcoming');
  assert.equal(campaignStatus(c,new Date('2026-12-27T15:00:00Z')).state,'active');
  assert.equal(campaignStatus(c,new Date('2027-01-04T14:59:59Z')).state,'active');
  assert.equal(campaignStatus(c,new Date('2027-01-04T15:00:00Z')).state,'ended');
  const banquet=reviews.find(x=>x.brandId===brand.brandId&&x.officialUrl.includes('000000404'));
  assert.equal(banquet.fields.price,6000);
  assert.equal(dedupCampaigns([c,{brandId:banquet.brandId,officialUrl:banquet.officialUrl,...banquet.fields}]).length,2);
});
