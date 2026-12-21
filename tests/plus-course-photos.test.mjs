import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {plusPhotoLocalUrl,preferReviewedPlusCourses,reviewedPlusCourses} from '../scripts/amiyakitei-plus-reviewed-catalog.mjs';
import {dimensions} from '../scripts/gallery-extract.mjs';
import {catalogEntryVisible} from '../app/presentation.mjs';

test('Plus authentic course book maps four regular courses to four different dish photos',async()=>{
  const menu='https://amiyakitei.jp/menu/',now='2026-12-21T22:05:00.000Z';
  const anchor='<a href="/prd/wordpress/wp-content/uploads/2026/12/plus_course_261214.pdf#zoom=70">メニューブック</a>';
  const rows=reviewedPlusCourses(menu,anchor,now);
  assert.deepEqual(rows.map(e=>e.price.amount),[3828,4378,5038,5478]);
  assert.equal(new Set(rows.map(e=>e.imageUrl)).size,4);
  assert.equal(rows[2].photoDish,'牛上塩タン');
  for(const e of rows){
    assert.ok(catalogEntryVisible('amiyakitei-plus',e));
    assert.equal(e.campaignId,null);
    const d=dimensions(await fs.readFile(plusPhotoLocalUrl(e)));assert.ok(d.width>=320&&d.height>=100);
  }
  assert.equal(reviewedPlusCourses(menu,anchor.replace('261214','261301'),now).length,0);
  assert.equal(reviewedPlusCourses(menu,anchor.replace('/prd/','https://example.com/prd/'),now).length,0);
  const normal={kind:'course',brandId:'amiyakitei',title:'堪能コース'};
  assert.deepEqual(preferReviewedPlusCourses([...rows,normal,{kind:'course',brandId:'amiyakitei-plus',title:'堪能コース'}]),[...rows,normal]);
});
