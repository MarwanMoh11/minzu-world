// region-hui (W2) — every visible string of the 回族 quarter (回坊). zh / pinyin with tone marks / MSA Arabic (no trailing period).
// Facts from research/hui/{world,food_festivals,population_traditions}.json (fact_source URLs kept in `src`, never shown).
// Islam shown as lived faith: mosque architecture, the greeting, Eid customs. No adhan, no sacred text, no pork, no alcohol.

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  home: {
    zh: '回坊', py: 'Huífāng', ar: 'حيّ الهوي حول المسجد',
    szh: '回族常围着清真寺居住，叫“回坊”。', spy: 'Huízú cháng wéizhe qīngzhēnsì jūzhù, jiào “Huífāng”.',
    sar: 'يسكن الهوي غالبًا حول المسجد، ويُسمّى حيّهم «هوي فانغ»', theme: 'home',
    src: 'https://zh.wikipedia.org/wiki/%E5%9B%9E%E6%97%8F',
  },
  lamian: {
    zh: '兰州牛肉面', py: 'Lánzhōu niúròumiàn', ar: 'نودلز لانتشو باللحم البقري',
    szh: '讲究一清二白三红四绿五黄。', spy: 'Jiǎngjiu yì qīng èr bái sān hóng sì lǜ wǔ huáng.',
    sar: 'سرّها في خمسة ألوان: مرق صافٍ وفجل أبيض وزيت فلفل أحمر وأعشاب خضراء ونودلز صفراء لامعة', theme: 'food',
    src: 'https://zh.wikipedia.org/wiki/%E5%85%B0%E5%B7%9E%E7%89%9B%E8%82%89%E9%9D%A2',
  },
  fushi: {
    zh: '白帽和盖头', py: 'báimào hé gàitou', ar: 'القلنسوة البيضاء وغطاء الرأس',
    szh: '男子穿白褂黑坎肩，女子戴盖头。', spy: 'Nánzǐ chuān bái guà hēi kǎnjiān, nǚzǐ dài gàitou.',
    sar: 'يرتدي الرجال قميصًا أبيض وصدرية سوداء، وتضع النساء غطاء الرأس', theme: 'clothing',
    src: 'https://zh.wikipedia.org/wiki/%E5%9B%9E%E6%97%8F',
  },
  huaer: {
    zh: '花儿与口弦', py: 'Huā’ér yǔ kǒuxián', ar: 'أغاني الهوا أر والقيثارة الفموية',
    szh: '回族花儿自由奔放，颤音很多。', spy: 'Huízú Huā’ér zìyóu bēnfàng, chànyīn hěn duō.',
    sar: 'أغاني الهوا أر لدى الهوي حرّة منطلقة وكثيرة الزخارف الصوتية المرتعشة', theme: 'music',
    src: 'https://zh.wikipedia.org/wiki/%E8%8A%B1%E5%84%BF',
  },
  kaizhai: {
    zh: '开斋节', py: 'Kāizhāi Jié', ar: 'عيد الفطر',
    szh: '斋月结束，穆斯林欢度开斋节。', spy: 'Zhāiyuè jiéshù, Mùsīlín huāndù Kāizhāi Jié.',
    sar: 'يحتفل المسلمون بعيد الفطر عند انتهاء شهر رمضان', theme: 'festival',
    src: 'https://zh.wikipedia.org/wiki/%E5%BC%80%E6%96%8B%E8%8A%82',
  },
  guanniu: {
    zh: '掼牛', py: 'guànniú', ar: 'مصارعة الثور',
    szh: '掼牛是回族喜爱的传统体育。', spy: 'Guànniú shì Huízú xǐ’ài de chuántǒng tǐyù.',
    sar: 'مصارعة الثور رياضة تقليدية يحبها الهوي', theme: 'sport',
    src: 'https://www.ihchina.cn/project_details/13882/',
  },
  mosque: {
    zh: '清真寺', py: 'qīngzhēnsì', ar: 'المسجد ذو الطراز الصيني',
    szh: '很多清真寺采用中国传统建筑形式。', spy: 'Hěn duō qīngzhēnsì cǎiyòng Zhōngguó chuántǒng jiànzhù xíngshì.',
    sar: 'تتخذ مساجد كثيرة للهوي شكل العمارة الصينية التقليدية',
    src: 'https://zh.wikipedia.org/wiki/%E8%A5%BF%E5%AE%89%E6%B8%85%E7%9C%9F%E5%A4%A7%E5%AF%BA',
  },
  // research/hui landscape note: an octagonal pavilion stands in for a minaret (Xi'an Great Mosque's 省心楼)
  bangke: {
    zh: '邦克楼', py: 'bāngkèlóu', ar: 'برج الأذان على الطراز الصيني',
    szh: '西安大清真寺用八角楼阁代替宣礼塔。', spy: 'Xī’ān Dà Qīngzhēnsì yòng bājiǎo lóugé dàitì xuānlǐtǎ.',
    sar: 'في جامع شيآن الكبير يقوم جناح مثمّن الأضلاع مقام المئذنة',
    src: 'https://zh.wikipedia.org/wiki/%E8%A5%BF%E5%AE%89%E6%B8%85%E7%9C%9F%E5%A4%A7%E5%AF%BA',
  },
  youxiang: {
    zh: '油香', py: 'yóuxiāng', ar: 'يوشيانغ: خبز مقلي للمناسبات',
    szh: '过节时，回族家家炸油香。', spy: 'Guòjié shí, Huízú jiājiā zhá yóuxiāng.',
    sar: 'في الأعياد تقلي كل أسرة من الهوي خبز اليوشيانغ',
    src: 'https://zh.wikipedia.org/wiki/%E6%B2%B9%E9%A6%99',
  },
  gaiwan: {
    zh: '盖碗茶', py: 'gàiwǎnchá', ar: 'شاي الكنوز الثمانية في فنجان بغطاء',
    szh: '茶里有红枣、枸杞、桂圆和冰糖。', spy: 'Chá li yǒu hóngzǎo, gǒuqǐ, guìyuán hé bīngtáng.',
    sar: 'يحتوي الشاي على العنّاب وتوت الغوجي واللونغان وسكر النبات',
    src: 'https://zh.wikipedia.org/wiki/%E5%85%AB%E5%AE%9D%E8%8C%B6',
  },
  sanzi: {
    zh: '馓子', py: 'sǎnzi', ar: 'سانزي: خيوط عجين مقلية',
    szh: '馓子细如面条，常配盖碗茶。', spy: 'Sǎnzi xì rú miàntiáo, cháng pèi gàiwǎnchá.',
    sar: 'السانزي رفيع كخيوط المعكرونة، ويُقدَّم عادة مع شاي الغايوان',
    src: 'https://zh.wikipedia.org/wiki/%E9%A6%93%E5%AD%90',
  },
  ningxia: {
    zh: '宁夏回乡', py: 'Níngxià huíxiāng', ar: 'ريف الهوي في نينغشيا',
    szh: '黄河流过宁夏，西边是贺兰山。', spy: 'Huáng Hé liúguò Níngxià, xībian shì Hèlán Shān.',
    sar: 'يجري النهر الأصفر عبر نينغشيا، وتقع جبال هيلان إلى الغرب',
    src: 'https://zh.wikipedia.org/wiki/%E9%93%B6%E5%B7%9D%E5%B8%82',
  },
  chaquan: {
    zh: '查拳', py: 'Cháquán', ar: 'تشا تشيوان: فن قتالي تقليدي',
    szh: '查拳是回族喜爱的传统武术。', spy: 'Cháquán shì Huízú xǐ’ài de chuántǒng wǔshù.',
    sar: 'تشا تشيوان فن قتالي تقليدي يحبه الهوي',
    src: 'https://www.ihchina.cn/ccr_detail/30287.html',
  },
  zhuandiao: {
    zh: '砖雕', py: 'zhuāndiāo', ar: 'النقش على الطوب',
    szh: '临夏砖雕常刻花卉，又叫回族砖雕。', spy: 'Línxià zhuāndiāo cháng kè huāhuì, yòu jiào Huízú zhuāndiāo.',
    sar: 'تكثر الزهور في نقوش طوب لينشيا، ويُسمّى أيضًا «نقش الطوب الهويّ»',
    src: 'https://www.ihchina.cn/diaoyan_details/7274.html',
  },
};
// brief key for the home card; `home` stays canonical (far proxies open '<id>.home', main.js)
CARDS.huifang = CARDS.home;

/** Compare mini-cards (all six themes) — research/hui/world.json `compare`. */
export const COMPARE = {
  home: { zh: '围着清真寺住在回坊', py: 'Wéizhe qīngzhēnsì zhù zài Huífāng', ar: 'يسكنون في حيّ حول المسجد', card: 'home' },
  food: { zh: '兰州牛肉面', py: 'Lánzhōu niúròumiàn', ar: 'نودلز لانتشو باللحم البقري', card: 'lamian' },
  clothing: { zh: '白帽和盖头', py: 'báimào hé gàitou', ar: 'القلنسوة البيضاء وغطاء الرأس', card: 'fushi' },
  music: { zh: '花儿和口弦', py: 'Huā’ér hé kǒuxián', ar: 'أغاني الهوا أر والقيثارة الفموية', card: 'huaer' },
  festival: { zh: '开斋节', py: 'Kāizhāi Jié', ar: 'عيد الفطر', card: 'kaizhai' },
  sport: { zh: '掼牛', py: 'guànniú', ar: 'مصارعة الثور', card: 'guanniu' },
};

/** Traveller greeting (PLAN §15.2): 色俩目 = Chinese transliteration of «السلام عليكم» (zh.wikipedia 色兰); hand on heart only
 *  (no handshake between men and women). */
export const GREETING = {
  zh: '色俩目', py: 'sèliǎngmù', ar: 'السلام عليكم',
  arMeaning: 'تحية المسلمين، والرد عليها «وعليكم السلام»', gesture: 'heart',
};

/** Hand food: 油香 (research food_in_hand → https://zh.wikipedia.org/wiki/油香). */
export const TRAVELLER = { food: { key: 'youxiang', zh: '油香', py: 'yóuxiāng', ar: 'يوشيانغ: خبز مقلي للمناسبات' } };

/** Ceremony banner second line (research performance). */
export const TROUPE = { zh: '查拳与花儿', py: 'Cháquán yǔ Huā’ér', ar: 'عرض تشا تشيوان القتالي مع غناء الهوا أر' };
