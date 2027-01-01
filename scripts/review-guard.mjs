const norm=v=>String(v||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const dateForms=date=>{
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date||'');
  if(!m)return[];
  const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
  return[`${y}年${mo}月${d}日`,`${y}/${mo}/${d}`,`${mo}月${d}日`,`${mo}/${d}`].map(norm);
};
function dateSupported(body,parsed,expected,key,allowBodyDateEvidence=false){
  if(!expected)return true;
  if(parsed?.[key]===expected)return true;
  if(parsed?.[key]&&!allowBodyDateEvidence)return false;
  return dateForms(expected).some(x=>body.includes(x));
}
export function reviewSemanticallySupported(review,page,dates){
  if(!review?.semanticGuard||!review.fields)return false;
  const f=review.fields,body=norm(page?.bodyText),title=norm(page?.title);
  if(!body||body.length<25)return false;
  // A verified current-menu listing can drop the launch date when it goes live.
  // Only opt-in campaigns with the same campaign-specific asset qualify.
  const liveAsset=review.liveListingImageUrl;
  const liveStartEvidence=liveAsset&&review.requiresListing&&!f.endDate&&!dates?.startDate&&!dates?.endDate
    && /開催中|販売中|提供中/.test(title)
    && !/終了|予告|予定/.test(title)
    && page.scopedImages?.includes(liveAsset);
  // Shabuyo's menu artwork omits the launch date. Only accept a reviewed
  // issuer date with the same specific menu image and a current listing.
  const launch=review.launchEvidence;
  if(launch){
    if(review.brandId!=='syabuyo'||!review.requiresListing||!f.startDate||f.endDate||dates?.endDate)return false;
    if(launch.date!==f.startDate||(dates?.startDate&&dates.startDate!==f.startDate))return false;
    if(!f.imageUrl||launch.imageUrl!==f.imageUrl||!page.scopedImages?.includes(f.imageUrl))return false;
    if(!/^https:\/\/prtimes\.com\/main\/html\/rd\/p\/\d+\.000017486\.html$/.test(launch.sourceUrl))return false;
    if(/終了|予告|完売/.test(title)||/完売しました|完売いたしました|販売を終了|販売終了しました|フェアは終了/.test(body))return false;
  }
  // The exact end date can be cross-verified on the primary page while the issuer's alternate release gives only an approximate period.
  // This narrowly scoped evidence is allowed only for an explicit fallback, and never overrules a contradictory parsed end date.
  const a=review.canonicalEndEvidence;
  const corroboratedEnd=!!(review.fallbackFor&&a?.sourceUrl===review.fallbackFor&&a.date===f.endDate&&a.text&&body.includes(norm(a.text))&&!dates?.endDate);
  if((!liveStartEvidence&&!launch&&!dateSupported(body,dates,f.startDate,'startDate',review.allowBodyDateEvidence))||(!corroboratedEnd&&!dateSupported(body,dates,f.endDate,'endDate',review.allowBodyDateEvidence)))return false;
  const explicitTerms=(review.semanticTerms||[]).map(norm).filter(x=>x.length>=2);
  const titleTokens=explicitTerms.length?explicitTerms:norm(f.title).split(/[「」『』【】（）()・,，。:：〜～-]+/).filter(x=>x.length>=3);
  if(explicitTerms.length){
    if(!titleTokens.every(x=>title.includes(x)||body.includes(x)))return false;
  }else if(titleTokens.length&&!titleTokens.some(x=>title.includes(x)||body.includes(x)))return false;
  for(const course of f.targetCourses||[])if(!body.includes(norm(course)))return false;
  if((f.limitedIngredients||[]).length&&!f.limitedIngredients.some(x=>body.includes(norm(x))))return false;
  if(f.allYouCanEat===true&&!(/食べ放題/.test(page.bodyText||'')||(f.targetCourses||[]).some(x=>/コース/.test(x))))return false;
  return true;
}

export function fallbackEligible(review,primaryFailures,now){
  if(!review?.fallbackFor)return true;
  if(!primaryFailures.has(review.fallbackFor))return false;
  if(!review.maxFallbackAgeDays)return true;
  const checked=Date.parse(review.reviewedAt||'');
  return Number.isFinite(checked)&&now>=checked&&now-checked<=review.maxFallbackAgeDays*86400000;
}
