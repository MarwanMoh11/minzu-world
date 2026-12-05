// content/traveller.js — journey agent (W2). Strings for the traveller (旅人) and comparison mode (对比).
// Cards register under the namespace 'traveller'. Visible text: simplified Chinese + pinyin (tone marks) + MSA Arabic only.
export const CARDS = {
  traveller: {
    zh: '旅人', py: 'lǚrén', ar: 'المسافر',
    szh: '一位旅人走过六个民族的家乡，每过一道边界，衣服、食物和问候都会改变。',
    spy: 'Yí wèi lǚrén zǒuguò liù gè mínzú de jiāxiāng, měi guò yí dào biānjiè, yīfu, shíwù hé wènhòu dōu huì gǎibiàn.',
    sar: 'مسافر يعبر مواطن ستة شعوب، ومع كل حدٍّ يعبره تتغير ملابسه وطعامه وتحيته',
    actions: [{ zh: '出发', ar: 'انطلق', act: 'start' }],
  },
};

/** UI strings used by features/traveller.js and features/compare.js. */
export const STR = {
  start: { zh: '出发', py: 'chūfā', ar: 'انطلق' },
  next: { zh: '下一站', py: 'xià yí zhàn', ar: 'المحطة التالية' },
  end: { zh: '结束', py: 'jiéshù', ar: 'إنهاء' },
  fin: { zh: '旅途结束', py: 'lǚtú jiéshù', ar: 'انتهت الرحلة' },
  finSub: { zh: '六个民族 · 一个世界', py: 'liù gè mínzú · yí gè shìjiè', ar: 'ستة شعوب، عالم واحد' },
  greeting: { zh: '问候', ar: 'التحية' },
  meaning: { zh: '意思', ar: 'المعنى' },
  compare: { zh: '对比', py: 'duìbǐ', ar: 'مقارنة' },
  back: { zh: '返回', ar: 'رجوع' },
  compareHint: { zh: '点一张小卡片，飞过去看', ar: 'اضغط على بطاقة للانتقال إليها' },
};
