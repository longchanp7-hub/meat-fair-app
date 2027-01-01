import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {jstDate,serviceNoticesFor,serviceInfo,campaignStatus} from '../app/status.mjs';
import {renderCompareCard} from '../app/compare.mjs';

const source=JSON.parse(await readFile(new URL('../scripts/reviewed-campaigns-live.json',import.meta.url)));
const brand={id:'roan',name:'露菴'};
const seafood=source.reviews.find(r=>r.brandId===brand.id&&r.fields.title==='大海鮮フェア');
const jan1=new Date('2026-12-31T15:00:00Z');
const cached={serviceNotices:serviceNoticesFor(source.serviceNotices,jstDate(jan1))};
const on=iso=>serviceInfo(cached,brand.id,new Date(iso));

test('Roan special hours use JST, expire in cached data and remain separate from fair dates',()=>{
  assert.equal(cached.serviceNotices.length,3);
  assert.equal(on('2026-12-31T14:59:59Z').today,undefined);
  const first=on('2026-12-31T15:00:00Z').today;
  assert.match(first.summary,/豊川・浜松は休業/);
  assert.match(first.details,/長崎店のみ予約制でランチ/);
  assert.equal(first.officialUrl,'https://ameblo.jp/0141roan/entry-12988386649.html');
  assert.match(on('2027-01-01T15:00:00Z').today.details,/4日の豊川は21:00/);
  assert.match(on('2027-01-04T14:59:59Z').today.details,/終日ディナー料金/);
  for(const day of ['2027-01-04T15:00:00Z','2027-01-06T14:59:59Z']){
    assert.equal(on(day).today,undefined);
    assert.equal(on(day).notices.length,1);
  }
  const seventh=on('2027-01-06T15:00:00Z').today;
  assert.equal(seventh.officialUrl,'https://ameblo.jp/0141roan/entry-12988857098.html');
  assert.match(seventh.details,/豊川・福山松永・東広島・宗像は休業/);
  assert.match(seventh.details,/浜松・知立・桑名・京都八幡はランチのみ.*11:00〜15:30.*ディナーはお休み/);
  assert.match(seventh.details,/長崎は通常営業/);
  assert.equal(on('2027-01-07T14:59:59Z').today,seventh);
  assert.equal(on('2027-01-07T15:00:00Z').notices.length,0);
  assert.deepEqual(serviceNoticesFor(source.serviceNotices,'2027-01-08','roan'),[]);
  assert.deepEqual(serviceInfo(cached,'yakiniku-king',jan1).notices,[]);
  assert.deepEqual(serviceInfo({},'roan',jan1).notices,[]);
  assert.equal(campaignStatus({...seafood.fields,brandId:brand.id,lastVerifiedAt:jan1.toISOString()},jan1).state,'active');
  assert.doesNotMatch(seafood.fields.conditions.join(' '),/全9店舗で開催中/);
});

test('Roan comparison prioritizes today’s hours and restores the unmodified fair on normal days',()=>{
  const card={kind:'fair',id:'winter',title:'大海鮮フェア',status:'開催中',price:'通常料金'};
  const hours=on('2027-01-06T15:00:00Z').today;
  const html=renderCompareCard(brand,card,{service:hours.summary,period:'開催中の掲載を確認'});
  assert.match(html,/豊川は休業・浜松はランチのみ/);
  assert.match(html,/大海鮮フェア/);
  assert.doesNotMatch(html,/開催中|通常料金/);
  assert.match(renderCompareCard(brand,card),/開催中/);
  assert.match(renderCompareCard(brand,card),/通常料金/);
  assert.doesNotMatch(renderCompareCard(brand,card),/営業変更/);
});
