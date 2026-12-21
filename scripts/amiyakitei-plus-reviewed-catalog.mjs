import {contentHash} from './catalog-extract.mjs';
import {all, parseHtml} from './html-document.mjs';

const menu='https://amiyakitei.jp/menu/';
const pdf='https://amiyakitei.jp/prd/wordpress/wp-content/uploads/2026/12/plus_course_261214.pdf';
const assetBase='https://longchanp7-hub.github.io/meat-fair-app/images/amiyakitei-plus/';
const method='reviewed-official-plus-course-book';
const courses=[
  ['お手軽コース',3828,'幻カルビステーキ','otegaru',3],
  ['堪能コース',4378,'国産黒毛牛厚切カルビ','tanno',2],
  ['牛上塩タン付 堪能コース',5038,'牛上塩タン','gyutan',1],
  ['贅沢コース',5478,'黒毛和牛サーロインステーキ','zeitaku',1]
];
function isCurrentBook(html){
  return all(parseHtml(html),'a[href]').some(a=>{
    try {const u=new URL(a.attrs.href,menu);return u.origin+u.pathname===pdf;}
    catch{return false;}
  });
}
// Each photo is cropped from the named dish in the official edition below.
// Don't pair the photos with later editions or mark a regular course as a fair.
export function reviewedPlusCourses(url,html,checkedAt){
  if(url!==menu||!isCurrentBook(html))return [];
  return courses.map(([title,amount,photoDish,asset,page],rank)=>{
    const priceText='税込'+amount.toLocaleString('ja-JP')+'円';
    const evidenceText=`公式メニューブック1ページ：${title} ${priceText} 100分。料理写真（${photoDish}）：同${page}ページ。`;
    return {
      id:contentHash('amiyakitei-plus|'+title).slice(0,20),
      brandId:'amiyakitei-plus',kind:'course',title,officialUrl:pdf+'#page='+page,sourceUrl:menu,
      sourceHash:contentHash(pdf),checkedAt,evidenceText,evidenceHash:contentHash(evidenceText),
      price:{amount,text:priceText,taxIncluded:true,from:false},
      context:{service:'公式掲載枠',days:'公式掲載条件',audience:'公式の基本料金',channel:'通常掲載',charge:'コース料金',subBrand:'あみやき亭Plus',scope:'あみやき亭Plus|course'},
      comparisonKey:'amiyakitei-plus|official-course-book',comparisonEvidence:'same-official-course-table',
      conditions:['100分'],targetCourses:[],exclusive:false,scopeLabel:null,
      imageUrl:assetBase+asset+'-261214.webp',photoDish,rank,campaignId:null,parentHash:null,
      verificationState:'confirmed',planExistence:'confirmed',sourceMethod:method,
    };
  });
}
export function preferReviewedPlusCourses(entries){
  const reviewed=entries.filter(e=>e.sourceMethod===method);
  if(reviewed.length!==courses.length)return entries;
  return entries.filter(e=>e.sourceMethod===method||e.brandId!=='amiyakitei-plus'||e.kind!=='course'||e.campaignId||!reviewed.some(r=>r.title===e.title));
}
export function plusPhotoLocalUrl(entry){
  const name=entry.imageUrl?.slice(assetBase.length);
  if(entry.sourceMethod!==method||!entry.imageUrl?.startsWith(assetBase)||!courses.some(c=>name===c[3]+'-261214.webp'))return null;
  return new URL('../app/images/amiyakitei-plus/'+name,import.meta.url);
}
