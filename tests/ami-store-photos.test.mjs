import test from 'node:test';
import assert from 'node:assert/strict';
import {extractCatalogPage} from '../scripts/catalog-extract.mjs';

test('store course sliders assign priced photos only to the matching chain and store',()=>{
 const plus='https://amiyakitei.jp/plus_toyohashikitayama/';
 const normal='https://amiyakitei.jp/toyokawa/';
 const row=(name,price,pic)=>`<main><article class="course-slider__item"><img src="/assets/${pic}.jpg" alt="${name}"><h3 class="course-slider__title">${name}</h3><p>お一人様 (税込 ${price}円)</p></article></main>`;
 const p=row('堪能コース','4,378','plus');const n=row('スタンダード 食べ放題コース','3,500','normal');
 assert.equal(extractCatalogPage(p,plus,{id:'amiyakitei'}).items.length,0);
 const a=extractCatalogPage(p,plus,{id:'amiyakitei-plus'}).items[0];
 assert.equal(a.title,'堪能コース');assert.equal(a.price.amount,4378);assert.match(a.imageUrl,/plus\.jpg$/);
 assert.equal(extractCatalogPage(n,normal,{id:'amiyakitei-plus'}).items.length,0);
 const b=extractCatalogPage(n,normal,{id:'amiyakitei'}).items[0];
 assert.equal(b.price.amount,3500);assert.match(b.imageUrl,/normal\.jpg$/);
});
