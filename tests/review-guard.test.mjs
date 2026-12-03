import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSemanticallySupported} from '../scripts/review-guard.mjs';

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
