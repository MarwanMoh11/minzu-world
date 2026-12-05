// Market (集市) cards — owned by the market agent (W2). Every visible string of the market module lives here.
// zh / pinyin with tone marks / MSA Arabic (no trailing period). Region cards opened from the market (stalls → food,
// band players → music, people → clothing) live in the regions' own content files.

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  jishi: {
    zh: '集市', py: 'jíshì', ar: 'السوق',
    szh: '六个民族的人在这里买卖、吃饭、一起奏乐。', spy: 'Liù gè mínzú de rén zài zhèlǐ mǎimài, chīfàn, yìqǐ zòuyuè.',
    sar: 'هنا يبيع أبناء الشعوب الستة ويشترون، ويأكلون ويعزفون الموسيقى معًا',
  },
  hezou: {
    zh: '合奏', py: 'hézòu', ar: 'عزف جماعي',
    szh: '都塔尔、马头琴、唢呐、口弦、扎木聂和单鼓一起演奏。', spy: 'Dūtǎ’ěr, mǎtóuqín, suǒnà, kǒuxián, zhāmùniè hé dāngǔ yìqǐ yǎnzòu.',
    sar: 'الدوتار وكمان رأس الحصان والسونا والقيثارة الفموية والدرامين والطبل الواحد تُعزف معًا',
  },
  jianzi: {
    zh: '踢毽子', py: 'tī jiànzi', ar: 'ركل الريشة',
    szh: '孩子们围成一圈，用脚把毽子踢来踢去。', spy: 'Háizimen wéi chéng yì quān, yòng jiǎo bǎ jiànzi tī lái tī qù.',
    sar: 'يقف الأطفال في دائرة ويتناقلون الريشة بأقدامهم',
  },
  tongzhuo: {
    zh: '同桌', py: 'tóngzhuō', ar: 'على مائدة واحدة',
    szh: '不同民族的家庭同桌吃饭，尝尝彼此的家乡菜。', spy: 'Bùtóng mínzú de jiātíng tóng zhuō chīfàn, chángchang bǐcǐ de jiāxiāng cài.',
    sar: 'تجلس عائلات من شعوب مختلفة إلى مائدة واحدة، ويتذوق كل منها أطباق الآخر',
  },
  // far proxy taps (core opens `<id>.home`) and the travel menu's market row land here
  home: {
    zh: '集市', py: 'jíshì', ar: 'السوق',
    szh: '六个民族的人在这里买卖、吃饭、一起奏乐；盛典也在这里举行。', spy: 'Liù gè mínzú de rén zài zhèlǐ mǎimài, chīfàn, yìqǐ zòuyuè; shèngdiǎn yě zài zhèlǐ jǔxíng.',
    sar: 'هنا يبيع أبناء الشعوب الستة ويشترون، ويأكلون ويعزفون معًا، وهنا يقام المهرجان الكبير',
  },
  // contract-proof stub region (src/regions/stub.js, ?solo=stub) still references these two
  stub1: {
    zh: '集市', py: 'jíshì', ar: 'السوق',
    szh: '六个民族的人在这里买卖、吃饭、奏乐。', spy: 'Liù gè mínzú de rén zài zhèlǐ mǎimài, chīfàn, zòuyuè.',
    sar: 'هنا يبيع أبناء الشعوب الستة ويشترون ويأكلون ويعزفون معًا',
  },
  stub2: {
    zh: '朋友', py: 'péngyou', ar: 'الأصدقاء',
    szh: '大家一起聊天，一起玩。', spy: 'Dàjiā yìqǐ liáotiān, yìqǐ wán.',
    sar: 'يتحدث الجميع ويلعبون معًا',
  },
};
