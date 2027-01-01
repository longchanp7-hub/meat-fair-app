import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {SOURCES} from './source-registry.mjs';
import {TARGET_BRANDS} from './target-brands.mjs';
import {reviewSemanticallySupported,fallbackEligible} from './review-guard.mjs';
import {validateDataset,validateCampaign} from './quality-gate.mjs';
import {campaignId} from './fair-utils.mjs';
import {parseHtml,text,httpUrl,all} from './html-document.mjs';
import {extractPage,discoverLinks,allowedDetail,allowedSourceHost,canonicalPressUrl,datesFor,selectImage,dedupCampaigns,FOOD_TITLE,NON_FOOD,ENDED} from './site-profiles.mjs';
import {excludedCampaign} from './campaign-aliases.mjs';
import {withFetchRetries} from './retry-fetch.mjs';
import {serviceNoticesFor} from '../app/status.mjs';

const OUT=new URL('../app/data/fairs.json',import.meta.url);
const AUDIT=new URL('../app/data/candidates.json',import.meta.url);
const primaryCatalog=JSON.parse(await fs.readFile(new URL('./reviewed-campaigns.json',import.meta.url),'utf8'));
const liveCatalog=JSON.parse(await fs.readFile(new URL('./reviewed-campaigns-live.json',import.meta.url),'utf8'));
let roanCatalog={reviews:[]};
try{roanCatalog=JSON.parse(await fs.readFile(new URL('./reviewed-campaigns-roan.json',import.meta.url),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
const reviewMap=new Map();
for(const r of [...(liveCatalog.reviews||[]),...(primaryCatalog.reviews||[]),...(roanCatalog.reviews||[])]){
  if(!TARGET_BRANDS.has(r.brandId))continue;
  const key=r.brandId+'|'+r.officialUrl;
  if(!reviewMap.has(key))reviewMap.set(key,r);
}
const catalog={schemaVersion:1,reviews:[...reviewMap.values()]};
const now=new Date(),stamp=now.toISOString(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const DAY=86400000;
let current={schemaVersion:1,timezone:'Asia/Tokyo',statusRules:{newDays:7,endingSoonDays:7},campaigns:[]};
try{current=JSON.parse(await fs.readFile(OUT,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
const cache=new Map();
async function fetchPage(url,brand){
  if(!cache.has(url))cache.set(url,withFetchRetries(async()=>{
    const r=await fetch(url,{headers:{'user-agent':'meat-fair-app/1.0 (+https://github.com/longchanp7-hub/meat-fair-app)','accept':'text/html,application/xhtml+xml','accept-language':'ja,en;q=0.8'},signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error(`HTTP ${r.status}`);
    const finalUrl=httpUrl(r.url||url,url);
    if(!allowedSourceHost(brand,finalUrl))throw Error('unexpected_redirect_host');
    const html=await r.text();
    if(text(parseHtml(html)).length<50)throw Error('unreadable_or_script_only_page');
    return{html,finalUrl};
  },{attempts:3,delayMs:300}));
  return await cache.get(url);
}
function periodState(c){if(['ended_official','stale_unverified'].includes(c.lifecycleStatus))return c.lifecycleStatus;if(ENDED.test(c.title))return'ended_official';if(c.endDate&&c.endDate<today)return'ended_by_date';return'current';}
function live(c){return c.lifecycleStatus==='current'&&(!c.endDate||c.endDate>=today);}
function stillRecent(c,maxDays=45){const d=c.startDate||c.publishedDate;return d&&(now-new Date(d+'T00:00:00+09:00'))/DAY<=maxDays;}
function knownReview(brandId,url){return catalog.reviews.find(r=>r.brandId===brandId&&canonicalPressUrl(r.officialUrl)===canonicalPressUrl(url));}
function oldAt(brandId,url){return current.campaigns.find(c=>c.brandId===brandId&&canonicalPressUrl(c.officialUrl)===canonicalPressUrl(url));}
function noReviewFood(title){return FOOD_TITLE.test(title)&&!NON_FOOD.test(title)&&!/写真投稿|投稿キャンペーン|フォロー.?リプライ|スピードくじ/.test(title)&&!/^食べ放題コースはこちら|^選べる|^【公式】|^メニュー|^お知らせ$/.test(title);}

async function processBrand(brand){
  const errors=[],roots=[],listed=new Map(),queue=new Map(),proposed=[],accepted=[],failedUrls=new Set(),primaryFailures=new Set();
  const reviews=catalog.reviews.filter(r=>r.brandId===brand.brandId);
  for(const source of brand.sources){
    try{
      const result=await fetchPage(source.url,brand);roots.push(source.url);
      if(['campaign_detail','current_menu'].includes(source.type)){
        const u=httpUrl(result.finalUrl,source.url);
        if(source.type==='current_menu')listed.set(u,true);
        queue.set(u,{url:u,title:source.campaignTitle||'',sourceUrl:source.url,type:source.type});
      }
      for(const l of discoverLinks(brand,result.html,source.url)){
        if(excludedCampaign(brand.brandId,l.url))continue;
        listed.set(l.url,true);
        if(!knownReview(brand.brandId,l.url)){
          if(NON_FOOD.test(l.title)||/写真投稿|投稿キャンペーン|フォロー.?リプライ|スピードくじ/.test(l.title))continue;
          if(l.title&&!FOOD_TITLE.test(l.title)&&!/詳細|詳しく|こちら|more/i.test(l.title))continue;
          const ym=new URL(l.url).pathname.match(/\/(20\d{2})\/(\d{2})\//);
          if(ym&&(now-new Date(`${ym[1]}-${ym[2]}-01T00:00:00Z`))/DAY>120)continue;
        }
        if(!queue.has(l.url))queue.set(l.url,{...l,type:source.type});
      }
    }catch(e){errors.push({url:source.url,error:e.message,kind:'index'});if(['campaign_detail','current_menu'].includes(source.type)){primaryFailures.add(source.url);failedUrls.add(source.url);}}
  }
  // Exact reviewed detail URLs cover image-only announcements and secondary official links.
  // An unbounded, no-longer-listed offer is not kept alive simply because its archive survives.
  for(const r of reviews){
    if(r.fields.endDate&&r.fields.endDate<today)continue;
    if(r.requiresListing&&!listed.has(r.officialUrl))continue;
    if(!Array.from(queue.keys()).some(url=>canonicalPressUrl(url)===canonicalPressUrl(r.officialUrl)))queue.set(r.officialUrl,{url:r.officialUrl,title:r.fields.title,sourceUrl:r.officialUrl,type:'reviewed_detail'});
  }
  const entries=[...queue.values()].sort((a,b)=>Number(!!knownReview(brand.brandId,b.url))-Number(!!knownReview(brand.brandId,a.url)));
  const limited=entries.slice(0,48);
  for(const link of limited){
    try{
      const {html,finalUrl}=await fetchPage(link.url,brand);
      if(excludedCampaign(brand.brandId,finalUrl))continue;
      if(!allowedDetail(brand,finalUrl))throw Error('unexpected_redirect_path');
      const p=extractPage(brand,html,finalUrl,link.title);
      const review=knownReview(brand.brandId,finalUrl);
      const d=datesFor(p,finalUrl);
      if(review?.fallbackFor&&!fallbackEligible(review,primaryFailures,now.getTime()))continue;
      const exactReviewed=!!review&&review.contentHash===p.hash;
      const semanticReviewed=!!review&&!exactReviewed&&reviewSemanticallySupported(review,p,d);
      const reviewed=exactReviewed||semanticReviewed;
      if(!reviewed&&!noReviewFood(p.title))continue;
      if(p.bodyText.length<25)throw Error('empty_campaign_body');
      const old=oldAt(brand.brandId,finalUrl);
      let c={
        id:campaignId(brand.brandId,finalUrl),brandId:brand.brandId,brandName:brand.name,
        title:p.title,officialUrl:finalUrl,sourceUrl:link.sourceUrl,sourceType:link.type,
        campaignType:/半額|割引|OFF|お値打ち|ナイト割|クーポン/i.test(p.title)?'discount':'fair',
        priority:/半額|割引|OFF|お値打ち|ナイト割|クーポン/i.test(p.title)?'P2':'P1',
        startDate:d.startDate,endDate:d.endDate,startDateText:null,endDateText:d.endDateText,publishedDate:p.publishedDate,
        price:null,priceText:null,allYouCanEat:/食べ放題/.test(p.title),targetCourses:[],targetStores:[],targetAreas:[],regionScope:'unknown',
        limitedIngredients:[],weekdayCondition:/平日/.test(p.title)?'平日限定':null,conditions:[],
        imageUrl:selectImage(p,finalUrl,p.title),firstSeenAt:old?.firstSeenAt||stamp,fetchedAt:stamp,lastVerifiedAt:stamp,
        contentHash:p.hash,confidence:reviewed?0.98:0.76,verificationState:reviewed?'reviewed':'automatic',
        statusEvidence:semanticReviewed?'reviewed_semantic_recheck':reviewed?'reviewed_official_content':(d.startDate&&d.endDate?'official_period':'unverified'),staleAfterDays:45
      };
      const observedImage=c.imageUrl;
      if(reviewed)c={...c,...review.fields};
      if(reviewed&&review.fallbackFor){
        c.statusEvidence='reviewed_official_announcement_fallback';
        if(review.maxFallbackAgeDays){c.lastVerifiedAt=review.reviewedAt;c.verificationState='last_known_good';c.staleAfterDays=review.maxFallbackAgeDays;}
      }
      if(semanticReviewed&&observedImage)c.imageUrl=observedImage;
      else if(reviewed&&c.imageUrl)c.imageUrl=httpUrl(c.imageUrl,finalUrl);
      c.lifecycleStatus=periodState(c);
      if(ENDED.test(p.title)||/販売終了いたしました|販売を終了しました|キャンペーンは終了しました/.test(p.bodyText))c.lifecycleStatus='ended_official';
      const unbounded=!c.endDate;
      const missingReview=!!review&&!reviewed;
      // Official campaigns with explicit start/end dates can be published without an image.
      // Open-ended unreviewed items still need a recent start and verified image.
      const eligible=reviewed||(!missingReview&&c.startDate&&(c.endDate||stillRecent(c,30))&&(c.imageUrl||c.endDate));
      if(!eligible&&!['ended_official','ended_by_date'].includes(c.lifecycleStatus)){c.lifecycleStatus='stale_unverified';c.statusEvidence=missingReview?'official_content_changed_review_required':'insufficient_period_evidence';}
      if(unbounded&&reviewed){
        const listedNow=listed.has(finalUrl)||listed.has(link.url);
        if(review.requiresListing&&!listedNow)c.lifecycleStatus='stale_unverified';
        if(!review.requiresListing&&!stillRecent(c,90)&&c.startDate)c.lifecycleStatus='stale_unverified';
        if(live(c)&&!review.fallbackFor)c.statusEvidence=listedNow?'official_listing_rechecked':semanticReviewed?'reviewed_semantic_recheck':'reviewed_recent_announcement';
      }
      const invalid=validateCampaign(c);if(invalid.length)throw Error(invalid.join(', '));
      proposed.push(c);
      if(c.lifecycleStatus!=='stale_unverified')accepted.push(c);
    }catch(e){errors.push({url:link.url,error:e.message,kind:'detail'});failedUrls.add(link.url);}
  }
  // Retain only records whose source actually failed; never refresh their verification timestamp.
  // Expired offers still disappear via the shared JST date logic, even during an outage.
  const previous=current.campaigns.filter(c=>c.brandId===brand.brandId);
  for(const old of previous){
    const already=accepted.some(c=>canonicalPressUrl(c.officialUrl)===canonicalPressUrl(old.officialUrl));
    const oldReview=knownReview(brand.brandId,old.officialUrl);
    if(oldReview?.fallbackFor&&!fallbackEligible(oldReview,primaryFailures,now.getTime()))continue;
    if(accepted.some(c=>!!knownReview(brand.brandId,c.officialUrl)?.fallbackFor&&canonicalPressUrl(knownReview(brand.brandId,c.officialUrl).fallbackFor)===canonicalPressUrl(old.officialUrl)))continue;
    if(!already&&(roots.length===0||Array.from(failedUrls).some(url=>canonicalPressUrl(url)===canonicalPressUrl(old.officialUrl)))){
      const age=(now-new Date(old.lastVerifiedAt||old.fetchedAt||0))/DAY;
      if(age<=7)accepted.push({...old,verificationState:'last_known_good',lifecycleStatus:periodState(old)});
    }
  }
  const rows=dedupCampaigns(accepted).filter(live),pending=proposed.filter(c=>c.lifecycleStatus==='stale_unverified'&&(!c.endDate||c.endDate>=today));
  const hasLive=rows.some(live),sourceOk=roots.length>0;
  const degraded=errors.some(e=>e.kind==='detail'&&reviews.some(r=>r.officialUrl===e.url))||entries.length>48||accepted.some(c=>c.statusEvidence==='reviewed_official_announcement_fallback');
  const changedReview=pending.some(c=>c.statusEvidence==='official_content_changed_review_required'&&(!c.endDate||c.endDate>=today));
  const needsReview=pending.length>0;
  const unconfirmedPrimary=reviews.some(r=>r.fallbackFor&&primaryFailures.has(r.fallbackFor));
  const status=!sourceOk?'unavailable':hasLive?(degraded||changedReview||unconfirmedPrimary?'partial':'ok'):needsReview||unconfirmedPrimary?'needs_review':'ok';
  return{rows,candidates:proposed,errors:errors.map(e=>({brandId:brand.brandId,...e})),health:{brandId:brand.brandId,status,sourceOk,
    checkedAt:stamp,lastSuccessAt:sourceOk?stamp:current.sourceHealth?.find(h=>h.brandId===brand.brandId)?.lastSuccessAt||null,
    sourceCount:brand.sources.length,readSourceCount:roots.length,discoveredCount:entries.length,checkedDetailCount:limited.length,
    liveCampaignCount:rows.filter(live).length,pendingCount:pending.length,truncated:entries.length>48,
    message:status==='unavailable'?'公式情報を取得できないため開催状況を確認できません。':status==='needs_review'?'開催中の可能性がある情報に確認待ちがあります。':status==='partial'?'一部の情報は再確認が必要です。':hasLive?'公式情報を確認しました。':'公式情報を確認しました。現在、掲載条件に合う開催中フェアは確認されていません。'}};
}
const results=[];
for(let i=0;i<SOURCES.length;i+=3)results.push(...await Promise.all(SOURCES.slice(i,i+3).map(processBrand)));
const production=dedupCampaigns(results.flatMap(r=>r.rows)).filter(live);
const next={...current,schemaVersion:2,updatedAt:stamp,timezone:'Asia/Tokyo',sourceHealth:results.map(r=>r.health),campaigns:production};
next.serviceNotices=serviceNoticesFor(liveCatalog.serviceNotices,today).filter(n=>TARGET_BRANDS.has(n.brandId));
const gate=validateDataset(next);if(gate.length)throw Error('Quality gate: '+gate.join(', '));
if(next.sourceHealth.length!==SOURCES.length)throw Error('Incomplete source coverage');
const sourceSuccess=next.sourceHealth.filter(h=>h.sourceOk).length;
if(sourceSuccess===0)throw Error('All official sources unavailable; refusing to overwrite published data');
await fs.writeFile(OUT,JSON.stringify(next,null,2)+'\n');
await fs.writeFile(AUDIT,JSON.stringify({schemaVersion:16,updatedAt:stamp,campaigns:results.flatMap(r=>r.candidates),errors:results.flatMap(r=>r.errors),sourceHealth:next.sourceHealth},null,2)+'\n');
console.log(JSON.stringify({productionCount:production.length,sourceSuccess,sourceTotal:SOURCES.length,sourceHealth:next.sourceHealth},null,2));
