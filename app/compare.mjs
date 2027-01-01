import {selectCatalog} from './catalog.mjs?v=20261226-syabuyo-holiday1';
import {selectFairRows,selectHighlights} from './brand-details.mjs?v=20260915-sakai1';
import {isSupplementaryPhoto,mediaCaption,selectMedia} from './gallery.mjs?v=20260915-sakai1';
import {campaignStatus} from './status.mjs';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photo=v=>{
 try{const u=new URL(v);return u.protocol==='https:'&&isSupplementaryPhoto(u.href)&&!/(?:^|[\/_.-])(?:logos?|icon|text|title)(?:[\/_.-]|$)/i.test(decodeURIComponent(u.pathname))?u.href:'';}
 catch{return '';}
};
const courseRank=e=>(photo(e.imageUrl)?8:0)+(/和牛|牛タン|厚切り|蟹|国産牛|贅沢|特選/.test(e.title)?4:0)+(e.price?.text?2:0);
const noteFor=h=>h.status==='unavailable'||h.sourceOk===false?'公式情報を取得できず':['partial','needs_review'].includes(h.status)?'公式情報を確認中':'この条件のフェアは未確認';

export function compareCardData(brandId,rows,{fairs,media,catalog,health,tab,now=new Date()}){
 const [lead,...others]=selectFairRows(rows);
 const note=noteFor(health);
 if(lead){
  const assets=selectMedia([lead],brandId,media,tab,now).filter(a=>photo(a.imageUrl));
  const ingredientNames=(lead.limitedIngredients||[]).filter(Boolean);
  const ingredientPhoto=(media?.assets||[]).find(a=>{
   const age=+now-Date.parse(a.checkedAt||'');
   return a.brandId===brandId&&a.kind==='detail'&&a.campaignId===lead.id&&a.parentHash===lead.contentHash&&age>=0&&age<=172800000&&photo(a.imageUrl)&&
    a.title?.length<=75&&ingredientNames.some(i=>i.length>=1&&a.title.includes(i.replace(/肉$/,'')))&&(!a.width||!a.height||a.height/a.width>=.5);
  });
  const highlight=ingredientPhoto||selectHighlights(media,brandId,[lead],now,3).find(a=>photo(a.imageUrl)&&(!a.width||!a.height||a.height/a.width>=.5));
  const caption=highlight?mediaCaption(highlight.title):{};
  const ingredients=ingredientNames.slice(0,3).join('・');
  const dishPhoto=highlight&&photo(highlight.imageUrl);
  const image=dishPhoto||assets.find(a=>a.kind==='detail')?.imageUrl||assets.find(a=>a.kind==='campaign')?.imageUrl||'';
  const state=campaignStatus(lead,now,fairs.statusRules?.newDays||7,fairs.statusRules?.endingSoonDays||7);
  return {kind:'fair',id:lead.id,title:lead.title,pickup:ingredientPhoto&&!caption.price?ingredients:caption.title||ingredients||'',price:caption.price||lead.priceText||'',image,
   status:state.state==='upcoming'?'近日開始':state.endingSoon?'終了間近':'開催中',ending:state.endingSoon,new:tab==='new'&&state.isNew,
   review:lead.verificationState==='last_known_good'||health.status!=='ok'&&health.status!=='partial'&&health.status!=='needs_review'?'前回確認':null,
   more:others.length};
 }
 if(tab==='active'){
  const course=selectCatalog(catalog,brandId,fairs,now).filter(e=>!e.campaignId&&e.kind==='course'&&e.planExistence==='confirmed'&&e.verificationState==='confirmed')
   .sort((a,b)=>courseRank(b)-courseRank(a)||(a.rank??999)-(b.rank??999))[0];
  if(course)return {kind:'course',title:course.title,price:course.price?.taxIncluded===true&&Number.isFinite(course.price.amount)?course.price.text||'':'',image:photo(course.imageUrl),status:'通常コース',pickup:course.photoDish||'',note};
 }
 return {kind:'empty',title:note,image:''};
}
export function renderCompareCard(brand,card,{selected=false,period='',service=''}={}){
 if(service){
  card={...card,status:'営業変更',pickup:'',price:''};
  period='';
 }
 const chip=(label,cls='')=>label?`<span class="compare-badge ${cls}">${esc(label)}</span>`:'';
 return `<button type="button" class="brand compare-card${selected?' selected':''}" data-brand="${esc(brand.id)}" data-compare-kind="${card.kind}"${card.id?` data-compare-campaign="${esc(card.id)}"`:''} aria-pressed="${selected}">
 <span class="compare-photo"><span class="compare-photo-empty"${card.image?' hidden':''}>${card.image?'画像なし':'写真なし'}</span>${card.image?`<img src="${esc(card.image)}" alt="" loading="lazy" decoding="async" width="74" height="80" referrerpolicy="no-referrer">`:''}</span>
 <span class="compare-copy"><span class="compare-top"><b>${esc(brand.name)}</b>${chip(card.status,card.ending?'ending':'')}${chip(card.new?'新着':'')}${card.kind==='fair'&&card.status==='開催中'&&!card.new?'<span class="featured-mark" aria-hidden="true">注目フェア</span>':''}</span>
 <span class="compare-title" title="${esc(card.title)}">${esc(card.title)}</span>${card.pickup?`<span class="compare-pickup" title="${esc(card.pickup)}"><small>目玉</small> ${esc(card.pickup)}</span>`:''}
 ${service?`<strong class="compare-price" data-service-today>本日、${esc(service)}</strong>`:''}
 ${card.price?`<strong class="compare-price">${esc(card.price)}</strong>`:''}
 ${card.lunch?`<span class="compare-meta">${esc(card.lunch)}</span>`:''}
 ${period||card.note||card.review||card.more?`<span class="compare-meta">${esc([period||card.note,card.review,card.more?`ほか${card.more}件`:''].filter(Boolean).join(' ・ '))}</span>`:''}</span></button>`;
}
