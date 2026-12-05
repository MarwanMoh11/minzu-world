// region-weiwuer (W2) — every visible string of the 维吾尔族 oasis. zh / pinyin with tone marks / MSA Arabic (no trailing period).
// Facts from research/weiwuer/{world,food_festivals,population_traditions}.json (fact_source URLs kept in `src`, never shown).
// Respect (research NOTES.md): cultural only — no politics or slogans; the pomegranate is a doppa motif only (never the unity slogan);
// Islam shown as architecture and Eid customs, no prayer props, no text. No alcohol (grapes/raisins only).

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  ayiwang: {
    zh: '阿以旺民居', py: 'Āyǐwàng mínjū', ar: 'البيت الأويغوري التقليدي (آيوان)',
    szh: '平顶土房，中间是有天窗的大厅。', spy: 'Píngdǐng tǔfáng, zhōngjiān shì yǒu tiānchuāng de dàtīng.',
    sar: 'بيت من الطين بسقف مستوٍ، وفي وسطه قاعة تعلوها كوّة للضوء', theme: 'home',
    src: 'https://zh.wikipedia.org/wiki/阿以旺',
  },
  naan: {
    zh: '馕', py: 'náng', ar: 'خبز النان',
    szh: '馕在馕坑里烤，能放很久。', spy: 'Náng zài nángkēng li kǎo, néng fàng hěn jiǔ.',
    sar: 'يُخبز النان في تنّور خاص، ويبقى صالحًا مدة طويلة', theme: 'food',
    src: 'https://zh.wikipedia.org/wiki/馕',
  },
  atlas: {
    zh: '袷袢、花帽与艾德莱斯裙', py: 'qiāpàn, huāmào yǔ Àidéláisī qún', ar: 'الجبّة «تشابان» والقلنسوة وفستان الأطلس',
    szh: '男穿袷袢戴花帽，女穿艾德莱斯裙。', spy: 'Nán chuān qiāpàn dài huāmào, nǚ chuān Àidéláisī qún.',
    sar: 'يرتدي الرجل الجبّة الطويلة والقلنسوة المطرزة، وترتدي المرأة فستانًا من حرير الأطلس', theme: 'clothing',
    src: 'https://zh.wikipedia.org/wiki/袷袢',
  },
  dutar: {
    zh: '都塔尔与手鼓', py: 'dūtǎ’ěr yǔ shǒugǔ', ar: 'الدوتار والدف',
    szh: '手鼓打节奏，都塔尔弹旋律。', spy: 'Shǒugǔ dǎ jiézòu, dūtǎ’ěr tán xuánlǜ.',
    sar: 'الدف يضبط الإيقاع، والدوتار يعزف اللحن', theme: 'music',
    src: 'https://en.wikipedia.org/wiki/Dutar',
  },
  qurban: {
    zh: '古尔邦节', py: 'Gǔ’ěrbāng Jié', ar: 'عيد الأضحى (عيد القربان)',
    szh: '节日里大家一起跳赛乃姆。', spy: 'Jiérì li dàjiā yìqǐ tiào Sàinǎimǔ.',
    sar: 'في الأعياد يرقص الجميع معًا رقصة «سانام»', theme: 'festival',
    src: 'https://www.ihchina.cn/project_details/13089.html',
  },
  dawaz: {
    zh: '达瓦孜', py: 'Dáwǎzī', ar: 'دَرْواز (المشي على الحبل العالي)',
    szh: '节日里，艺人在高高的绳子上行走。', spy: 'Jiérì li, yìrén zài gāogāo de shéngzi shang xíngzǒu.',
    sar: 'في الأعياد يمشي المؤدّون على حبل مشدود عاليًا في السماء', theme: 'sport',
    src: 'https://zh.wikipedia.org/wiki/达瓦孜',
  },
  mosque: {
    zh: '清真寺', py: 'qīngzhēnsì', ar: 'المسجد',
    szh: '黄砖门楼朝东，两边是宣礼塔。', spy: 'Huáng zhuān ménlóu cháo dōng, liǎngbiān shì xuānlǐtǎ.',
    sar: 'بوابة من الطوب الأصفر تواجه الشرق، وعلى جانبيها مئذنتان',
    src: 'https://zh.wikipedia.org/wiki/艾提尕尔清真寺',
  },
  bazaar: {
    zh: '巴扎', py: 'bāzhā', ar: 'البازار (السوق)',
    szh: '“巴扎”就是集市，热闹又好玩。', spy: '“Bāzhā” jiù shì jíshì, rènao yòu hǎowán.',
    sar: '«البازار» هو السوق الشعبي، وهو مكان صاخب وممتع',
    src: 'https://en.wikipedia.org/wiki/Kashgar',
  },
  grape: {
    zh: '葡萄与葡萄干', py: 'pútáo yǔ pútáogān', ar: 'العنب والزبيب',
    szh: '吐鲁番是中国最大的葡萄干产地。', spy: 'Tǔlǔfān shì Zhōngguó zuì dà de pútáogān chǎndì.',
    sar: 'تُعدّ توربان أكبر منطقة لإنتاج الزبيب في الصين',
    src: 'https://en.wikipedia.org/wiki/Turpan',
  },
  liangfang: {
    zh: '晾房', py: 'liàngfáng', ar: 'بيت تجفيف العنب',
    szh: '砖墙留着空洞，风把葡萄吹干。', spy: 'Zhuānqiáng liúzhe kòngdòng, fēng bǎ pútáo chuīgān.',
    sar: 'جدران من الطوب المفرّغ يمرّ منها الهواء فيجفّف العنب',
    src: 'https://en.wikipedia.org/wiki/Turpan',
  },
  karez: {
    zh: '坎儿井', py: 'kǎn’érjǐng', ar: 'الكاريز (القنوات الجوفية)',
    szh: '地下水渠把山上的水引到绿洲。', spy: 'Dìxià shuǐqú bǎ shān shang de shuǐ yǐn dào lǜzhōu.',
    sar: 'قنوات تحت الأرض تجلب ماء الجبال إلى الواحة',
    src: 'https://en.wikipedia.org/wiki/Turpan_water_system',
  },
  pomegranate: {
    zh: '石榴', py: 'shíliu', ar: 'الرمّان',
    szh: '石榴花是花帽上常见的花纹。', spy: 'Shíliuhuā shì huāmào shang chángjiàn de huāwén.',
    sar: 'زهرة الرمان من الزخارف الشائعة على القلنسوة الأويغورية',
    src: 'https://en.wikipedia.org/wiki/Doppa',
  },
  home: { // region overview (far-proxy taps open <id>.home)
    zh: '沙漠绿洲', py: 'shāmò lǜzhōu', ar: 'واحات الصحراء',
    szh: '绿洲里有巴扎、清真寺和葡萄架。', spy: 'Lǜzhōu li yǒu bāzhā, qīngzhēnsì hé pútáojià.',
    sar: 'في الواحات أسواق «بازار» ومساجد وعرائش عنب',
    src: 'https://en.wikipedia.org/wiki/Turpan',
  },
};

/** Compare mini-cards (all six themes; research compare). */
export const COMPARE = {
  home: { zh: '平顶土房，院里搭葡萄架。', py: 'Píngdǐng tǔfáng, yuàn li dā pútáojià.', ar: 'بيت طيني مسطح السقف وعريشة عنب في الفناء', card: 'ayiwang' },
  food: { zh: '主食是馕，名菜是抓饭。', py: 'Zhǔshí shì náng, míngcài shì zhuāfàn.', ar: 'الخبز الأساسي هو النان، وأشهر طبق هو البولو', card: 'naan' },
  clothing: { zh: '花帽和艾德莱斯绸。', py: 'Huāmào hé Àidéláisī chóu.', ar: 'القلنسوة المطرزة وحرير الأطلس', card: 'atlas' },
  music: { zh: '十二木卡姆，都塔尔和手鼓。', py: 'Shí’èr Mùkǎmǔ, dūtǎ’ěr hé shǒugǔ.', ar: 'المقامات الاثنا عشر والدوتار والدف', card: 'dutar' },
  festival: { zh: '古尔邦节，跳赛乃姆。', py: 'Gǔ’ěrbāng Jié, tiào Sàinǎimǔ.', ar: 'عيد الأضحى ورقصة «سانام»', card: 'qurban' },
  sport: { zh: '达瓦孜：高空走绳。', py: 'Dáwǎzī: gāokōng zǒu shéng.', ar: 'دَرْواز: المشي على الحبل في الأعالي', card: 'dawaz' },
};

/** Traveller greeting (PLAN §15.2: Uyghur Arabic-script greeting allowed). Verified: Omniglot + Wikivoyage (research greeting).
 *  Gesture: hand on the chest (抚胸式 = greeting, research performance notes). */
export const GREETING = {
  zh: '亚克西木赛斯', py: 'Yàkèxīmùsàisī', ar: 'ياخشىمۇسىز',
  arMeaning: 'هل أنت بخير؟ (مرحبًا)', arPron: 'ياخْشِي مُو سِيز', gesture: 'heart',
};

export const TRAVELLER = { food: { key: 'naan', zh: '馕', py: 'náng', ar: 'خبز النان' } };

/** Ceremony banner second line. */
export const TROUPE = { zh: '赛乃姆', py: 'Sàinǎimǔ', ar: 'رقصة «سانام»' };
