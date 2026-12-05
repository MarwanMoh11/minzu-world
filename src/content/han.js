// region-han content (W2). Every visible string of the Han region lives here (zh / pinyin with tone marks / MSA Arabic,
// no trailing period in Arabic). Facts from research/han/*.json (fact_source kept in `src`, never shown).
// Cards marked UNSOURCED below carry only general, safe statements (listed in the region-han report).

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  home: {
    zh: '四合院', py: 'sìhéyuàn', ar: 'البيت ذو الفناء (سيخه يوان)',
    szh: '北房是正房，院子在中间。', spy: 'Běifáng shì zhèngfáng, yuànzi zài zhōngjiān.',
    sar: 'الغرفة الشمالية هي البيت الرئيسي، والفناء في الوسط',
    theme: 'home', src: 'https://zh.wikipedia.org/wiki/%E5%9B%9B%E5%90%88%E9%99%A2',
  },
  jiaozi: {
    zh: '饺子', py: 'jiǎozi', ar: 'الجياوزي (فطائر الزلابية الصينية)',
    szh: '北方人过年爱吃饺子。', spy: 'Běifāngrén guònián ài chī jiǎozi.',
    sar: 'يحب أهل شمال الصين أكل الجياوزي في رأس السنة',
    theme: 'food', src: 'https://en.wikipedia.org/wiki/Jiaozi',
  },
  tanghulu: {
    zh: '糖葫芦', py: 'tánghúlu', ar: 'التانغهولو (فاكهة مسكّرة على عود)',
    szh: '山楂裹上糖，串在竹签上。', spy: 'Shānzhā guǒ shàng táng, chuàn zài zhúqiān shang.',
    sar: 'ثمار الزعرور الصيني مغطاة بالسكر ومنظومة على عود من الخيزران',
    src: 'https://en.wikipedia.org/wiki/Tanghulu',
  },
  hanfu: {
    zh: '汉服', py: 'Hànfú', ar: 'الزي الهاني التقليدي (هانفو)',
    szh: '男子穿宽袖长袍，女子穿襦裙。', spy: 'Nánzǐ chuān kuān xiù chángpáo, nǚzǐ chuān rúqún.',
    sar: 'يرتدي الرجل رداءً طويلًا واسع الأكمام، وترتدي المرأة سترة قصيرة مع تنورة طويلة',
    theme: 'clothing', src: 'https://en.wikipedia.org/wiki/Hanfu',
  },
  luogu: {
    zh: '锣鼓与唢呐', py: 'luógǔ yǔ suǒnà', ar: 'الطبول والصنوج ومزمار السونا',
    szh: '舞狮配合锣鼓的节奏。', spy: 'Wǔ shī pèihé luógǔ de jiézòu.',
    sar: 'ترقص الأسود على إيقاع الطبول والصنوج، ويعلو فوقها صوت مزمار السونا',
    theme: 'music', src: 'https://zh.wikipedia.org/wiki/%E8%88%9E%E7%8B%AE',
  },
  chunjie: {
    zh: '春节', py: 'Chūn Jié', ar: 'عيد الربيع (رأس السنة الصينية)',
    szh: '春节是中国人最重要的节日。', spy: 'Chūn Jié shì Zhōngguórén zuì zhòngyào de jiérì.',
    sar: 'عيد الربيع أهم الأعياد عند الصينيين',
    theme: 'festival', src: 'https://zh.wikipedia.org/wiki/%E6%98%A5%E8%8A%82',
  },
  chunlian: {
    zh: '贴春联', py: 'tiē chūnlián', ar: 'لصق أبيات الربيع (تشونليان)',
    szh: '门上贴红纸对联，祝福新年。', spy: 'Mén shang tiē hóngzhǐ duìlián, zhùfú xīnnián.',
    sar: 'تُلصق على الأبواب أبيات مكتوبة بالخط الجميل على ورق أحمر للتهنئة بالعام الجديد',
    src: 'https://zh.wikipedia.org/wiki/%E6%98%A5%E8%81%94',
  },
  wushi: {
    zh: '舞龙舞狮', py: 'wǔ lóng wǔ shī', ar: 'رقصة التنين ورقصة الأسد',
    szh: '锣鼓声中，龙狮起舞。', spy: 'Luógǔ shēng zhōng, lóng shī qǐ wǔ.',
    sar: 'على إيقاع الطبول والصنوج يرقص التنين والأسد طلبًا للخير والبركة',
    src: 'https://zh.wikipedia.org/wiki/%E8%88%9E%E7%8B%AE',
  },
  taiji: {
    zh: '太极拳', py: 'tàijíquán', ar: 'التاي تشي',
    szh: '太极拳动作又慢又柔。', spy: 'Tàijíquán dòngzuò yòu màn yòu róu.',
    sar: 'حركات التاي تشي بطيئة ولينة، وقد أدرجتها اليونسكو في قائمة التراث عام 2020',
    theme: 'sport', src: 'https://zh.wikipedia.org/wiki/%E5%A4%AA%E6%9E%81%E6%8B%B3',
  },
  shuixiang: {
    zh: '江南水乡', py: 'Jiāngnán shuǐxiāng', ar: 'بلدات جيانغنان المائية',
    szh: '水乡小镇，河多，桥多。', spy: 'Shuǐxiāng xiǎozhèn, hé duō, qiáo duō.',
    sar: 'بلدات تشقّها القنوات وتصل ضفافها جسور حجرية مقوّسة',
    src: 'https://en.wikipedia.org/wiki/Zhouzhuang',
  },
  // research landscape notes (stone arch bridges whose reflection makes a full circle)
  bridge: {
    zh: '石拱桥', py: 'shí gǒngqiáo', ar: 'الجسر الحجري المقوّس',
    szh: '半圆的桥洞和倒影合成一个圆。', spy: 'Bànyuán de qiáodòng hé dàoyǐng héchéng yí gè yuán.',
    sar: 'قوس الجسر نصف دائري، ومع انعكاسه في الماء يكتمل الشكل دائرةً',
    src: 'https://en.wikipedia.org/wiki/Zhouzhuang',
  },
  // research landscape notes: wooden boats with a sculling boatman and black-awning boats
  boat: {
    zh: '乌篷船', py: 'wūpéngchuán', ar: 'القارب ذو المظلة السوداء',
    szh: '船夫摇橹，小船在河里慢慢走。', spy: 'Chuánfū yáo lǔ, xiǎo chuán zài hé li mànmàn zǒu.',
    sar: 'يحرّك المجدّف القارب بمجداف واحد، فينساب ببطء في القناة',
    src: 'https://en.wikipedia.org/wiki/Zhouzhuang',
  },
  // research landscape notes: 5–7-storey octagonal pagoda at the edge of the water town
  pagoda: {
    zh: '塔', py: 'tǎ', ar: 'الباغودا (البرج متعدد الطبقات)',
    szh: '八角形的塔，一层一层往上收。', spy: 'Bājiǎoxíng de tǎ, yì céng yì céng wǎng shàng shōu.',
    sar: 'برج مثمّن الأضلاع تضيق طبقاته كلما ارتفع',
    src: 'https://en.wikipedia.org/wiki/Zhouzhuang',
  },
  lantern: {
    zh: '红灯笼', py: 'hóng dēnglong', ar: 'الفوانيس الحمراء',
    szh: '元宵节看花灯，吃汤圆。', spy: 'Yuánxiāo Jié kàn huādēng, chī tāngyuán.',
    sar: 'في عيد الفوانيس يشاهد الناس الفوانيس الملوّنة ويأكلون كرات الأرز الحلوة',
    src: 'https://en.wikipedia.org/wiki/Lantern_Festival',
  },
  // research landscape notes: rice paddies outside the town (general statement)
  paddy: {
    zh: '稻田', py: 'dàotián', ar: 'حقول الأرز',
    szh: '江南水多，田里种水稻。', spy: 'Jiāngnán shuǐ duō, tián li zhòng shuǐdào.',
    sar: 'الماء وفير في جيانغنان، فتُزرع الحقول بالأرز',
  },
};

/** Compare mini-cards (all six themes) — research/han/world.json `compare`. */
export const COMPARE = {
  home: { zh: '四合院：四面房子围着院子。', py: 'Sìhéyuàn: sì miàn fángzi wéizhe yuànzi.', ar: 'البيت ذو الفناء: غرف على الجهات الأربع حول فناء', card: 'home' },
  food: { zh: '饺子：北方过年必吃。', py: 'Jiǎozi: běifāng guònián bì chī.', ar: 'الجياوزي: طبق أساسي في رأس السنة بشمال الصين', card: 'jiaozi' },
  clothing: { zh: '汉服：交领右衽，袖子宽。', py: 'Hànfú: jiāolǐng yòurèn, xiùzi kuān.', ar: 'الهانفو: ياقة متقاطعة وأكمام واسعة', card: 'hanfu' },
  music: { zh: '锣鼓唢呐，热闹喜庆。', py: 'Luógǔ suǒnà, rènao xǐqìng.', ar: 'الطبول والصنوج ومزمار السونا: موسيقى صاخبة مبهجة', card: 'luogu' },
  festival: { zh: '春节：贴春联，舞龙舞狮。', py: 'Chūn Jié: tiē chūnlián, wǔ lóng wǔ shī.', ar: 'عيد الربيع: أبيات حمراء على الأبواب ورقص التنين والأسد', card: 'chunjie' },
  sport: { zh: '太极拳：又慢又柔的武术。', py: 'Tàijíquán: yòu màn yòu róu de wǔshù.', ar: 'التاي تشي: فن قتالي بطيء ولين', card: 'taiji' },
};

/** Traveller greeting (PLAN §15.2): zh + pinyin + Arabic pronunciation hint (spoken ní hǎo) + Arabic meaning. */
export const GREETING = { zh: '你好', py: 'nǐ hǎo', ar: 'نِي هَاو', arMeaning: 'مرحبًا', gesture: 'gongshou' };

export const TRAVELLER = { food: { key: 'tanghulu', zh: '糖葫芦', py: 'tánghúlu', ar: 'التانغهولو (فاكهة مسكّرة على عود)' } };

/** Ceremony banner second line. */
export const TROUPE = { zh: '舞龙舞狮', py: 'wǔ lóng wǔ shī', ar: 'رقصة التنين ورقصة الأسد' };

/** Characters painted in the world (door couplets and 福 squares). Visible text, so it lives here. Generic New-Year wishes. */
export const DECOR = { fu: '福', couplet: ['春回大地', '福满人间'], banner: '万象更新' };
