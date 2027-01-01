import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSemanticallySupported,fallbackEligible} from '../scripts/review-guard.mjs';

const review={semanticGuard:true,fields:{
  title:'期間限定 韓国市場（カンコクシジャン）',startDate:'2026-09-16',endDate:'2026-12-08',
  targetCourses:['きんぐコース','プレミアムコース'],limitedIngredients:['韓国'],allYouCanEat:true
}};

test('semantic review guard tolerates harmless markup/body drift while preserving facts',()=>{
  const page={title:'期間限定 韓国市場（カンコクシジャン）',bodyText:'2026年9月16日〜2026年12月8日 韓国市場。きんぐコース・プレミアムコースで期間限定商品が食べ放題。新しい説明文。'};
  assert.equal(reviewSemanticallySupported(review,page,{startDate:'2026-09-16',endDate:'2026-12-08'}),true);
});

test('semantic review guard fails closed on changed dates or missing reviewed course facts',()=>{
  const page={title:'期間限定 韓国市場（カンコクシジャン）',bodyText:'2026年9月16日〜2026年11月30日 韓国市場。きんぐコースのみで食べ放題。'};
  assert.equal(reviewSemanticallySupported(review,page,{startDate:'2026-09-16',endDate:'2026-11-30'}),false);
  assert.equal(reviewSemanticallySupported({...review,semanticGuard:false},page,{startDate:'2026-09-16',endDate:'2026-12-08'}),false);
});

test('Ichiban launch-to-live keeps reviewed launch date only with matching live listing evidence',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {SOURCES}=await import('../scripts/source-registry.mjs');
  const {extractPage,datesFor}=await import('../scripts/site-profiles.mjs');
  const {reviews}=JSON.parse(await readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url),'utf8'));
  const b=SOURCES.find(x=>x.brandId==='jukusei-ichiban');
  const r=reviews.find(x=>x.brandId===b.brandId);
  const title=r.semanticTerms[0];
  const active='\u958b\u50ac\u4e2d';
  const ended='\u7d42\u4e86';
  const make=(label,img,after='')=>extractPage(b,'<div class="menuFair_wrap"><dl><h3>'+label+'</h3><dd>Participating stores may have a different menu.<img src="'+img+'"></dd></dl>'+after+'</div>',r.officialUrl);
  const current=make(title+active,r.liveListingImageUrl);
  assert.equal(datesFor(current,r.officialUrl).startDate,null);
  assert.equal(reviewSemanticallySupported(r,current,datesFor(current,r.officialUrl)),true);
  assert.equal(reviewSemanticallySupported({...r,requiresListing:false},current,{}),false);
  assert.equal(reviewSemanticallySupported(r,current,{startDate:'2026-12-02'}),false);
  assert.equal(reviewSemanticallySupported(r,make(title+ended,r.liveListingImageUrl),{}),false);
  assert.equal(reviewSemanticallySupported(r,make('Other fair '+active,r.liveListingImageUrl),{}),false);
  assert.equal(reviewSemanticallySupported(r,make(title+active,'/other.jpg','<dl><img src="'+r.liveListingImageUrl+'"></dl>'),{}),false);
});


test('operator press release is permitted only for the explicitly registered brand and campaign',async()=>{
  const {SOURCES}=await import('../scripts/source-registry.mjs');
  const {allowedDetail}=await import('../scripts/site-profiles.mjs');
  const king=SOURCES.find(b=>b.brandId==='yakiniku-king'),yuzu=SOURCES.find(b=>b.brandId==='yuzuan');
  const kingPress='https://prtimes.jp/main/html/rd/p/000001566.000044964.html';
  const spotPress='https://prtimes.com/main/html/rd/p/000001621.000044964.html';
  assert.equal(allowedDetail(king,kingPress),true);
  assert.equal(allowedDetail(yuzu,kingPress),false);
  assert.equal(allowedDetail(yuzu,spotPress),true);
  assert.equal(allowedDetail(king,spotPress),false);
  assert.equal(allowedDetail(yuzu,'https://prtimes.jp/main/html/rd/p/000001595.000044964.html'),false);
  assert.equal(allowedDetail(yuzu,'https://www.shabu-yuzuan.jp/campaign/sushispot/'),true);
  assert.equal(allowedDetail(yuzu,'https://www.shabu-yuzuan.jp/campaign/unreviewed/'),false);
});

test('alternate issuer evidence needs a primary fetch failure and a bounded unknown-end verification age',()=>{
  const now=Date.parse('2026-12-25T01:39:00Z'),primary='https://www.shabu-yuzuan.jp/campaign/sushispot/';
  const review={fallbackFor:primary,reviewedAt:new Date(now).toISOString(),maxFallbackAgeDays:7};
  assert.equal(fallbackEligible(review,new Set(),now),false);
  assert.equal(fallbackEligible(review,new Set([primary]),now),true);
  assert.equal(fallbackEligible(review,new Set([primary]),now+7*86400000),true);
  assert.equal(fallbackEligible(review,new Set([primary]),now+7*86400000+1),false);
  assert.equal(fallbackEligible(review,new Set([primary]),now-1),false);
});

test('the King issuer release only uses the primary-verified exact end with corroborating approximate evidence',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {reviews}=JSON.parse(await readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url),'utf8'));
  const r=reviews.find(x=>x.officialUrl.includes('000001566.000044964'));
  const page={title:'北海道フェア',bodyText:'販売期間：2026年12月9日〜2027年2月中旬まで。ラム・かにの食べ放題。きんぐコース・プレミアムコース・単品で注文可能。'};
  assert.equal(reviewSemanticallySupported(r,{...page,bodyText:page.bodyText.replace('プレミアムコース','')},{startDate:'2026-12-09'}),false);
  assert.equal(reviewSemanticallySupported(r,page,{startDate:'2026-12-09',endDate:null}),true);
  assert.equal(reviewSemanticallySupported(r,page,{startDate:'2026-12-09',endDate:'2027-02-15'}),false);
  assert.equal(reviewSemanticallySupported(r,{...page,bodyText:page.bodyText.replace('2月中旬','1月下旬')},{startDate:'2026-12-09'}),false);
  assert.equal(reviewSemanticallySupported({...r,canonicalEndEvidence:null},page,{startDate:'2026-12-09'}),false);
});

test('Ichiban current fair survives an unrelated future notice before its listing without borrowing the latter image',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {SOURCES}=await import('../scripts/source-registry.mjs');
  const {extractPage,datesFor}=await import('../scripts/site-profiles.mjs');
  const {reviews}=JSON.parse(await readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url),'utf8'));
  const b=SOURCES.find(x=>x.brandId==='jukusei-ichiban'),r=reviews.find(x=>x.brandId===b.brandId);
  const html='<div class="menuFair_wrap"><dl><h3>12/29スタート 年末年始数量限定 焼きガニ盛合せ</h3><dd>無くなり次第終了<img src="/upcoming.jpg"></dd></dl><dl><h3>日本全国うまいものフェア開催中！</h3><dd>店舗によりメニューが異なります。<img src="'+r.liveListingImageUrl+'"></dd></dl></div>';
  const page=extractPage(b,html,r.officialUrl);
  assert.equal(page.title,'日本全国うまいものフェア開催中！');
  assert.equal(page.scopedImages.includes(r.liveListingImageUrl),true);
  assert.equal(page.scopedImages.some(u=>u.includes('upcoming.jpg')),false);
  assert.equal(reviewSemanticallySupported(r,page,datesFor(page,r.officialUrl)),true);
});
