import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SOURCES} from '../scripts/source-registry.mjs';
import {extractPage,datesFor,discoverLinks} from '../scripts/site-profiles.mjs';
import {reviewSemanticallySupported,fallbackEligible} from '../scripts/review-guard.mjs';

const {reviews}=JSON.parse(await readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url)));
const brand=SOURCES.find(b=>b.brandId==='syabuyo');
const menu='https://www.skylark.co.jp/syabuyo/menu/';

for(const [slug,launch,heading,description,marker] of [
  ['fair_dec2','2026-12-25','数量限定 いわて牛肩ロース',
   'なくなり次第終了。いわて牛肩ロース食べ放題コース 4,399円 5,059円。いわて牛肩ロース＆ラムしゃぶ食べ放題コース 4,619円 5,279円。土日祝は220円または330円追加。','5,279'],
  ['fair_nov','2026-11-19','ラムしゃぶ麻辣湯フェア',
   '麻辣湯だし。ラム肉のラムしゃぶ食べ放題コース ランチ2,969円 ディナー3,629円。','3,629']
]){
  test('Shabuyo '+slug+' needs the linked menu image, courses and prices even when holiday notes change',()=>{
    const url=menu+slug+'/',r=reviews.find(x=>x.officialUrl===url);
    assert.ok(brand.sources.some(s=>s.url===url&&s.type==='campaign_detail'));
    assert.ok(r.requiresListing);
    assert.equal(r.fields.startDate,launch);
    assert.equal(r.fields.endDate,null);
    assert.equal(r.fields.staleAfterDays,7);
    const links=discoverLinks(brand,'<a href="'+url+'index.html">'+heading+'</a>',menu);
    assert.equal(links[0].url,url);
    const html='<main><h1>'+heading+'</h1><p>12月29日(火)～2027年1月3日(日)は祝日料金です。</p><img alt="'+description+'" src="'+r.fields.imageUrl+'"></main>';
    const check=(doc,review=r,dates)=>{
      const p=extractPage(brand,doc,url,heading);
      return reviewSemanticallySupported(review,p,dates||datesFor(p,url));
    };
    assert.ok(check(html));
    assert.ok(check(html.replace(/<p>.*?<\/p>/,'')));
    assert.equal(check(html.replace(marker,'9,999')),false);
    assert.equal(check(html.replace(r.fields.imageUrl,'other.jpg')),false);
    assert.equal(check(html.replace('食べ放題コース','通常セット')),false);
    assert.equal(check(html.replace('</main>','完売しました</main>')),false);
    assert.equal(check(html,{...r,requiresListing:false}),false);
    assert.equal(check(html,{...r,launchEvidence:null}),false);
    assert.equal(check(html,{...r,brandId:'gyukaku'}),false);
    assert.equal(check(html,r,{startDate:'2027-01-04'}),false);
    assert.equal(check(html,r,{endDate:'2026-12-24'}),false);
  });
}

test('Yuzuan winter issuer evidence cannot outlast the seven-day check of the corresponding menu',()=>{
  const alternates=reviews.filter(r=>r.brandId==='yuzuan'&&/\/(?:000001549|000001562|000001621)\.000044964\.html$/.test(r.officialUrl));
  assert.equal(alternates.length,3);
  for(const r of alternates){
    const primary=reviews.find(p=>p.officialUrl===r.fallbackFor);
    assert.ok(primary);
    assert.equal(r.maxFallbackAgeDays,7);
    assert.equal(primary.reviewedAt,r.reviewedAt);
    assert.ok(r.reviewedMenuUrl.startsWith('https://www.shabu-yuzuan.jp/'));
    assert.equal(r.reviewedMenuUrl,primary.reviewedMenuUrl);
    const checked=Date.parse(r.reviewedAt),failed=new Set([primary.officialUrl]);
    assert.equal(fallbackEligible(r,new Set(),checked),false);
    assert.equal(fallbackEligible(r,failed,checked+7*86400000),true);
    assert.equal(fallbackEligible(r,failed,checked+7*86400000+1),false);
  }
});
