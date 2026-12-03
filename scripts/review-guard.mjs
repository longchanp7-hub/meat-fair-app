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
  if((!liveStartEvidence&&!dateSupported(body,dates,f.startDate,'startDate',review.allowBodyDateEvidence))||!dateSupported(body,dates,f.endDate,'endDate',review.allowBodyDateEvidence))return false;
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
