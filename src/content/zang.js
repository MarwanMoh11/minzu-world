// region-zang (W2): every visible string of the 藏族 region (zh / pinyin with tone marks / MSA Arabic, no trailing period).
// Facts from research/zang/*.json (fact_source URLs in `src`). Cards marked UNSOURCED in a comment keep to general, safe wording.
// The 碉房 card keeps the key `home` (core opens `<id>.home` from the far proxy and the shot scripts).

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  home: {
    zh: '碉房', py: 'diāofáng', ar: 'البيت الحجري التبتي',
    szh: '碉房用石头建，墙厚又保暖。', spy: 'Diāofáng yòng shítou jiàn, qiáng hòu yòu bǎonuǎn.',
    sar: 'يُبنى البيت التبتي من الحجر، وجدرانه السميكة تحفظ الدفء',
    theme: 'home', src: 'https://zh.wikipedia.org/wiki/%E7%A2%89%E6%88%BF',
  },
  zanba: {
    zh: '糌粑配酥油茶', py: 'zānba pèi sūyóuchá', ar: 'التسامبا مع شاي الزبدة',
    szh: '糌粑是炒青稞面，是藏族主食。', spy: 'Zānba shì chǎo qīngkē miàn, shì Zàngzú zhǔshí.',
    sar: 'التسامبا دقيق شعير محمّص، وهو الطعام الأساسي للتبتيين',
    theme: 'food', src: 'https://zh.wikipedia.org/wiki/%E7%B3%8C%E7%B2%91',
  },
  zangpao: {
    zh: '藏袍', py: 'zàngpáo', ar: 'الرداء التبتي (تشوبا)',
    szh: '热的时候，可以脱下一只袖子。', spy: 'Rè de shíhou, kěyǐ tuō xià yì zhī xiùzi.',
    sar: 'عندما يشتد الحر يمكن إخراج ذراع واحدة من الكمّ',
    theme: 'clothing', src: 'https://zh.wikipedia.org/wiki/%E8%97%8F%E8%A2%8D',
  },
  guozhuang: {
    zh: '锅庄舞与扎木聂', py: 'guōzhuāng wǔ yǔ zhāmùniè', ar: 'رقصة الدائرة وعود الدرامين',
    szh: '锅庄先慢后快，越跳越热闹。', spy: 'Guōzhuāng xiān màn hòu kuài, yuè tiào yuè rènao.',
    sar: 'تبدأ موسيقى الرقصة بطيئة ثم تتسارع حتى تبلغ ذروتها',
    theme: 'music', src: 'https://zh.wikipedia.org/wiki/%E9%94%85%E5%BA%84%E8%88%9E',
  },
  losar: {
    zh: '藏历新年', py: 'Zànglì xīnnián', ar: 'رأس السنة التبتية (لوسار)',
    szh: '摆上切玛五谷斗，祝来年丰收。', spy: 'Bǎi shang qiēmǎ wǔgǔ dǒu, zhù láinián fēngshōu.',
    sar: 'يوضع صندوق التشيما المملوء بالحبوب تمنّيًا لحصاد وفير في العام الجديد',
    theme: 'festival', src: 'https://zh.wikipedia.org/wiki/%E8%97%8F%E5%8E%86%E6%96%B0%E5%B9%B4',
  },
  yajia: {
    zh: '押加', py: 'yājiā', ar: 'شدّ الحبل التبتي (ياجيا)',
    szh: '押加像拔河，绳子套在脖子上。', spy: 'Yājiā xiàng báhé, shéngzi tào zài bózi shang.',
    sar: 'تشبه لعبة ياجيا شدّ الحبل، لكن الحبل يُلفّ حول العنق',
    theme: 'sport', src: 'https://zh.wikipedia.org/wiki/%E6%8A%BC%E5%8A%A0',
  },
  monastery: { // from research home/landscape notes (white blocks, maroon band, gold roofs); kept generic and unnamed
    zh: '白色寺院', py: 'báisè sìyuàn', ar: 'الدير الأبيض',
    szh: '寺院依山而建，白墙上有深红色墙带和金顶。', spy: 'Sìyuàn yī shān ér jiàn, bái qiáng shang yǒu shēnhóngsè qiángdài hé jīn dǐng.',
    sar: 'يرتقي الدير سفح التل، وفوق جدرانه البيضاء شريط أحمر داكن وأسطح ذهبية',
    src: 'https://zh.wikipedia.org/wiki/%E7%A2%89%E6%88%BF',
  },
  baita: { // shape from research landscape notes (Chorten)
    zh: '白塔', py: 'báitǎ', ar: 'البرج الأبيض (ستوبا)',
    szh: '白塔下面是方形塔座，上面是圆圆的塔身和尖顶。', spy: 'Báitǎ xiàmiàn shì fāngxíng tǎzuò, shàngmiàn shì yuányuán de tǎshēn hé jiāndǐng.',
    sar: 'للبرج الأبيض قاعدة مربعة، فوقها جسم مستدير وقمة مدببة',
    src: 'https://en.wikipedia.org/wiki/Chorten',
  },
  jingfan: { // colours + order from research landscape notes (Prayer flag)
    zh: '经幡', py: 'jīngfān', ar: 'الرايات الملوّنة',
    szh: '经幡有蓝、白、红、绿、黄五种颜色。', spy: 'Jīngfān yǒu lán, bái, hóng, lǜ, huáng wǔ zhǒng yánsè.',
    sar: 'لهذه الرايات خمسة ألوان: الأزرق والأبيض والأحمر والأخضر والأصفر',
    src: 'https://en.wikipedia.org/wiki/Prayer_flag',
  },
  yak: {
    zh: '牦牛', py: 'máoniú', ar: 'الياك',
    szh: '牦牛是高原之舟，藏族的好朋友。', spy: 'Máoniú shì gāoyuán zhī zhōu, Zàngzú de hǎo péngyou.',
    sar: 'الياك «سفينة الهضبة» ورفيق التبتيين الوفيّ',
    src: 'https://zh.wikipedia.org/wiki/%E7%89%A6%E7%89%9B',
  },
  mani: { // research landscape notes list mani-stone cairns as a landscape element; wording kept to that
    zh: '玛尼堆', py: 'mǎníduī', ar: 'كومة حجارة الماني',
    szh: '高原上常能看到石头堆成的玛尼堆。', spy: 'Gāoyuán shang cháng néng kàndào shítou duīchéng de mǎníduī.',
    sar: 'تنتشر على الهضبة أكوام من الحجارة تُعرف بأكوام الماني',
  },
  khata: {
    zh: '哈达', py: 'hǎdá', ar: 'وشاح الخاتا',
    szh: '献哈达表示尊敬和祝福。', spy: 'Xiàn hǎdá biǎoshì zūnjìng hé zhùfú.',
    sar: 'يُقدَّم وشاح الخاتا تعبيرًا عن الاحترام والتمنيات الطيبة',
    src: 'https://zh.wikipedia.org/wiki/%E5%93%88%E8%BE%BE',
  },
  tent: { // research landscape notes: "yak herd + black or white nomad tents" (yak-hair detail dropped: not in research)
    zh: '牧民帐篷', py: 'mùmín zhàngpeng', ar: 'خيمة الرعاة',
    szh: '牧民放牦牛，住黑色或白色的帐篷。', spy: 'Mùmín fàng máoniú, zhù hēisè huò báisè de zhàngpeng.',
    sar: 'يرعى الرعاة قطعان الياك ويسكنون خيامًا سوداء أو بيضاء',
  },
  lake: {
    zh: '高原湖泊', py: 'gāoyuán húpō', ar: 'بحيرة الهضبة',
    szh: '高原上有雪山、湖泊和白塔。', spy: 'Gāoyuán shang yǒu xuěshān, húpō hé báitǎ.',
    sar: 'على الهضبة جبال مكسوّة بالثلوج وبحيرات وأبراج بيضاء',
    src: 'https://zh.wikipedia.org/wiki/%E8%A5%BF%E8%97%8F%E8%87%AA%E6%B2%BB%E5%8C%BA',
  },
};

/** Compare mini-cards (all six themes) — research/zang/world.json `compare`. */
export const COMPARE = {
  home: { zh: '石头碉房，平顶厚墙。', py: 'Shítou diāofáng, píngdǐng hòu qiáng.', ar: 'بيت حجري بسقف مسطّح وجدران سميكة', card: 'home' },
  food: { zh: '糌粑配酥油茶。', py: 'Zānba pèi sūyóuchá.', ar: 'التسامبا مع شاي الزبدة', card: 'zanba' },
  clothing: { zh: '长袖藏袍，系腰带。', py: 'Cháng xiù zàngpáo, jì yāodài.', ar: 'رداء التشوبا الطويل الأكمام مع الحزام', card: 'zangpao' },
  music: { zh: '锅庄歌舞，长号低鸣。', py: 'Guōzhuāng gēwǔ, chánghào dī míng.', ar: 'أغاني رقصة الدائرة وصوت الأبواق الطويلة العميق', card: 'guozhuang' },
  festival: { zh: '藏历新年，扎西德勒！', py: 'Zànglì xīnnián, zhāxī délè!', ar: 'رأس السنة التبتية: تاشي ديليك', card: 'losar' },
  sport: { zh: '押加和赛马。', py: 'Yājiā hé sàimǎ.', ar: 'شدّ الحبل بالعنق وسباق الخيل', card: 'yajia' },
};

/** Traveller greeting (PLAN §15.2) — research greeting (verified zh + en wiki). */
export const GREETING = { zh: '扎西德勒', py: 'zhāxī délè', ar: 'تَاشِي دِيلِيك', arMeaning: 'بالخير والبركة والحظ السعيد', gesture: 'khata' };

export const TRAVELLER = { food: { key: 'tsampa', zh: '糌粑团', py: 'zānba tuán', ar: 'كرة التسامبا' } };

/** Ceremony banner second line. */
export const TROUPE = { zh: '锅庄舞', py: 'guōzhuāng wǔ', ar: 'رقصة الدائرة التبتية (غوجوانغ)' };
