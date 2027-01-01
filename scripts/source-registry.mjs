// Supplemental official URLs are retained from the concurrent rollout.
// Factual overrides live only in reviewed-campaigns.json with a content-hash guard.
export const SOURCES = [
  { brandId:'yakiniku-king', name:'焼肉きんぐ', category:'yakiniku', priority:1, sources:[
    { type:'news_index', url:'https://www.yakiniku-king.jp/news/', primary:true },
    { type:'seasonal_index', url:'https://www.yakiniku-king.jp/menu_all/season', primary:true },
    { type:'current_menu', url:'https://www.yakiniku-king.jp/menu_all/season/2611_hokkaidofair/', campaignTitle:'北海道フェア', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001566.000044964.html', campaignTitle:'北海道フェア', primary:false }
  ]},
  { brandId:'gyukaku', name:'牛角', category:'yakiniku', priority:2, sources:[
    { type:'brand_top', url:'https://www.gyukaku.ne.jp/', primary:true },
    { type:'news_index', url:'https://www.gyukaku.ne.jp/news/', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000706.000018604.html', campaignTitle:'極上四種盛り アプリ会員限定価格', primary:false }
  ]},
  { brandId:'syabuyo', name:'しゃぶ葉', category:'shabu', priority:3, sources:[
    { type:'brand_top', url:'https://www.skylark.co.jp/syabuyo/', primary:true },
    { type:'seasonal_index', url:'https://www.skylark.co.jp/syabuyo/menu/', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000761.000017486.html', campaignTitle:'生本ずわい蟹＆黒毛和牛 食べ放題', primary:false },
    { type:'campaign_detail', url:'https://www.skylark.co.jp/syabuyo/menu/fair_dec2/', campaignTitle:'数量限定 いわて牛肩ロース', primary:false },
    { type:'campaign_detail', url:'https://www.skylark.co.jp/syabuyo/menu/fair_nov/', campaignTitle:'ラムしゃぶ麻辣湯フェア', primary:false }
  ]},
  { brandId:'yuzuan', name:'ゆず庵', category:'shabu', priority:4, sources:[
    { type:'news_index', url:'https://www.shabu-yuzuan.jp/news/', primary:true },
    { type:'campaign_detail', url:'https://www.shabu-yuzuan.jp/news/7600/', campaignTitle:'冬期間限定メニュー', primary:false },
    { type:'campaign_detail', url:'https://www.shabu-yuzuan.jp/news/7603/', campaignTitle:'本ずわいがに かにしゃぶ・有頭海老しゃぶ', primary:false },
    { type:'current_menu', url:'https://www.shabu-yuzuan.jp/campaign/sushispot/', campaignTitle:'ごほうび寿司 帆立握り', primary:false },
    { type:'current_menu', url:'https://www.shabu-yuzuan.jp/campaign/boushinnen/', campaignTitle:'忘新年会食べ飲み放題プラン', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001549.000044964.html', campaignTitle:'冬期間限定メニュー', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001562.000044964.html', campaignTitle:'本ずわいがに かにしゃぶ・有頭海老しゃぶ', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001621.000044964.html', campaignTitle:'ごほうび寿司 帆立握り', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001573.000044964.html', campaignTitle:'忘新年会食べ飲み放題プラン', primary:false }
  ]},
  { brandId:'washoku-sato', name:'和食さと', category:'shabu', priority:5, sources:[
    { type:'brand_news', url:'https://www.sato-res.com/blogs/news/tagged/campaign', primary:true },
    { type:'year_index', url:'https://sato-res.com/news/2026/', primary:false },
    { type:'brand_top', url:'https://www.sato-res.com/pages/sato', primary:false },
    { type:'seasonal_index', url:'https://www.sato-res.com/pages/sato-menu', primary:true },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001102.000122416.html', campaignTitle:'かに食べ放題', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001045.000122416.html', campaignTitle:'北海道フェア 和食御膳', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000001046.000122416.html', campaignTitle:'北海道逸品食べ放題', primary:false }
  ]},
  { brandId:'amiyakitei', name:'あみやき亭', category:'yakiniku', priority:6, sources:[
    { type:'brand_top', url:'https://amiyakitei.jp/', primary:true },
    { type:'topics_index', url:'https://amiyakitei.jp/topics/', primary:false },
    { type:'seasonal_index', url:'https://6w2js.hp.peraichi.com/', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000404.000130952.html', campaignTitle:'和牛と馬肉の饗宴コース', primary:false },
    { type:'company_press_index', url:'https://prtimes.jp/topics/keywords/%E3%81%82%E3%81%BF%E3%82%84%E3%81%8D%E4%BA%AD', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000402.000130952.html', campaignTitle:'17店舗限定 平日半額祭', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000398.000130952.html', campaignTitle:'九州うまかもんフェア', primary:false }
  ]},
  { brandId:'amiyakitei-plus', name:'あみやき亭Plus', category:'yakiniku', priority:7, sources:[
    { type:'brand_top', url:'https://amiyakitei.jp/plus_toyohashikitayama/shopinfo/', primary:true },
    { type:'seasonal_index', url:'https://6l4gz.hp.peraichi.com/', primary:false },
    { type:'brand_top', url:'https://amiyakitei.jp/plus_toyohashikitayama/', primary:false },
    { type:'news_index', url:'https://shop.amiyakitei.co.jp/detail/a049/', primary:false },
    { type:'topics_index', url:'https://amiyakitei.jp/topics/', primary:false },
    { type:'company_press_index', url:'https://prtimes.jp/topics/keywords/%E3%81%82%E3%81%BF%E3%82%84%E3%81%8D%E4%BA%AD', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000386.000130952.html', campaignTitle:'あみやき亭Plus 韓国フェア', primary:false }
  ]},
  { brandId:'onyasai', name:'しゃぶしゃぶ温野菜', category:'shabu', priority:8, sources:[
    { type:'brand_top', url:'https://www.onyasai.com/', primary:true },
    { type:'news_index', url:'https://www.onyasai.com/news/index.php?year=2026', primary:false },
    { type:'campaign_detail', url:'https://www.onyasai.com/lp/202607_korea/', campaignTitle:'夏のごちそう韓国鍋 海鮮チゲ鍋・コムタン鍋', primary:false },
    { type:'campaign_detail', url:'https://www.onyasai.com/lp/202609_kamoshabu_porcini/', campaignTitle:'秋しゃぶ 豆乳ポルチーニしゃぶしゃぶ・鴨しゃぶ', primary:false },
    { type:'campaign_detail', url:'https://prtimes.jp/main/html/rd/p/000000689.000018604.html', campaignTitle:'鴨しゃぶ 鍋飲みセット', primary:false }
  ]},
  { brandId:'roan', name:'露菴', category:'buffet', priority:9, sources:[
    { type:'official_blog', url:'https://ameblo.jp/0141roan/entrylist.html', primary:true },
    { type:'official_blog', url:'https://ameblo.jp/0141roan/', primary:true },
    { type:'reference_detail', url:'https://ameblo.jp/0141roan/entry-12977830217.html', primary:false },
    { type:'campaign_detail', url:'https://ameblo.jp/0141roan/entry-12975623389.html', campaignTitle:'2026年シルバーウィーク営業について', primary:false },
    { type:'campaign_detail', url:'https://ameblo.jp/0141roan/entry-12970963402.html', campaignTitle:'麻辣湯食べ放題 全時間帯で提供中！', primary:false },
    { type:'campaign_detail', url:'https://ameblo.jp/0141roan/entry-12987176180.html', campaignTitle:'大海鮮フェア開催中｜かに食べ放題・12月の新メニュー', primary:false },
    { type:'brand_top', url:'https://www.good-promise.co.jp/roan/', primary:false },
    { type:'reference_detail', url:'https://www.good-promise.co.jp/roan/price02/', primary:false }
  ]},
  { brandId:'kalubi-taisho', name:'カルビ大将', category:'yakiniku', priority:10, sources:[
    { type:'campaign_index', url:'https://www.kalubi-taisho.com/campaign/', primary:true },
    { type:'campaign_detail', url:'https://www.kalubi-taisho.com/campaign/4662/', campaignTitle:'東海3県 アプリ会員限定 食べ放題カジュアルコース', primary:false },
    { type:'reference_detail', url:'https://www.kalubi-taisho.com/campaign/4605/', primary:false }
  ]},
  { brandId:'stamina-taro', name:'すたみな太郎', category:'buffet', priority:11, sources:[
    { type:'brand_top', url:'https://staminataro.jp/', primary:true },
    { type:'year_index', url:'https://staminataro.jp/2026/', primary:false },
    { type:'campaign_detail', url:'https://staminataro.jp/2026/11/19/iinikunohi2026/', campaignTitle:'いい肉の日キャンペーン 小学生半額', primary:false }
  ]},
  { brandId:'asakuma', name:'ステーキのあさくま', category:'steak', priority:12, sources:[
    { type:'brand_top', url:'https://www.asakuma.co.jp/', primary:true },
    { type:'reference_detail', url:'https://www.asakuma.co.jp/fair_house-steak.html', primary:false },
    { type:'campaign_detail', url:'https://www.asakuma.co.jp/fair_gakusei-hamburg.html', campaignTitle:'学生ハンバーグフェア', primary:false }
  ]},
  { brandId:'nikusho-sakai', name:'肉匠坂井', category:'yakiniku', priority:13, sources:[
    { type:'news_index', url:'https://www.yakiniku.jp/nikushou_sakai/news/', primary:true },
    { type:'brand_top', url:'https://www.yakiniku.jp/nikushou_sakai/', primary:false }
  ]},
  { brandId:'jukusei-ichiban', name:'熟成焼肉いちばん', category:'yakiniku', priority:14, sources:[
    { type:'current_menu', url:'https://www.jukusei-ichiban.jp/jp/menu/cat5.html', primary:true },
    { type:'news_index', url:'https://www.jukusei-ichiban.jp/jp/news/2026.html', primary:false }
  ]},
  { brandId:'anrakutei', name:'安楽亭', category:'yakiniku', priority:15, sources:[
    { type:'fair_index', url:'https://anrakutei.jp/fair/', primary:true },
    { type:'reference_detail', url:'https://anrakutei.jp/fair/290yenthanks/', primary:false }
  ]}
];

export const INCLUDE_KEYWORDS = [
  'フェア','フェス','期間限定','食べ放題','限定','キャンペーン','新メニュー','コラボ','半額','OFF','割引','お値打ち','ナイト割','牛たん','牛タン','黒毛和牛','かに','カニ','蟹','海鮮','韓国','台湾','北海道','九州','デザート','飲み放題','価格改定','感謝祭','ニンニク','ポルチーニ','鴨しゃぶ'
];

export const EXCLUDE_KEYWORDS = [
  '採用','求人','IR','募金','CM公開','店舗オープン','営業時間変更','設備工事'
];
