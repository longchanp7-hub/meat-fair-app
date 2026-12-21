import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseHtml,one,text} from '../scripts/html-document.mjs';
import {extractPage,datesFor,parsePeriod,validDate,dedupCampaigns,allowedDetail,discoverLinks,FOOD_TITLE} from '../scripts/site-profiles.mjs';
import {campaignStatus} from '../app/status.mjs';
import {validateDataset} from '../scripts/quality-gate.mjs';
import {SOURCES} from '../scripts/source-registry.mjs';
const brand=id=>SOURCES.find(b=>b.brandId===id);
test('JST transition at midnight regardless of host timezone',()=>{
 const c={startDate:'2026-09-16',endDate:'2026-12-08',lifecycleStatus:'current'};
 assert.equal(campaignStatus(c,new Date('2026-09-15T14:59:59Z')).state,'upcoming');
 assert.equal(campaignStatus(c,new Date('2026-09-15T15:00:00Z')).state,'active');
 assert.equal(campaignStatus({...c,endDate:'2026-09-16'},new Date('2026-09-16T15:00:00Z')).state,'ended');
});
test('known ended campaigns and future firstSeen never become new active',()=>{
 for(const lifecycleStatus of ['ended_official','ended_by_date','stale_unverified'])assert.equal(campaignStatus({lifecycleStatus}).state,'ended');
 assert.equal(campaignStatus({firstSeenAt:'2099-01-01T00:00:00Z'}).isNew,false);
});
test('real calendar validation',()=>{
 assert.equal(validDate('2026-02-31'),false);assert.equal(validDate('2026-13-02'),false);assert.equal(validDate('2028-02-29'),true);
 assert.ok(validateDataset({campaigns:[{id:'x',brandId:'gyukaku',title:'牛タンフェア',officialUrl:'https://www.gyukaku.ne.jp/',startDate:'2026-02-31'}]}).includes('0:start_date_invalid'));
});
test('Japanese range, slash range, same-month end, no invented year',()=>{
 assert.deepEqual(parsePeriod('2026年9月7日(月)〜9月18日(金)',null),{startDate:'2026-09-07',endDate:'2026-09-18',endDateText:null});
 assert.equal(parsePeriod('9月11日(金)〜20日(日)',2026).endDate,'2026-09-20');
 assert.equal(parsePeriod('2026/7/14〜',null).startDate,'2026-07-14');
 assert.equal(parsePeriod('9月9日〜11月1日',null),null);
 assert.equal(parsePeriod('12月25日〜1月10日',2026).endDate,'2027-01-10');
});
test('Sato extracts old and current news details instead of index/sidebar dates',()=>{
 const b=brand('washoku-sato');
 const oldUrl='https://sato-res.com/news/2026/09/37321.html';
 const oldPage=extractPage(b,'<article>ロゴ 2025年1月1日</article><article class="news"><h3>和食さと 松茸フェア 9月3日〜</h3><p>2026年9月3日</p><img src="food.jpg"></article><aside>2024年1月1日</aside>',oldUrl);
 assert.match(oldPage.bodyText,/松茸/);assert.doesNotMatch(oldPage.bodyText,/2025|2024/);assert.equal(datesFor(oldPage,oldUrl).startDate,'2026-09-03');
 const newUrl='https://www.sato-res.com/blogs/news/sato-matsutake-salmon-20260903';
 assert.equal(allowedDetail(b,newUrl),true);
 const current=extractPage(b,'<main><article><h1>和食さと「9月3日（木）～10月14日（水）松茸料理＆国産サーモン料理食べ放題コース登場！」</h1><p>販売期間：2026年9月3日(木)～10月14日(水)</p><img src="/cdn/shop/files/matsutake.jpg"></article></main>',newUrl);
 assert.match(current.title,/松茸/);assert.equal(datesFor(current,newUrl).startDate,'2026-09-03');assert.equal(datesFor(current,newUrl).endDate,'2026-10-14');
});
test('Sakai ignores neighboring expired campaigns',()=>{
 const p=extractPage(brand('nikusho-sakai'),'<article class="p-entry"><h1 class="p-entry__title">台湾グルメフェア</h1><div class="p-entry__body">販売期間 9月9日〜11月1日 台湾料理食べ放題</div><time datetime="2026-09-02"></time></article><aside>終了しました 2026年7月21日〜7月24日</aside>','https://www.yakiniku.jp/nikushou_sakai/news/taiwan_gourmet/');
 assert.doesNotMatch(p.bodyText,/終了しました/);assert.equal(datesFor(p,'https://www.yakiniku.jp/nikushou_sakai/news/taiwan_gourmet/').endDate,'2026-11-01');
});
test('fair page does not absorb adjacent student offer; ignores commented dates',()=>{
 const p=extractPage(brand('jukusei-ichiban'),'<div class="menuFair_wrap"><dl><h3>秋の焼肉フェア開催中</h3><!--2025年9月1日--><img src="autumn.jpg"></dl><dl><h3>学生専用食べ放題</h3></dl></div>','https://www.jukusei-ichiban.jp/jp/menu/cat5.html');
 assert.doesNotMatch(p.bodyText,/学生|2025/);
});
test('dedup preserves two distinct offers with same start and ingredient',()=>{
 const c={brandId:'washoku-sato',startDate:'2026-09-03',endDate:null,limitedIngredients:['サーモン']};
 const a={...c,title:'松茸料理食べ放題',officialUrl:'https://sato-res.com/a'};
 const b={...c,title:'なごやめしフェア',officialUrl:'https://sato-res.com/b'};
 assert.equal(dedupCampaigns([a,b]).length,2);assert.equal(dedupCampaigns([a,{...a}]).length,1);
});
test('restrict sources to official detail hosts, not feeds/archive/assets',()=>{
 assert.equal(allowedDetail(brand('nikusho-sakai'),'https://www.yakiniku.jp/nikushou_sakai/news/feed/'),false);
 assert.equal(allowedDetail(brand('amiyakitei'),'https://amiyakitei.jp/topics/category/news/'),false);
 assert.equal(allowedDetail(brand('gyukaku'),'https://evil.example/lp/test/'),false);
});
test('Amiyakitei company press monitoring separates regular and Plus releases',()=>{
 const regular=brand('amiyakitei'),plus=brand('amiyakitei-plus');
 const regularUrl='https://prtimes.jp/main/html/rd/p/000000389.000130952.html';
 const plusUrl='https://prtimes.jp/main/html/rd/p/000000386.000130952.html';
 const other='https://prtimes.jp/main/html/rd/p/000000389.000999999.html';
 assert.equal(allowedDetail(regular,regularUrl),true);assert.equal(allowedDetail(plus,plusUrl),true);assert.equal(allowedDetail(regular,other),false);
 const html='<a href="'+regularUrl+'">あみやき亭 飛騨牛＆肉ガチャWフェア</a><a href="'+plusUrl+'">あみやき亭Plus 韓国フェア</a><a href="https://prtimes.jp/main/html/rd/p/000000388.000130952.html">感動の肉と米 新商品</a>';
 const index='https://prtimes.jp/topics/keywords/%E3%81%82%E3%81%BF%E3%82%84%E3%81%8D%E4%BA%AD';
 assert.deepEqual(discoverLinks(regular,html,index).map(x=>x.url),[regularUrl]);
 assert.deepEqual(discoverLinks(plus,html,index).map(x=>x.url),[plusUrl]);
});
test('Shabuyo current winter fair source and food title are discoverable',()=>{
 const b=brand('syabuyo'),fair='https://www.skylark.co.jp/syabuyo/menu/fair_nov/';
 assert.ok(b.sources.some(s=>s.type==='campaign_detail'&&s.url===fair));
 assert.equal(allowedDetail(b,fair),true);
 assert.equal(allowedDetail(b,'https://www.skylark.co.jp/syabuyo/campaign/silverweek/'),true);
 assert.equal(allowedDetail(b,'https://www.skylark.co.jp/syabuyo/other/'),false);
 assert.equal(FOOD_TITLE.test('ラムしゃぶ麻辣湯フェア'),true);
 const found=discoverLinks(b,'<a href="/syabuyo/menu/fair_nov/">ラムしゃぶ麻辣湯フェア</a>','https://www.skylark.co.jp/syabuyo/');
 assert.equal(found.length,1);assert.equal(found[0].url,fair);
});
test('Roan Silver Week uses the exact official blog article as a campaign detail',()=>{
 const b=brand('roan'),url='https://ameblo.jp/0141roan/entry-12975623389.html';
 assert.ok(b.sources.some(s=>s.type==='campaign_detail'&&s.url===url));
 assert.equal(allowedDetail(b,url),true);
});
test('current rollout has 15 distinct source definitions and audited imagery',()=>{
 assert.equal(SOURCES.length,15);assert.equal(new Set(SOURCES.map(b=>b.brandId)).size,15);
 const r=JSON.parse(fs.readFileSync(new URL('../scripts/reviewed-campaigns.json',import.meta.url))).reviews;
 assert.equal(new Set(r.map(x=>x.officialUrl)).size,r.length);
 const find=x=>r.find(c=>c.officialUrl.includes(x));
 assert.match(find('tanfair').fields.imageUrl,/ogp\.png$/);
 assert.match(find('2606_hawaii').fields.imageUrl,/king2101_Hawaii/);
 assert.match(find('fair_sep').fields.imageUrl,/pc_01/);
 assert.match(find('7327').fields.imageUrl,/web_sushi/);
 assert.match(find('taiwan_gourmet').fields.imageUrl,/台湾グルメフェア2026.jpg$/);
 assert.match(find('cat5').fields.imageUrl,/autumn/);
});

test('verified news announcement and landing page are one fair in either input order',()=>{
 const landing={brandId:'yakiniku-king',title:'期間限定 韓国市場（カンコクシジャン）',officialUrl:'https://www.yakiniku-king.jp/menu_all/season/2609_koreanfair/',startDate:'2026-09-16',endDate:'2026-12-08',verificationState:'reviewed',imageUrl:'https://example.com/overview.jpg'};
 const news={...landing,title:'2026年9月16日(水)より期間限定フェア「韓国市場(カンコクシジャン)」を開催します。',officialUrl:'https://www.yakiniku-king.jp/news/6811/',endDate:null,verificationState:'automatic',imageUrl:'https://example.com/announcement.jpg'};
 for(const rows of [[landing,news],[news,landing]]){
  const merged=dedupCampaigns(rows);assert.equal(merged.length,1);
  assert.equal(merged[0].officialUrl,landing.officialUrl);
  assert.equal(merged[0].endDate,'2026-12-08');
  assert.equal(merged[0].imageUrl,landing.imageUrl);
  assert.ok(merged[0].secondarySources.some(x=>x.url===news.officialUrl));
 }
 assert.equal(dedupCampaigns([news]).length,0,'missing checked landing page cannot be bypassed');
 assert.equal(dedupCampaigns([{...landing,verificationState:'automatic'},news]).length,1,'changed review cannot be bypassed');
});

test('same seasonal theme in different years is not merged',()=>{
 const a={brandId:'yakiniku-king',title:'韓国フェア',officialUrl:'https://www.yakiniku-king.jp/menu_all/season/2509_koreanfair/',startDate:'2025-09-17',endDate:'2025-12-09'};
 const b={...a,officialUrl:'https://www.yakiniku-king.jp/menu_all/season/2609_koreanfair/',startDate:'2026-09-16',endDate:'2026-12-08'};
 assert.equal(dedupCampaigns([a,b]).length,2);
});

test('regular and Plus event feeds stay separate; corporate press redirects keep the same issuer restrictions',async()=>{
 const {allowedSourceHost,canonicalPressUrl}=await import('../scripts/site-profiles.mjs');
 const ch=id=>SOURCES.find(x=>x.brandId===id);
 const sato=ch('washoku-sato'),release='https://prtimes.com/main/html/rd/p/000001102.000122416.html';
 assert.ok(allowedSourceHost(sato,release));assert.ok(allowedDetail(sato,release));
 assert.equal(allowedDetail(ch('amiyakitei'),release),false);
 assert.equal(allowedDetail(sato,'https://prtimes.com.evil.test/main/html/rd/p/000001102.000122416.html'),false);
 assert.equal(canonicalPressUrl(release),'https://prtimes.jp/main/html/rd/p/000001102.000122416.html');
 assert.equal(allowedSourceHost(ch('amiyakitei-plus'),'https://6w2js.hp.peraichi.com/'),false);
 assert.equal(allowedSourceHost(ch('amiyakitei'),'https://6l4gz.hp.peraichi.com/'),false);
 const menu='https://www.sato-res.com/pages/sato-menu';assert.ok(sato.sources.some(x=>x.url===menu));
 assert.ok(discoverLinks(sato,'<a href="/blogs/news/20261204-sato-kanitabehodai">期間限定 かに食べ放題</a>',menu).some(x=>x.url.endsWith('sato-kanitabehodai')));
});

test('the labelled target period wins over historical statistics in a press release',()=>{
 const c={title:'生本ずわい蟹＆黒毛和牛がディナー限定',publishedDate:'2026-11-26',bodyText:'注文本数 2024年12月9日～25日・2025年12月1日～23日。 ■対象期間 2026年12月3日（木）～24日（木） 数量限定'};
 const b=SOURCES.find(x=>x.brandId==='syabuyo');
 const u='https://prtimes.com/main/html/rd/p/000000761.000017486.html';
 assert.ok(allowedDetail(b,u));
 assert.ok(allowedDetail(b,'https://www.skylark.co.jp/syabuyo/menu/fair_dec1/index.html'));
 assert.equal(allowedDetail(b,'https://prtimes.com/main/html/rd/p/000000761.000122416.html'),false);
 assert.deepEqual(datesFor(c,u),{startDate:'2026-12-03',endDate:'2026-12-24',endDateText:null});
});
