const DAY=86400000;
export function jstDate(now=new Date()){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
// Opening hours can change without ending a fair. Apply the same JST window
// when publishing data and when a cached page is reopened on a later day.
export function serviceNoticesFor(notices,day,brandId){
  if(!Array.isArray(notices))return [];
  return notices.filter(n=>(!brandId||n.brandId===brandId)&&n.showFrom<=day&&day<=n.endDate);
}
export function serviceInfo(fairs,brandId,now=new Date()){
  const day=jstDate(now);
  const notices=serviceNoticesFor(fairs.serviceNotices,day,brandId);
  return {notices,today:notices.find(n=>n.startDate<=day)};
}
// Official announcement https://www.asakuma.co.jp/ir/20261217.html.
// Keep the underlying reviewed records; a dated holiday hold is not a permanent end.
const ASAKUMA_HOLD_START='2026-12-26', ASAKUMA_HOLD_END='2027-01-04';
export function asakumaHolidayNotice(brandId,now=new Date()){
  const today=jstDate(now);
  return brandId==='asakuma'&&today>='2026-12-25'&&today<=ASAKUMA_HOLD_END;
}
// Official しゃぶ葉 menu and year-end notice (2026–27):
// https://www.skylark.co.jp/ja/syabuyo/menu/index.html
// https://www.skylark.co.jp/syabuyo/index.html?position=36
// The two holds differ. Match the offer's own title, not the whole banquet
// page or its evidence text, which can also describe unaffected courses.
const SYABUYO_BANQUET_START='2026-12-28', SYABUYO_BANQUET_END='2027-01-04';
const SYABUYO_LUNCH_START='2026-12-29', SYABUYO_LUNCH_END='2027-01-03';
export function syabuyoHolidayNotice(brandId,now=new Date()){
  const today=jstDate(now);
  return brandId==='syabuyo'&&today>='2026-12-26'&&today<=SYABUYO_BANQUET_END;
}
function syabuyoPaused(row,today){
  if(![row.officialUrl,row.sourceUrl].some(value=>{
    try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='www.skylark.co.jp'&&/^\/(?:ja\/)?syabuyo(?:\/|$)/.test(u.pathname);}catch{return false;}
  }))return false;
  const title=String(row.title||'').normalize('NFKC').replace(/\s+/g,'');
  if(/しゃぶしゃぶ寿司コース/.test(title))return false;
  if(/宴会コース|学生(?:限定)?食べ放題/.test(title))return today>=SYABUYO_BANQUET_START&&today<=SYABUYO_BANQUET_END;
  if(/豚肉2皿.*ランチ|2皿限定ランチ/.test(title))return today>=SYABUYO_LUNCH_START&&today<=SYABUYO_LUNCH_END;
  return false;
}
export function temporarilyPaused(row,now=new Date()){
  const today=jstDate(now);
  if(row?.brandId==='syabuyo')return syabuyoPaused(row,today);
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
