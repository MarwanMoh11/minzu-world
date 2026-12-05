// region-man (W2): every visible string of the 满族 region. zh / pinyin with tone marks / MSA Arabic (no trailing period).
// Facts from research/man/*.json (fact_source URLs in `src`). No pork, no alcohol, no conquest / imperial themes.

const WIKI_MAN = 'https://zh.wikipedia.org/wiki/%E6%BB%A1%E6%97%8F';
const IH_HOUSE = 'https://www.ihchina.cn/project_details/23601.html';

const MINJU = {
  zh: '满族民居', py: 'Mǎnzú mínjū', ar: 'البيت التقليدي للمانشو',
  szh: '屋里三面是炕，烟囱立在房子旁边。', spy: 'Wū li sān miàn shì kàng, yāncōng lì zài fángzi pángbiān.',
  sar: 'تحيط المصاطب الدافئة بالغرفة من ثلاث جهات، وتقف المدخنة إلى جانب البيت', src: WIKI_MAN,
};

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  minju: { ...MINJU, theme: 'home' },
  // `home` = the same card without a theme: core opens `man.home` from the far proxy / travel menu
  home: { ...MINJU },
  yancong: {
    zh: '落地烟囱', py: 'luòdì yāncōng', ar: 'المدخنة القائمة على الأرض',
    szh: '烟囱不在屋顶，而在房子旁边。', spy: 'Yāncōng bú zài wūdǐng, ér zài fángzi pángbiān.',
    sar: 'لا تقع المدخنة على السطح، بل تقف على الأرض بجانب البيت', src: IH_HOUSE,
  },
  suolungan: {
    zh: '索伦杆', py: 'suǒlúngān', ar: 'عمود سولون',
    szh: '院里立着索伦杆，杆顶的小锡碗里放着喂鸟的食物。', spy: 'Yuàn li lìzhe suǒlúngān, gān dǐng de xiǎo xī wǎn li fàngzhe wèi niǎo de shíwù.',
    sar: 'يقف في الفناء عمود «سولون»، وفي أعلاه وعاء صغير من القصدير فيه طعام للطيور', src: WIKI_MAN,
  },
  suancai: {
    zh: '酸菜缸', py: 'suāncài gāng', ar: 'جرّة الملفوف المخلل',
    szh: '酸菜是腌过的白菜，冬天常吃。', spy: 'Suāncài shì yānguo de báicài, dōngtiān cháng chī.',
    sar: 'السوانتساي ملفوف صيني مخلل يكثر أكله في الشتاء', src: 'https://zh.wikipedia.org/wiki/%E4%B8%9C%E5%8C%97%E9%85%B8%E8%8F%9C',
  },
  saqima: {
    zh: '萨其马和粘豆包', py: 'sàqímǎ hé niándòubāo', ar: 'حلوى الساتشيما وكعكة نيان دوباو', theme: 'food',
    szh: '萨其马金黄香甜，粘豆包是冬天的豆馅点心。', spy: 'Sàqímǎ jīnhuáng xiāngtián, niándòubāo shì dōngtiān de dòuxiàn diǎnxin.',
    sar: 'الساتشيما ذهبية حلوة، وكعكة «نيان دوباو» حلوى شتوية محشوة بالفاصوليا', src: 'https://zh.wikipedia.org/wiki/%E6%B2%99%E7%90%AA%E7%8E%9B',
  },
  qipao: {
    zh: '长袍马褂 · 旗头', py: 'chángpáo mǎguà · qítóu', ar: 'الثوب الطويل وسترة ماغوا وغطاء الرأس تشيتو', theme: 'clothing',
    szh: '男穿长袍马褂，女戴旗头。', spy: 'Nán chuān chángpáo mǎguà, nǚ dài qítóu.',
    sar: 'يرتدي الرجل الثوب الطويل مع سترة «ماغوا»، وتضع المرأة غطاء الرأس «تشيتو»', src: WIKI_MAN,
  },
  dangu: {
    zh: '单鼓 · 腰铃 · 八角鼓', py: 'dāngǔ · yāolíng · bājiǎogǔ', ar: 'الطبل الواحد وأجراس الخصر وطبل الزوايا الثماني', theme: 'music',
    szh: '单鼓舞手敲单鼓，腰摆腰铃。', spy: 'Dāngǔwǔ shǒu qiāo dāngǔ, yāo bǎi yāolíng.',
    sar: 'في رقصة الطبل الواحد يقرع الراقص طبلًا يدويًا ويهزّ أجراس خصره', src: 'https://www.ihchina.cn/project_details/13002.html',
  },
  banjin: {
    zh: '颁金节', py: 'Bānjīn Jié', ar: 'عيد بانجين', theme: 'festival',
    szh: '每年12月3日是颁金节，是满族的“生日”。', spy: 'Měi nián shí’èr yuè sān rì shì Bānjīn Jié, shì Mǎnzú de “shēngrì”.',
    sar: 'يوافق عيد بانجين الثالث من ديسمبر كل عام، وهو «عيد ميلاد» قومية المانشو', src: 'https://zh.wikipedia.org/wiki/%E9%A2%81%E9%87%91%E8%8A%82',
  },
  zhenzhuqiu: {
    zh: '珍珠球', py: 'zhēnzhūqiú', ar: 'كرة اللؤلؤ', theme: 'sport',
    szh: '珍珠球模仿采珍珠的劳动。', spy: 'Zhēnzhūqiú mófǎng cǎi zhēnzhū de láodòng.',
    sar: 'تحاكي لعبة «كرة اللؤلؤ» عمل الغوّاصين في جمع اللؤلؤ', src: 'https://www.ihchina.cn/project_details/13845.html',
  },
  haidongqing: {
    zh: '海东青', py: 'hǎidōngqīng', ar: 'صقر الجير',
    szh: '满族人喜欢训练海东青打猎。', spy: 'Mǎnzúrén xǐhuan xùnliàn hǎidōngqīng dǎliè.',
    sar: 'يحب المانشو تدريب صقر الجير على الصيد', src: 'https://zh.wikipedia.org/wiki/%E6%B5%B7%E4%B8%9C%E9%9D%92',
  },
  qishe: {
    zh: '骑射', py: 'qíshè', ar: 'الرماية على ظهور الخيل',
    szh: '骑射就是骑在马上拉弓射箭。', spy: 'Qíshè jiùshì qí zài mǎ shang lā gōng shè jiàn.',
    sar: 'الرماية على ظهور الخيل هي شدّ القوس وإطلاق السهم من فوق الحصان', src: WIKI_MAN,
  },
  palace: {
    zh: '沈阳故宫', py: 'Shěnyáng Gùgōng', ar: 'قصر موكدن في شنيانغ',
    szh: '省会沈阳有满族建的沈阳故宫。', spy: 'Shěnghuì Shěnyáng yǒu Mǎnzú jiàn de Shěnyáng Gùgōng.',
    sar: 'في شنيانغ عاصمة المقاطعة يقع قصر موكدن الذي شيّده المانشو', src: 'https://en.wikipedia.org/wiki/Mukden_Palace',
  },
  forest: {
    zh: '林海雪原', py: 'línhǎi xuěyuán', ar: 'غابات الشمال الشرقي المكسوّة بالثلوج',
    szh: '东北的冬天漫长又寒冷。', spy: 'Dōngběi de dōngtiān màncháng yòu hánlěng.',
    sar: 'الشتاء في شمال شرق الصين طويل وقارس', src: IH_HOUSE,
  },
};

/** Compare mini-cards (all six themes) — research/man/world.json `compare`. */
export const COMPARE = {
  home: { zh: '三面炕，烟囱立在屋旁', py: 'sān miàn kàng, yāncōng lì zài wū páng', ar: 'مصاطب دافئة من ثلاث جهات ومدخنة بجانب البيت', card: 'minju' },
  food: { zh: '萨其马和粘豆包', py: 'sàqímǎ hé niándòubāo', ar: 'حلوى الساتشيما وكعكة نيان دوباو', card: 'saqima' },
  clothing: { zh: '长袍马褂，女戴旗头', py: 'chángpáo mǎguà, nǚ dài qítóu', ar: 'ثوب طويل وسترة ماغوا، وغطاء رأس تشيتو للنساء', card: 'qipao' },
  music: { zh: '单鼓、腰铃和八角鼓', py: 'dāngǔ, yāolíng hé bājiǎogǔ', ar: 'الطبل الواحد وأجراس الخصر وطبل الزوايا الثماني', card: 'dangu' },
  festival: { zh: '颁金节：满族的生日', py: 'Bānjīn Jié: Mǎnzú de shēngrì', ar: 'عيد بانجين: عيد ميلاد المانشو', card: 'banjin' },
  sport: { zh: '珍珠球和骑射', py: 'zhēnzhūqiú hé qíshè', ar: 'كرة اللؤلؤ والرماية على ظهور الخيل', card: 'zhenzhuqiu' },
};

/** Traveller greeting (PLAN §15.3 — 西赛云 is NOT shown). Gesture: 请安 bow (research greeting.gesture_notes) → kit 'bow'. */
export const GREETING = { zh: '满语问候：你好吗？', py: 'Mǎnyǔ wènhòu: Nǐ hǎo ma?', ar: 'سي سايْيُون', arMeaning: 'كيف حالك؟ (بلغة المانشو)', gesture: 'bow' };

export const TRAVELLER = { food: { key: 'saqima', zh: '萨其马', py: 'sàqímǎ', ar: 'حلوى الساتشيما' } };

/** Ceremony banner second line (research performance). */
export const TROUPE = { zh: '骑射与单鼓舞', py: 'qíshè yǔ dāngǔwǔ', ar: 'الرماية على ظهور الخيل ورقصة الطبل الواحد' };
