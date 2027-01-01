import {enablePhotoViewer} from './photo-viewer.mjs?v=20261222-detail1';
import {compareCardData,renderCompareCard} from './compare.mjs?v=20270101-roan2';
import {selectPromotions,selectFairRows} from './brand-details.mjs?v=20260915-sakai1';
import {renderGallery,enhanceGalleries} from './gallery.mjs?v=20260915-sakai1';
import {renderCatalog} from './catalog.mjs?v=20261226-syabuyo-holiday1';
import {visibleBrand} from './presentation.mjs?v=20261222-roan-ui1';
import {campaignStatus,jstDate,serviceInfo} from './status.mjs?v=20270101-roan2';
const AREA_ORDER=['toyohashi','toyokawa','gamagori','okazaki','hamamatsu'];
const AREA_LABEL={toyohashi:'豊橋',toyokawa:'豊川',gamagori:'蒲郡',okazaki:'岡崎',hamamatsu:'浜松'};
const CAT_LABEL={yakiniku:'焼肉',shabu:'しゃぶしゃぶ',buffet:'ビュッフェ',steak:'ステーキ'};
const TAB_LABEL={active:'開催中',new:'新着',upcoming:'近日開始',ending:'終了間近'};
let tab='active',brandFilter=null,brandsData,fairsData,storesData,mediaData,catalogData,offersData={offers:[]};
function esc(v=''){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function safeUrl(v){try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:'#'}catch{return'#'}}
function getState(c){return campaignStatus(c,new Date(),fairsData.statusRules?.newDays||7,fairsData.statusRules?.endingSoonDays||7);}
function status(c){return getState(c).state;}
function matchesTab(c,t=tab){const s=getState(c);return t==='new'?s.isNew&&s.state!=='ended':t==='ending'?s.endingSoon:s.state===t;}
function important(c){return ['P1','P2'].includes(c.priority);}
function countFor(id,t){return fairsData.campaigns.filter(c=>c.brandId===id&&important(c)&&matchesTab(c,t)).length;}
function health(id){return fairsData.sourceHealth?.find(h=>h.brandId===id)||{status:'needs_review',message:'開催状況を確認中です。'};}
function sortCampaigns(rows){return[...rows].sort((a,b)=>(a.priority==='P1'?0:1)-(b.priority==='P1'?0:1)||(b.startDate||'').localeCompare(a.startDate||''));}
function serviceGuide(notices){
 if(!notices.length)return '';
 const lines=notices.map(n=>`<p><strong>${esc(n.heading)}</strong>　${esc(n.details)} <a href="${esc(safeUrl(n.officialUrl))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(n.heading)}の公式営業案内">公式案内 ↗</a></p>`);
 return `<aside class="service-guide" aria-label="営業案内">${lines.join('')}</aside>`;
}
function fmtDate(c){
 if(c.startDate&&c.endDate)return`${c.startDate} ～ ${c.endDate}`;
 if(c.startDate)return`${c.startDate} ～ ${c.endDateText||'終了日未記載'}`;
 if(c.endDate)return`～ ${c.endDate}`;
 if(c.startDateText)return c.startDateText;
 if(c.brandId==='roan'&&!c.endDateText)return '開始日・終了日は未確認';
 return c.endDateText||'開催中の掲載を確認／開始日・終了日は未確認';
}
function renderBrands(){
 const g=document.querySelector('#brand-grid');
 const brands=[...brandsData.brands].filter(b=>visibleBrand(b.id)).sort((a,b)=>a.order-b.order);
 document.querySelector('#compare-title').textContent=`${brands.length}社をパッと比較`;
 const now=new Date();
 g.innerHTML=brands.map(b=>{
  const rows=sortCampaigns(fairsData.campaigns.filter(c=>c.brandId===b.id&&important(c)&&matchesTab(c)));
  const card=compareCardData(b.id,rows,{fairs:fairsData,media:mediaData,catalog:catalogData,health:health(b.id),tab,now});
  if(tab==='active'&&b.id==='amiyakitei')card.lunch='豊川店：土日祝ランチあり';
  const today=tab==='active'&&serviceInfo(fairsData,b.id,now).today;
  return renderCompareCard(b,card,{selected:brandFilter===b.id,service:today?.summary,period:card.id?fmtDate(rows.find(c=>c.id===card.id)):''});
 }).join('');
 for(const img of g.querySelectorAll('img')){
  const failed=()=>{const placeholder=img.previousElementSibling;if(placeholder)placeholder.hidden=false;img.remove();};
  img.addEventListener('error',failed,{once:true});
  if(img.complete&&!img.naturalWidth&&img.currentSrc)failed();
 }
 for(const el of g.querySelectorAll('[data-brand]'))el.onclick=()=>{
  const id=el.dataset.brand;brandFilter=brandFilter===id?null:id;renderBrands();renderList();
  const detail=brandFilter&&document.getElementById(`brand-${id}`);
  (detail||document.querySelector('#list-title'))?.scrollIntoView({behavior:'smooth',block:'start'});
 };
 document.querySelector('#clear-filter').hidden=!brandFilter;
}
function storeState(c,s){
 const override=(s.campaignOverrides||[]).find(o=>c.title.includes(o.match));
 if(override)return override.available?'yes':'no';
 if((c.targetStores||[]).includes(s.id))return'yes';
 if((c.targetAreas||[]).includes(s.area))return'yes';
 return'unknown';
}
function brandAvailability(brandId,rows,today){
 if(today)return `<div class="brand-availability"><span class="section-label">近隣店舗の本日の営業</span><p>${esc(today.summary)}</p></div>`;
 const stores=(storesData.stores||[]).filter(s=>s.brandId===brandId);
 if(!stores.length)return'<p class="local-note">近隣店舗での実施・対象コースは公式サイトで確認してください。</p>';
 const chips=[];
 for(const area of AREA_ORDER){const ss=stores.filter(s=>s.area===area);if(!ss.length)continue;
  const states=rows.flatMap(c=>ss.map(s=>storeState(c,s))),symbol=states.includes('yes')?'○':states.length&&states.every(x=>x==='no')?'×':'△';
  chips.push(`<span class="area-chip ${symbol==='○'?'yes':symbol==='×'?'no':'unknown'}">${AREA_LABEL[area]} ${symbol}</span>`);
 }
 return`<div class="brand-availability"><span class="section-label">近隣エリア</span><div class="area-chips">${chips.join('')}</div><small>○ 対象確認済み　△ 対象要確認　× 対象外確認済み<br>同じチェーンでも店舗・コースごとに内容が異なります。</small></div>`;
}
function campaignRow(c){
 const tags=[c.allYouCanEat?'食べ放題':null,...(c.limitedIngredients||[]).slice(0,4)].filter(Boolean);
 const conditions=[c.weekdayCondition,...(c.conditions||[])].filter(Boolean);
 const state=status(c);
 return`<div class="fair-row${c.campaignType==='discount'?' discount-tile':''}" data-campaign="${esc(c.id)}" data-state="${state}"><div class="fair-row-main"><div class="fair-row-title"><a href="${esc(safeUrl(c.officialUrl))}" target="_blank" rel="noopener noreferrer">${esc(c.title)}</a><span class="priority ${c.priority==='P1'?'p1':'p2'}">${state==='upcoming'?'近日開始':c.campaignType==='discount'?'割引':'フェア'}</span></div>${/ネット予約/.test([c.title,...conditions].join(' '))?'<span class="reservation-badge">ネット予約限定</span>':''}<div class="fair-row-meta"><span>${esc(fmtDate(c))}</span>${c.priceText?`<strong>${esc(c.priceText)}</strong>`:''}</div>${c.targetCourses?.length?`<div class="courses">対象コース：${esc(c.targetCourses.join(' / '))}</div>`:''}${tags.length?`<div class="tags">${tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}${conditions.length?`<div class="conditions">${conditions.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`:''}${c.verificationState==='last_known_good'?'<p class="data-note">取得ができなかったため、前回確認できた情報を表示しています。</p>':''}</div></div>`;
}
function brandCard(brand,rows){
 const {notices,today}=serviceInfo(fairsData,brand.id);
 const summary=today?`本日、${today.summary}`:TAB_LABEL[tab];
 const sorted=sortCampaigns(rows),fairRows=selectFairRows(sorted),promotions=selectPromotions(sorted),h=health(brand.id);
 const upcoming=tab==='active'?sortCampaigns(fairsData.campaigns.filter(c=>c.brandId===brand.id&&important(c)&&status(c)==='upcoming')):[];
 const preview=upcoming.length?`<aside class="upcoming-preview"><h4>近日開始の予告</h4>${upcoming.map(c=>`<p data-preview="${esc(c.id)}"><span class="preview-date">${esc(c.startDate||'開始日要確認')}～</span><a href="${esc(safeUrl(c.officialUrl))}" target="_blank" rel="noopener noreferrer">${esc(c.title)} ↗</a></p>`).join('')}</aside>`:'';
 let body='';
 if(fairRows.length)body=`<div class="section-title"><span>${today&&tab==='active'?'通常営業時のフェア':TAB_LABEL[tab]+'のフェア'}</span></div><div class="fair-list">${fairRows.map(campaignRow).join('')}</div>${h.status==='partial'?'<p class="data-note">一部の公式情報は再確認が必要です。</p>':''}`;
 else if(!sorted.length){const upcoming=countFor(brand.id,'upcoming');body=`<div class="empty-brand"><b>${h.status==='unavailable'?'公式情報の取得に制限があります':upcoming?'近日開始のフェアがあります':'この条件のフェアは未確認です'}</b><p>${h.status==='unavailable'?'「フェアなし」とは判断していません。開催状況は公式サイトで確認してください。':upcoming?'上の「近日開始」タブで確認できます。':'取得済みの情報に、この条件の開催フェアはありません。最新情報は公式サイトで確認してください。'}</p></div>`;}
 return`<article class="restaurant-card" id="brand-${esc(brand.id)}" data-brand-card="${esc(brand.id)}"><div class="restaurant-head"><div><div class="category">${esc(CAT_LABEL[brand.category]||'レストラン')}</div><h3>${esc(brand.name)}</h3><div class="restaurant-summary">${esc(summary)}${h.status==='partial'?' ・ 一部要確認':''}</div></div><span class="brand-rank">${String(brand.order).padStart(2,'0')}</span></div>${serviceGuide(notices)}${(fairRows.length||promotions.length)?'<div class="detail-fair-label">フェア・キャンペーンの写真</div>':''}${renderGallery(sorted,brand,mediaData,tab)}<div class="restaurant-body">${body}${preview}${tab==='active'?renderCatalog(brand,catalogData,fairsData,mediaData,new Date(),offersData):''}${tab==='active'&&brand.id==='amiyakitei'?'<section class="catalog-section"><h4>通常ランチ</h4><a href="https://shop.amiyakitei.co.jp/detail/a037/" target="_blank" rel="noopener noreferrer">豊川店：土日祝ランチ（営業は店舗公式へ） ↗</a></section>':''}${promotions.length?`<section class="catalog-section promotion-section"><h4>お得なキャンペーン・特典</h4>${promotions.map(campaignRow).join('')}</section>`:''}${brandAvailability(brand.id,sorted,today)}<a class="brand-official" href="${esc(safeUrl(brand.homeUrl))}" target="_blank" rel="noopener noreferrer">${esc(brand.name)} 公式サイトへ <span>↗</span></a></div></article>`;
}
function renderList(){
 const suffix=brandFilter?` ・ ${brandsData.brands.find(b=>b.id===brandFilter)?.name||''}`:'';
 document.querySelector('#list-title').textContent=TAB_LABEL[tab]+suffix;
 const rows=fairsData.campaigns.filter(c=>visibleBrand(c.brandId)&&important(c)&&matchesTab(c));
 const brands=[...brandsData.brands].filter(b=>visibleBrand(b.id)).sort((a,b)=>a.order-b.order).filter(b=>(!brandFilter||b.id===brandFilter)&&(tab==='active'||brandFilter||rows.some(c=>c.brandId===b.id)));
 document.querySelector('#campaign-list').innerHTML=brands.length?brands.map(b=>brandCard(b,rows.filter(c=>c.brandId===b.id))).join(''):'<div class="empty">この条件で表示できるフェアはありません。</div>';
 enhanceGalleries();
}
function renderHeader(){
 const brands=brandsData.brands.filter(b=>visibleBrand(b.id)),ids=new Set(brands.map(b=>b.id));
 const checked=fairsData.sourceHealth?.filter(h=>ids.has(h.brandId)&&h.sourceOk).length||0;
 document.querySelector('#data-status').textContent=`全${brands.length}チェーンを確認対象に設定 ・ 公式情報取得 ${checked}/${brands.length}チェーン`;
 document.querySelector('#updated-at').textContent=fairsData.updatedAt?'最終取得：'+new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(fairsData.updatedAt))+'（日本時間）':'';
}
enablePhotoViewer();
async function getJson(path){const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('データを取得できませんでした');return r.json();}
try{
 [brandsData,fairsData,storesData,mediaData,catalogData,offersData]=await Promise.all([getJson('./data/brands.json'),getJson('./data/fairs.json'),getJson('./data/stores.json').catch(()=>({stores:[]})),getJson('./data/gallery.json').catch(()=>({assets:[]})),getJson('./data/catalog.json').catch(()=>null),getJson('./data/offers.json').catch(()=>({offers:[]}))]);
 mediaData=consistentMedia(mediaData,fairsData);
 if(!Array.isArray(brandsData.brands)||!Array.isArray(fairsData.campaigns))throw Error('データの形式が不正です');
 document.querySelectorAll('#status-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
 document.querySelectorAll('#status-tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('#status-tabs button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});renderBrands();renderList();});
 document.querySelector('#clear-filter').onclick=()=>{brandFilter=null;renderBrands();renderList();};
 renderHeader();renderBrands();renderList();document.body.dataset.ready='true';startAutomaticRefresh();
}catch(e){document.querySelector('#campaign-list').textContent='データを読み込めませんでした。通信状況を確認して再読み込みしてください。';document.body.dataset.ready='error';console.error(e);}
function startAutomaticRefresh(){
 let busy=false,lastCheck=Date.now();
 const signature=()=>JSON.stringify([jstDate(),fairsData.updatedAt,fairsData.serviceNotices,mediaData?.updatedAt,catalogData?.updatedAt,offersData?.updatedAt,(offersData?.offers||[]).map(o=>Date.now()-Date.parse(o.checkedAt)<=172800000),(catalogData?.entries||[]).map(e=>Date.now()-Date.parse(e.checkedAt)<=172800000),fairsData.campaigns.map(getState),(Array.isArray(mediaData?.assets)?mediaData.assets:[]).map(a=>Date.now()-Date.parse(a.checkedAt)<=172800000)]);
 let rendered=signature();
 const update=async()=>{
  if(document.hidden||busy||Date.now()-lastCheck<60000)return;
  busy=true;lastCheck=Date.now();
  const anchor=[...document.querySelectorAll('[data-brand-card]')].find(el=>el.getBoundingClientRect().bottom>80);
  const anchorId=anchor?.id,anchorTop=anchor?.getBoundingClientRect().top;
  try{
   const [nextFairs,nextMedia,nextCatalog,nextOffers]=await Promise.all([getJson('./data/fairs.json'),getJson('./data/gallery.json').catch(()=>mediaData),getJson('./data/catalog.json').catch(()=>catalogData),getJson('./data/offers.json').catch(()=>offersData)]);
   if(!Array.isArray(nextFairs?.campaigns))throw Error('Invalid refreshed data');
   fairsData=nextFairs;mediaData=consistentMedia(nextMedia,nextFairs);
   if(nextCatalog?.schemaVersion===1&&Array.isArray(nextCatalog.entries))catalogData=nextCatalog;
   if(Array.isArray(nextOffers?.offers))offersData=nextOffers;
   renderHeader();
  }catch(error){console.warn('最新データを取得できないため前回の情報を表示します',error);}
  finally{
   const next=signature();if(next===rendered){busy=false;return;}rendered=next;
   renderBrands();renderList();
   if(anchorId)requestAnimationFrame(()=>{const current=document.getElementById(anchorId);if(current)window.scrollBy(0,current.getBoundingClientRect().top-anchorTop);});
   busy=false;
  }
 };
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});window.addEventListener('pageshow',update);setInterval(update,300000);
}
function consistentMedia(media,fairs){return media?.fairsUpdatedAt===fairs.updatedAt?media:{assets:[],updatedAt:media?.updatedAt||null,fairsUpdatedAt:fairs.updatedAt};}
