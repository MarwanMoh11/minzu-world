// content/traffic.js — TRAFFIC (W4): travellers and trade on the six roads between the market and the regions.
// Cards register under the namespace 'traffic' (features/traffic.js). Visible text: simplified Chinese + pinyin (tone marks) + MSA Arabic
// (no trailing period). `culture` is data only (never shown): the region the group belongs to, so the tour can file it in that chapter.
// Respect: goods are silk, tea, dried fruit, melons, wool, furs and ginseng only (no alcohol, no pork); nothing political.

/** @type {Object<string, import('../contracts.js').Card & {culture: string}>} */
export const CARDS = {
  roads: {
    zh: '路上的往来', py: 'lùshang de wǎnglái', ar: 'التنقل والتجارة على الطرق', culture: 'market',
    szh: '各民族沿着道路往来，交换货物，也交换文化。', spy: 'Gè mínzú yánzhe dàolù wǎnglái, jiāohuàn huòwù, yě jiāohuàn wénhuà.',
    sar: 'تتنقل الشعوب على الطرق، فتتبادل البضائع والثقافات',
    src: 'https://zh.wikipedia.org/wiki/丝绸之路',
  },
  camel: {
    zh: '双峰驼商队', py: 'shuāngfēngtuó shāngduì', ar: 'قافلة الجمال ذات السنامين', culture: 'weiwuer',
    szh: '双峰驼耐渴耐寒，曾驮着丝绸和干果走丝绸之路。', spy: 'Shuāngfēngtuó nài kě nài hán, céng tuózhe sīchóu hé gānguǒ zǒu Sīchóu zhī Lù.',
    sar: 'يتحمل الجمل ذو السنامين العطش والبرد، وقد حمل الحرير والفواكه المجففة على طريق الحرير',
    src: 'https://zh.wikipedia.org/wiki/双峰驼',
  },
  donkey: {
    zh: '毛驴车', py: 'máolǘchē', ar: 'عربة الحمار', culture: 'weiwuer',
    szh: '在新疆的绿洲，毛驴车常拉着瓜果去巴扎。', spy: 'Zài Xīnjiāng de lǜzhōu, máolǘchē cháng lāzhe guāguǒ qù bāzā.',
    sar: 'في واحات شينجيانغ تجرّ عربات الحمير البطيخ والفواكه إلى البازار',
    src: 'https://zh.wikipedia.org/wiki/驴',
  },
  unload: {
    zh: '卸货歇脚', py: 'xièhuò xiējiǎo', ar: 'إنزال البضائع والاستراحة', culture: 'weiwuer',
    szh: '驼队到了集市边，骆驼跪下，商人卸下货物。', spy: 'Tuóduì dàole jíshì biān, luòtuo guìxià, shāngrén xièxià huòwù.',
    sar: 'تصل القافلة إلى طرف السوق، فتبرك الجمال وينزل التجار البضائع',
    src: 'https://zh.wikipedia.org/wiki/骆驼',
  },
  riders: {
    zh: '马背上的牧民', py: 'mǎbèi shang de mùmín', ar: 'رعاة على ظهور الخيل', culture: 'menggu',
    szh: '蒙古族牧民从小学骑马，蒙古马小而耐劳。', spy: 'Měnggǔzú mùmín cóngxiǎo xué qímǎ, Měnggǔ mǎ xiǎo ér nàiláo.',
    sar: 'يتعلم الرعاة المغول ركوب الخيل منذ الصغر، والحصان المغولي صغير وصبور',
    src: 'https://zh.wikipedia.org/wiki/蒙古马',
  },
  herd: {
    zh: '套马杆赶马群', py: 'tàomǎgān gǎn mǎqún', ar: 'سوق قطيع الخيل بعصا الأنشوطة', culture: 'menggu',
    szh: '骑手拿着长长的套马杆，赶着马群转场。', spy: 'Qíshǒu názhe chángcháng de tàomǎgān, gǎnzhe mǎqún zhuǎnchǎng.',
    sar: 'يحمل الفارس عصا طويلة بأنشوطة ويسوق قطيع الخيل إلى مرعى جديد',
    src: 'https://zh.wikipedia.org/wiki/套马杆',
  },
  lele: {
    zh: '勒勒车', py: 'lèlèchē', ar: 'عربة «ليلي» الخشبية', culture: 'menggu',
    szh: '勒勒车轮子高大，牛拉着它在草原上搬家运货。', spy: 'Lèlèchē lúnzi gāodà, niú lāzhe tā zài cǎoyuán shang bānjiā yùn huò.',
    sar: 'لعربة «ليلي» عجلات عالية، يجرّها الثور في السهوب لنقل البيوت والبضائع',
    src: 'https://zh.wikipedia.org/wiki/勒勒车',
  },
  rest: {
    zh: '拴马歇脚', py: 'shuān mǎ xiējiǎo', ar: 'ربط الخيل والاستراحة', culture: 'menggu',
    szh: '骑手把马拴在桩上，坐下喝一碗奶茶。', spy: 'Qíshǒu bǎ mǎ shuān zài zhuāng shang, zuòxià hē yì wǎn nǎichá.',
    sar: 'يربط الفارس حصانه إلى الوتد، ويجلس ليشرب وعاءً من شاي الحليب',
    src: 'https://zh.wikipedia.org/wiki/蒙古族',
  },
  cart: {
    zh: '运丝绸和茶叶的牛车', py: 'yùn sīchóu hé cháyè de niúchē', ar: 'عربة ثور تحمل الحرير والشاي', culture: 'han',
    szh: '江南出产丝绸和茶叶，牛车把它们运到远方。', spy: 'Jiāngnán chūchǎn sīchóu hé cháyè, niúchē bǎ tāmen yùn dào yuǎnfāng.',
    sar: 'تنتج منطقة جيانغنان الحرير والشاي، وتنقلها عربات الثيران إلى البلاد البعيدة',
    src: 'https://zh.wikipedia.org/wiki/丝绸',
  },
  porter: {
    zh: '挑扁担的挑夫', py: 'tiāo biǎndan de tiāofū', ar: 'حمّال بعصا الكتف', culture: 'han',
    szh: '挑夫用一根扁担，两头挑着茶筐走路。', spy: 'Tiāofū yòng yì gēn biǎndan, liǎngtóu tiāozhe chákuāng zǒulù.',
    sar: 'يحمل الحمّال عصا على كتفه، وفي طرفيها سلّتان من الشاي',
    src: 'https://zh.wikipedia.org/wiki/扁担',
  },
  mules: {
    zh: '回族商人的骡队', py: 'Huízú shāngrén de luóduì', ar: 'قافلة بغال لتجار الهوي', culture: 'hui',
    szh: '回族商人善于经商，常赶着骡队运送货物。', spy: 'Huízú shāngrén shànyú jīngshāng, cháng gǎnzhe luóduì yùnsòng huòwù.',
    sar: 'يُعرف تجار الهوي بمهارتهم في التجارة، وكثيرًا ما ينقلون البضائع على قوافل البغال',
    src: 'https://zh.wikipedia.org/wiki/回族',
  },
  yaks: {
    zh: '牦牛驮队', py: 'máoniú tuóduì', ar: 'قافلة حيوانات الياك', culture: 'zang',
    szh: '牦牛不怕高寒，驮着砖茶走茶马古道。', spy: 'Máoniú bú pà gāohán, tuózhe zhuānchá zǒu Chámǎ Gǔdào.',
    sar: 'لا يخشى الياك البرد والارتفاع، فيحمل قوالب الشاي على طريق الشاي والخيل القديم',
    src: 'https://zh.wikipedia.org/wiki/茶马古道',
  },
  mabang: {
    zh: '马帮', py: 'mǎbāng', ar: 'قافلة البغال والخيل', culture: 'zang',
    szh: '马帮赶着骡马翻山越岭，把茶叶运进藏区。', spy: 'Mǎbāng gǎnzhe luómǎ fānshān-yuèlǐng, bǎ cháyè yùn jìn Zàngqū.',
    sar: 'تعبر قوافل البغال والخيل الجبال لتنقل الشاي إلى مناطق التبت',
    src: 'https://zh.wikipedia.org/wiki/马帮',
  },
  exchange: {
    zh: '茶马互市', py: 'chámǎ hùshì', ar: 'مقايضة الشاي بالخيل', culture: 'zang',
    szh: '古时候，藏族用马换汉族的茶叶，叫茶马互市。', spy: 'Gǔ shíhou, Zàngzú yòng mǎ huàn Hànzú de cháyè, jiào chámǎ hùshì.',
    sar: 'في الماضي كان أهل التبت يقايضون الخيل بشاي الهان، وسُمّي ذلك «مقايضة الشاي بالخيل»',
    src: 'https://zh.wikipedia.org/wiki/茶马古道',
  },
  sled: {
    zh: '马拉爬犁', py: 'mǎ lā páli', ar: 'زلاجة يجرّها حصان', culture: 'man',
    szh: '冬天冰雪厚，马拉爬犁运送毛皮和人参。', spy: 'Dōngtiān bīngxuě hòu, mǎ lā páli yùnsòng máopí hé rénshēn.',
    sar: 'في الشتاء حين يكثر الثلج تنقل الزلاجات التي تجرها الخيل الفراء والجينسنغ',
    src: 'https://zh.wikipedia.org/wiki/爬犁',
  },
  manhorse: {
    zh: '满族骑手', py: 'Mǎnzú qíshǒu', ar: 'فرسان المانشو', culture: 'man',
    szh: '满族自古善于骑马，在林海雪原中穿行。', spy: 'Mǎnzú zìgǔ shànyú qímǎ, zài línhǎi xuěyuán zhōng chuānxíng.',
    sar: 'برع المانشو في ركوب الخيل منذ القدم، ويتنقلون بين الغابات والثلوج',
    src: 'https://zh.wikipedia.org/wiki/满族',
  },
};
