const DAY=86400000;
export function jstDate(now=new Date()){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
// Official announcement https://www.asakuma.co.jp/ir/20261217.html.
// Keep the underlying reviewed records; a dated holiday hold is not a permanent end.
const ASAKUMA_HOLD_START='2026-12-26', ASAKUMA_HOLD_END='2027-01-04';
export function asakumaHolidayNotice(brandId,now=new Date()){
  const today=jstDate(now);
  return brandId==='asakuma'&&today>='2026-12-25'&&today<=ASAKUMA_HOLD_END;
}
export function temporarilyPaused(row,now=new Date()){
  const today=jstDate(now);
  if(row?.brandId!=='asakuma'||today<ASAKUMA_HOLD_START||today>ASAKUMA_HOLD_END)return false;
  return [row.officialUrl,row.sourceUrl].some(value=>{
    try{const u=new URL(value);return u.hostname==='www.asakuma.co.jp'&&/^\/(?:fair_gakusei-hamburg\.html|fair_house-steak\.html|menu_gyumabushi\.html|menu_recommended-lunch-menu(?:_without-sb)?\.html|menu\/lunchmenu-[^/]+\.html)$/.test(u.pathname);}catch{return false;}
  });
}
export function campaignStatus(c,now=new Date(),newDays=7,endingSoonDays=7){
  const today=jstDate(now), first=Date.parse(c.firstSeenAt||'');
  const age=(now.getTime()-first)/DAY;
  const isNew=Number.isFinite(age)&&age>=0&&age<=newDays;
  if(['ended_official','ended_by_date','stale_unverified'].includes(c.lifecycleStatus))return{state:'ended',isNew:false,endingSoon:false};
  if(c.endDate&&c.endDate<today)return{state:'ended',isNew:false,endingSoon:false};
  if(!c.endDate&&c.staleAfterDays===7){
    const verified=Date.parse(c.lastVerifiedAt||'');
    if(!Number.isFinite(verified)||now.getTime()-verified>7*DAY)return{state:'ended',isNew:false,endingSoon:false};
  }
  if(temporarilyPaused(c,now))return{state:'ended',isNew:false,endingSoon:false,paused:true};
  if(c.startDate&&c.startDate>today)return{state:'upcoming',isNew,endingSoon:false};
  const left=c.endDate?(Date.parse(c.endDate+'T23:59:59+09:00')-now.getTime())/DAY:Infinity;
  return{state:'active',isNew,endingSoon:left>=0&&left<=endingSoonDays};
}
