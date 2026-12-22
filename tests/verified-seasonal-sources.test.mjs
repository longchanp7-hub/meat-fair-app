import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dedupCampaigns} from '../scripts/site-profiles.mjs';
import {campaignStatus} from '../app/status.mjs';
const canonical={brandId:'yakiniku-king',officialUrl:'https://www.yakiniku-king.jp/menu_all/season/2611_hokkaidofair/',title:'北海道フェア',startDate:'2026-12-09',endDate:'2027-02-16',verificationState:'last_known_good'};
const announcement={...canonical,officialUrl:'https://www.yakiniku-king.jp/news/6936/',title:'2026年12月9日より期間限定「北海道フェア」を開催します！',endDate:null,verificationState:'automatic'};
test('canonical King offer persists with exact end date even when news is collected ahead of it',()=>{
 const [row,...rest]=dedupCampaigns([announcement,canonical]);
 assert.equal(rest.length,0);assert.equal(row.officialUrl,canonical.officialUrl);assert.equal(row.endDate,'2027-02-16');assert.equal(row.secondarySources[0].url,announcement.officialUrl);
 assert.deepEqual(dedupCampaigns([announcement]),[]);
});
test('precise retired Roan URLs and non-menu King lottery do not remove separate food offers',()=>{
 const archive={brandId:'roan',officialUrl:'https://ameblo.jp/0141roan/entry-12953365343.html',title:'極み大海鮮フェア 第2弾'};
 const live={...archive,officialUrl:'https://ameblo.jp/0141roan/entry-12987176180.html',title:'大海鮮フェア'};
 const lottery={...canonical,officialUrl:'https://www.yakiniku-king.jp/news/6971/',title:'アプリ会員様限定 Xmas スクラッチくじ'};
 assert.deepEqual(dedupCampaigns([archive,lottery,live]).map(r=>r.officialUrl),[live.officialUrl]);
});
test('open-ended reviewed live listing expires after lost verification, not based on a guessed end date',()=>{
 const row={staleAfterDays:7,lastVerifiedAt:'2026-12-22T01:00:00Z',startDate:null,endDate:null};
 assert.equal(campaignStatus(row,new Date('2026-12-29T01:00:00Z')).state,'active');
 assert.equal(campaignStatus(row,new Date('2026-12-29T01:00:01Z')).state,'ended');
 assert.equal(campaignStatus({...row,endDate:'2027-01-10'},new Date('2026-12-30T00:00:00Z')).state,'active');
});
test('Roan Grand course remains after the daily catalog removes campaign-hero duplicates', async()=>{
 const {extractCatalogPage}=await import('../scripts/catalog-extract.mjs');
 const url='https://ameblo.jp/0141roan/entry-12987176180.html';
 const hero='https://www.good-promise.co.jp/roan-lp/images/hero.jpg';
 const html='<main><p>グランコース 大人 平日 4,708円 土日祝 4,808円</p><p>かにコース 大人 12,078円 (税込)</p><img src="'+hero+'" alt="出汁にくぐらせる大赤海老しゃぶしゃぶ"><img src="https://www.good-promise.co.jp/roan-lp/images/ebi-shabu.jpg" alt="大赤海老しゃぶしゃぶ"></main>';
 const {items}=extractCatalogPage(html,url,{id:'roan'},{campaign:{id:'roan',contentHash:'example',imageUrl:hero}});
 const emitted=items.filter(x=>x.imageUrl!==hero);
 assert.equal(emitted.find(x=>x.title==='グランコース')?.price.amount,4708);
 assert.equal(emitted.find(x=>x.title==='かにコース')?.price.amount,12078);
});
