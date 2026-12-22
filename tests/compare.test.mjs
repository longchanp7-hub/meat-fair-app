import test from 'node:test';
import assert from 'node:assert/strict';
import {compareCardData,renderCompareCard} from '../app/compare.mjs';
const now=new Date('2026-12-22T04:00:00Z'), checkedAt=now.toISOString();
const fair={id:'f1',brandId:'gyukaku',title:'冬のフェア',campaignType:'fair',contentHash:'hash',startDate:'2026-12-18',endDate:'2026-12-23',firstSeenAt:checkedAt,officialUrl:'https://www.gyukaku.ne.jp/fair',imageUrl:'https://www.gyukaku.ne.jp/banner.png',limitedIngredients:['かに']};
const dish={brandId:'gyukaku',kind:'detail',campaignId:'f1',parentHash:'hash',checkedAt,title:'厚切り牛タン',officialUrl:fair.officialUrl,imageUrl:'https://www.gyukaku.ne.jp/tongue.jpg'};
const standard={id:'standard',brandId:'gyukaku',kind:'course',title:'牛タン食べ放題コース',verificationState:'confirmed',planExistence:'confirmed',checkedAt,sourceUrl:fair.officialUrl,officialUrl:fair.officialUrl,imageUrl:'https://www.gyukaku.ne.jp/regular.webp',price:{taxIncluded:true,amount:3000,text:'税込3,000円'}};
const args={fairs:{updatedAt:checkedAt,campaigns:[fair]},catalog:{schemaVersion:1,fairsUpdatedAt:checkedAt,entries:[standard]},media:{assets:[dish]},health:{status:'ok',sourceOk:true},tab:'active',now};
test('comparison uses a matching fair pickup and photo and never invents a price',()=>{
 const card=compareCardData('gyukaku',[fair],args);
 assert.equal(card.pickup,dish.title);assert.equal(card.image,dish.imageUrl);
 assert.equal(card.status,'終了間近');assert.equal(card.price,'');
 const mismatch=compareCardData('gyukaku',[fair],{...args,media:{assets:[{...dish,parentHash:'old'}]}});
 assert.equal(mismatch.image,fair.imageUrl);assert.equal(mismatch.pickup,'かに');
});
test('no upcoming/new/ending fair never substitutes a regular course',()=>{
 for(const tab of ['new','upcoming','ending'])assert.equal(compareCardData('gyukaku',[],{...args,tab}).kind,'empty');
 const course=compareCardData('gyukaku',[],args);
 assert.equal(course.status,'通常コース');assert.equal(course.price,'税込3,000円');
});
test('unavailable and no matching fair are different, and rendering is escaped',()=>{
 const empty=compareCardData('gyukaku',[],{...args,tab:'ending',health:{status:'unavailable',sourceOk:false}});
 assert.equal(empty.title,'公式情報を取得できず');assert.equal(empty.image,'');
 const rendered=renderCompareCard({id:'gyukaku',name:'<牛角>'},empty,{selected:true});
 assert.match(rendered,/&lt;牛角&gt;/);assert.match(rendered,/aria-pressed="true"/);assert.doesNotMatch(rendered,/<img/);
});
test('comparison image placeholder starts hidden only when an image is available',()=>{
 const brand={id:'test',name:'テスト'};
 assert.match(renderCompareCard(brand,{kind:'fair',image:'https://example.com/meal.jpg'}),/class="compare-photo-empty" hidden>画像なし/);
 assert.match(renderCompareCard(brand,{kind:'empty',image:''}),/class="compare-photo-empty">写真なし/);
});
