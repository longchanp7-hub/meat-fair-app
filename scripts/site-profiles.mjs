import crypto from 'node:crypto';
import {parseHtml,one,all,text,markup,links,httpUrl} from './html-document.mjs';
import {imageCandidatesFromHtml} from './fair-utils.mjs';
import {resolveAnnouncements} from './campaign-aliases.mjs';

export const PROFILE = {
  'yakiniku-king':{scope:'main,article',head:'h1',paths:/^\/(?:news\/\d+\/?|menu_all\/season\/[^/]+\/?)$/},
  gyukaku:{scope:'#contents,main,article',head:'h1',paths:/^\/lp\/.+|^\/news\/news\.php$/},
  syabuyo:{scope:'.area-contents,main',head:'h1.mod-heading,h1',paths:/^\/syabuyo\/$|^\/syabuyo\/(?:menu\/fair[^/]*\/(?:index\.html)?|campaign\/(?:.*)?|gakusei\/index\.html)$/},
  yuzuan:{scope:'main',head:'h1',paths:/^\/(?:news\/\d+|campaign\/(?:sushispot|boushinnen))\/$/},
  'washoku-sato':{scope:'article.news,article,main,.article-template',head:'h1,h2,h3',paths:/^\/news\/20\d{2}\/\d{2}\/\d+\.html$|^\/blogs\/news\/(?!tagged(?:\/|$))[^/?#]+\/?$/},
  amiyakitei:{scope:'main,.page_container_single',head:'h1.header-title,.page_container_single_title,h2',paths:/^\/atsugirifes(?:_no_coupon)?\/$|^\/topics\/\d+\/$/},
  'amiyakitei-plus':{scope:'main,.page_container_single',head:'h1.header-title,.page_container_single_title,h2',paths:/^\/topics\/\d+\/$/},
  onyasai:{scope:'main,#contents,.contents',head:'h1',paths:/^\/lp\/20\d{4}_[^/]+\/$/},
  roan:{scope:'article,main',head:'h1,h2',paths:/\/roan\/(?:news|fair|campaign)\/[^/]+\/?$|^\/0141roan\/(?:entry-\d+\.html|entrylist\.html)$/},
  'kalubi-taisho':{scope:'.detail',head:'h3.detail_title',paths:/^\/campaign\/\d+\/$/},
  'stamina-taro':{scope:'main',head:'h1.wp-block-post-title',paths:/^\/20\d{2}\/\d{2}\/\d{2}\/[^/]+\/$/},
  asakuma:{scope:'#main',head:'h1.heading',paths:/^\/(?:fair_|event_)[\w-]+\.html$|^\/29day\.html$/},
  'nikusho-sakai':{scope:'.p-entry',head:'h1.p-entry__title',paths:/^\/nikushou_sakai\/news\/(?!feed\/|page\/)[\w-]+\/$/},
  'jukusei-ichiban':{scope:'.menuFair_wrap,main',head:'h3,h2',paths:/^\/jp\/menu\/cat5\.html$|^\/jp\/news\/20\d{2}\/.+\.html$/},
  anrakutei:{scope:'article#contentsArea',head:'h3',paths:/^\/(?:fair|topic)\/[^/]+\/$/}
};
export const FOOD_TITLE=/フェア|フェス|キャンペーン|期間限定|季節|食べ放題|半額|割引|OFF|お値打ち|ナイト割|厚切り|秋しゃぶ|感謝祭|感謝デー|肉の日|肉祭|牛タン|牛たん|鴨しゃぶ|ポルチーニ|コムタン|海鮮チゲ|特選ジャンボ|ニンニク|麻辣湯|マーラータン|大海鮮/i;
export const NON_FOOD=/アンケート|Q\d|食育|啓発|採用|求人|抽選|スピードくじ|山分け|プレゼント|フォロー|リポスト|SNS|グッズ|福袋|テイクアウト|持ち帰り|d払い|PayPay|映画|プリキュア|学生専用|学生限定|学生グループ|学生応援|学割|キッズ|改装|オープン|休業|営業時間|価格改定|ドリンク飲み放題|飲み放題のみ/i;
export const ENDED=/【終了|※\s*終了|終了しました|終了いたしました|販売を終了|販売終了いたしました|キャンペーンは終了/;
const pressHost=host=>host==='prtimes.jp'||host==='prtimes.com';
export function allowedSourceHost(brand,url){
  const host=new URL(url).hostname;
  return brand.sources.some(s=>{
    const sourceHost=new URL(s.url).hostname;
    return sourceHost===host||pressHost(sourceHost)&&pressHost(host);
  });
}
export function canonicalPressUrl(value){
  const u=new URL(value);
  if(pressHost(u.hostname)&&/^\/main\/html\/rd\/p\/\d+\.\d+\.html\/?$/.test(u.pathname)){
    u.hostname='prtimes.jp';u.pathname=u.pathname.replace(/\/$/,'');u.search='';u.hash='';
  }
  return u.href;
}
export function allowedDetail(brand,url){
  const u=new URL(url);
  if(!allowedSourceHost(brand,url)||/[.](pdf|jpg|png|webp|css|js)$/i.test(u.pathname))return false;
  if(pressHost(u.hostname)){
    // The same operator issues releases for several brands; admit only its explicitly reviewed campaign URLs per brand.
    if(['yakiniku-king','yuzuan'].includes(brand.brandId))return /^\/main\/html\/rd\/p\/\d+\.000044964\.html\/?$/.test(u.pathname)&&brand.sources.some(s=>s.type==='campaign_detail'&&pressHost(new URL(s.url).hostname)&&canonicalPressUrl(s.url)===canonicalPressUrl(url));
    if(['amiyakitei','amiyakitei-plus'].includes(brand.brandId))return /^\/main\/html\/rd\/p\/\d+\.000130952\.html\/?$/.test(u.pathname);
    if(['onyasai','gyukaku'].includes(brand.brandId))return /^\/main\/html\/rd\/p\/\d+\.000018604\.html\/?$/.test(u.pathname);
    if(brand.brandId==='syabuyo')return /^\/main\/html\/rd\/p\/\d+\.000017486\.html\/?$/.test(u.pathname);
    if(brand.brandId==='washoku-sato')return /^\/main\/html\/rd\/p\/\d+\.000122416\.html\/?$/.test(u.pathname);
    return false;
  }
  return !!PROFILE[brand.brandId]?.paths.test(u.pathname);
}
function meta(doc,key){return all(doc,'meta').find(n=>n.attrs.property===key||n.attrs.name===key)?.attrs.content||'';}
export function extractPage(brand,html,url,anchor=''){
  const doc=parseHtml(html),profile=PROFILE[brand.brandId]||{};
  let scope=one(doc,profile.scope||'main,article')||one(doc,'body')||doc;
  // Never include the Sakai sidebar / neighboring posts or the Sato logo article.
  let body=brand.brandId==='nikusho-sakai'?(one(doc,'.p-entry__body')||scope):scope;
  if(brand.brandId==='jukusei-ichiban'){
    const wrappers=all(doc,'.menuFair_wrap');
    const listings=wrappers.length?wrappers.flatMap(n=>all(n,'dl')):all(scope,'dl');
    // A new advance notice can appear before the already-running fair. Prefer a current food fair, not the first notice.
    scope=listings.find(n=>{const label=text(one(n,'h3,h2'));return FOOD_TITLE.test(label)&&/開催中|販売中|提供中/.test(label)&&!ENDED.test(label);})||listings[0]||scope;
    body=scope;
  }
  const heading=one(scope,profile.head||'h1');
  const possibilities=[text(heading),meta(doc,'og:title'),text(one(doc,'title')),anchor];
  let title=possibilities.find(t=>t&&FOOD_TITLE.test(t)&&!/^メニュー|^お知らせ|^【公式】/.test(t))||anchor||possibilities.find(Boolean)||'';
  if(brand.brandId==='onyasai'&&anchor&&FOOD_TITLE.test(anchor))title=anchor;
  if(brand.brandId==='amiyakitei'&&url.includes('atsugirifes'))title='厚切りフェス';
  title=title.replace(/\s*[|｜].*$/,'').replace(/^20\d{2}[./-]\d{1,2}[./-]\d{1,2}\s*/,'').replace(/焼肉きんぐ\s*/g,'').trim();
  title=title.replace(/^(.{3,}?)\s+\1$/,'$1');
  let bodyText=text(body), scopedHtml=markup(body);
  if(brand.brandId==='syabuyo')bodyText=bodyText.split('ドリンクバー付！')[0];
  const time=all(scope,'time').find(n=>n.attrs.datetime)?.attrs.datetime;
  const dateNode=one(scope,'.detail_day,.date,.news_date,.p-entry__date,.wp-block-post-date')||one(doc,'.p-entry__date');
  const dateText=text(dateNode)||text(scope).slice(0,180);
  const m=dateText.match(/(20\d{2})[年./-]\s*(\d{1,2})[月./-]\s*(\d{1,2})/);
  let publishedDate=(time||meta(doc,'article:published_time')).slice(0,10)|| (m?iso(+m[1],+m[2],+m[3]):null);
  if(publishedDate&&!validDate(publishedDate))publishedDate=null;
  const actualImages=all(doc,'img,source').map(n=>httpUrl(n.attrs['data-src']||n.attrs.src||n.attrs.srcset?.split(/[ ,]/)[0],url)).filter(Boolean);
  const scopedImages=all(body,'img,source').map(n=>httpUrl(n.attrs['data-src']||n.attrs.src||n.attrs.srcset?.split(/[ ,]/)[0],url)).filter(Boolean);
  return {title,bodyText,scopedHtml,doc,scope,publishedDate,actualImages,scopedImages,hash:crypto.createHash('sha256').update(bodyText+'\n'+all(body,'img,source').map(n=>n.attrs['data-src']||n.attrs.src||n.attrs.srcset||'').join('\n')).digest('hex')};
}
export function validDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'')&&!Number.isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;}
export function iso(y,m,d){const v=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;return validDate(v)?v:null;}
export function parsePeriod(s,year){
  s=String(s).normalize('NFKC').replace(/\s+/g,'');
  // A full date or month/day. Year is never guessed from the runtime clock.
  const re=/(?:(20\d{2})[年/.-])?(\d{1,2})[月/](\d{1,2})日?(?:\([^)]{1,5}\))?/g;
  const ms=[...s.matchAll(re)];if(!ms.length)return null;
  const a=ms[0];const y=+(a[1]||year||0);if(!y)return null;
  const startDate=iso(y,+a[2],+a[3]);if(!startDate)return null;
  const tail=s.slice(a.index+a[0].length);let endDate=null;
  const second=ms[1];
  if(second&&/^(?:より|から)?[～〜~\-－—]/.test(tail)) {
    const between=s.slice(a.index+a[0].length,second.index);
    if(between.length<25)endDate=iso(+(second[1]||y+(+second[2]<+a[2]?1:0)),+second[2],+second[3]);
  }
  if(!endDate){const same=tail.match(/^(?:より|から)?[～〜~\-－—](\d{1,2})日/);if(same)endDate=iso(y,+a[2],+same[1]);}
  return{startDate,endDate,endDateText:/なくなり次第|無くなり次第/.test(s)?'なくなり次第終了':null};
}
export function datesFor(page,url){
  const urlYear=new URL(url).pathname.match(/\/(20\d{2})(?:\/|\d{2}_)/)?.[1];
  const year=+(urlYear||page.publishedDate?.slice(0,4)||0)||null;
  const t=page.bodyText;
  const labelled=t.match(/(?:販売期間|開催期間|実施期間|提供期間|対象期間|キャンペーン期間|販売開始日)[:：\s】]*([\s\S]{0,180})/);
  const labelPeriod=labelled?parsePeriod(labelled[1],year):null;
  const titlePeriod=parsePeriod(page.title,year);
  // Explicit full-year period in LP text beats a publication date/anniversary in the title.
  const full=t.match(/20\d{2}年\s*\d{1,2}月\s*\d{1,2}日[^0-9]{0,18}[～〜~\-][\s\S]{0,45}/);
  const fullPeriod=full?parsePeriod(full[0],year):null;
  return labelPeriod||fullPeriod||titlePeriod||{startDate:null,endDate:null,endDateText:/なくなり次第終了|無くなり次第終了/.test(t)?'なくなり次第終了':null};
}
export function selectImage(page,url,title){
  const bad=/(?:logo|icon|btn_|button|qrcode|qr_|coupon|クーポン|title-|abstract-title|background|bg[_.-]|arrow|footer|header|app_|sign|ttl|term\.)/i;
  const candidates=imageCandidatesFromHtml(page.scopedHtml,url,{title}).filter(c=>/\.(?:jpe?g|png|webp)(?:\?|#|$)/i.test(c.url)&&!bad.test(c.url));
  const best=candidates.sort((a,b)=>b.score-a.score)[0];
  return best&&best.score>=10?httpUrl(best.url,url):null;
}
export function discoverLinks(brand,html,url){
  const doc=parseHtml(html),amiyakiGroup=['amiyakitei','amiyakitei-plus'].includes(brand.brandId),externalAmiyakiIndex=amiyakiGroup&&pressHost(new URL(url).hostname);
  let found=links(doc,url).filter(x=>allowedDetail(brand,x.url)).filter(x=>!externalAmiyakiIndex||/あみやき亭/i.test(x.title||'')).map(x=>({url:x.url,title:x.title,sourceUrl:url}));
  if(amiyakiGroup)found=found.filter(x=>{
    const title=x.title||'';
    if(!title)return brand.brandId==='amiyakitei';
    return brand.brandId==='amiyakitei-plus'?/Plus|プラス/i.test(title):!/Plus|プラス/i.test(title);
  });
  // Ameba's entry-list HTML can expose article URLs outside the simplified anchor tree.
  // Recover those first-party article URLs directly without widening other brand scopes.
  if(brand.brandId==='roan'){
    const seen=new Set(found.map(x=>x.url));
    for(const m of html.matchAll(/(?:https?:\/\/ameblo\.jp)?\/0141roan\/entry-\d+\.html(?:\?[^"'<> ]*)?/g)){
      const raw=httpUrl(m[0],url);if(!raw)continue;
      const u=new URL(raw);u.search='';u.hash='';const clean=u.href;
      if(!seen.has(clean)&&allowedDetail(brand,clean)){seen.add(clean);found.push({url:clean,title:'',sourceUrl:url});}
    }
  }
  return found;
}
export function dedupCampaigns(rows){
  const out=[],keys=new Map();
  for(const c of resolveAnnouncements(rows)){
    const title=c.title.normalize('NFKC').replace(/[\s「」『』【】!！。、]/g,'');
    const key=c.brandId+'|'+(c.campaignKey||c.officialUrl);
    // Never merge different offers merely because their dates/ingredients overlap.
    const semantic=c.brandId+'|'+title+'|'+(c.startDate||'')+'|'+(c.endDate||'');
    const at=keys.get(key)??keys.get(semantic);
    if(at===undefined){keys.set(key,out.length);keys.set(semantic,out.length);out.push({...c,secondarySources:c.secondarySources||[]});}
    else if(c.officialUrl!==out[at].officialUrl)out[at].secondarySources.push({url:c.officialUrl,title:c.title,type:c.sourceType});
  }return out;
}
