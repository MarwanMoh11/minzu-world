// region-menggu (W2): every visible string of the Mongol region (zh / pinyin with tone marks / MSA Arabic, no trailing period).
// Cards ger…eagle come from menggu-steppe content.js, shortened by langqa (≤ ~30 chars) to the wording of research/menggu and the
// Mongol deck where it exists. deel / naicha are from research/menggu (fact_source URLs in `src`).

/** @type {Object<string, import('../contracts.js').Card>} */
export const CARDS = {
  ger: {
    zh: '蒙古包', py: 'Měnggǔbāo', ar: 'الخيمة المغولية',
    szh: '蒙古包是圆形毡房，易拆易搭，适合游牧生活。',
    spy: 'Měnggǔbāo shì yuánxíng zhānfáng, yì chāi yì dā, shìhé yóumù shēnghuó.',
    sar: 'الخيمة المغولية مسكنٌ دائريّ من اللباد، سهلة الفكّ والنصب، ولذلك تناسب حياة الترحال',
    theme: 'home', actions: [{ zh: '拆开看看', ar: 'تفكيك الخيمة', act: 'explode' }],
  },
  naadam: {
    zh: '那达慕', py: 'Nàdámù', ar: 'مهرجان النادام',
    szh: '那达慕是蒙古族的盛会，有男儿三艺：摔跤、赛马、射箭。',
    spy: 'Nàdámù shì Měnggǔzú de shènghuì, yǒu nán’ér sān yì: shuāijiāo, sàimǎ, shèjiàn.',
    sar: 'النادام مهرجانٌ كبير عند المغول، فيه فنون الرجال الثلاثة: المصارعة وسباق الخيل والرماية',
    theme: 'festival',
  },
  archery: {
    zh: '射箭', py: 'shèjiàn', ar: 'الرماية بالقوس',
    szh: '射箭是那达慕的比赛之一，用传统弓箭比拼准度。',
    spy: 'Shèjiàn shì Nàdámù de bǐsài zhī yī, yòng chuántǒng gōngjiàn bǐpīn zhǔndù.',
    sar: 'الرماية إحدى مسابقات النادام، يتنافس فيها الرماة في دقة الإصابة بالقوس والسهم التقليديين',
  },
  ovoo: {
    zh: '敖包', py: 'áobāo', ar: 'الأوبو',
    szh: '敖包是石头堆成的祭祀之所，人们在这里祈求风调雨顺。',
    spy: 'Áobāo shì shítou duīchéng de jìsì zhī suǒ, rénmen zài zhèlǐ qíqiú fēngtiáo-yǔshùn.',
    sar: 'الأوبو ركامٌ من الحجارة تُقام عنده الطقوس طلبًا لأمطار وفيرة ومواسم طيبة',
  },
  hadag: {
    zh: '哈达', py: 'hǎdá', ar: 'الخاداغ',
    szh: '哈达是丝巾，献哈达是迎接客人的隆重礼节。',
    spy: 'Hǎdá shì sījīn, xiàn hǎdá shì yíngjiē kèrén de lóngzhòng lǐjié.',
    sar: '«الخاداغ» وشاحٌ حريريّ، وتقديمه طقسٌ مهيب يستقبل به المغول ضيوفهم',
  },
  matouqin: {
    zh: '马头琴', py: 'mǎtóuqín', ar: 'كمان رأس الحصان',
    szh: '马头琴是琴头雕成马头的两弦乐器，声音深沉悠扬。',
    spy: 'Mǎtóuqín shì qíntóu diāochéng mǎtóu de liǎng xián yuèqì, shēngyīn shēnchén yōuyáng.',
    sar: 'كمان رأس الحصان آلةٌ وتريّة ذات وترين، يُنحت رأسها على هيئة رأس حصان، وصوتها عميقٌ شجيّ',
    theme: 'music',
  },
  boke: {
    zh: '搏克', py: 'bókè', ar: 'المصارعة المغولية',
    szh: '搏克是蒙古式摔跤，常胜的摔跤手脖子上戴着五彩的“江嘎”。',
    spy: 'Bókè shì Měnggǔshì shuāijiāo, chángshèng de shuāijiāoshǒu bózi shang dàizhe wǔcǎi de “jiānggā”.',
    sar: 'البوخ هو المصارعة المغولية التقليدية، ويضع المصارعون الأكثر فوزًا حول أعناقهم طوقًا ملوّنًا يُسمّى «جانغا»',
    theme: 'sport',
  },
  urga: {
    zh: '套马杆', py: 'tàomǎgān', ar: 'عصا الأنشوطة',
    szh: '套马杆是顶端带绳套的长杆，牧民用它套马。',
    spy: 'Tàomǎgān shì dǐngduān dài shéngtào de cháng gān, mùmín yòng tā tào mǎ.',
    sar: 'عصا الأنشوطة عصًا طويلة في طرفها حبلٌ معقود، يستخدمها الرعاة للإمساك بالخيول',
  },
  lele: {
    zh: '勒勒车', py: 'lèlèchē', ar: 'عربة الثيران المغولية',
    szh: '勒勒车是牛拉的木车，车轮又高又大。',
    spy: 'Lèlèchē shì niú lā de mùchē, chēlún yòu gāo yòu dà.',
    sar: 'عربة «ليلي» عربةٌ خشبية يجرّها الثور، وعجلاتها عالية وكبيرة',
  },
  campfire: {
    zh: '篝火', py: 'gōuhuǒ', ar: 'نار السَّمَر',
    szh: '夜晚，人们围着篝火唱歌跳舞，欢迎客人。',
    spy: 'Yèwǎn, rénmen wéizhe gōuhuǒ chànggē tiàowǔ, huānyíng kèrén.',
    sar: 'في المساء يتحلّق الناس حول النار يغنّون ويرقصون ترحيبًا بالضيوف',
  },
  camel: {
    zh: '双峰驼', py: 'shuāngfēngtuó', ar: 'الجمل ذو السنامين',
    szh: '双峰驼有两个驼峰，耐寒又耐旱。',
    spy: 'Shuāngfēngtuó yǒu liǎng gè tuófēng, nàihán yòu nàihàn.',
    sar: 'للجمل ذي السنامين سنامان على ظهره، ويتحمّل البرد والجفاف',
  },
  eagle: {
    zh: '雄鹰', py: 'xióngyīng', ar: 'النسر',
    szh: '雄鹰是草原的象征，代表勇敢和自由。',
    spy: 'Xióngyīng shì cǎoyuán de xiàngzhēng, dàibiǎo yǒnggǎn hé zìyóu.',
    sar: 'النسر رمزُ السهوب، ويمثّل الشجاعة والحرية',
  },
  deel: {
    zh: '蒙古袍', py: 'Měnggǔpáo', ar: 'الرداء المغولي',
    szh: '蒙古袍宽大保暖，腰间系彩色腰带。',
    spy: 'Měnggǔpáo kuāndà bǎonuǎn, yāojiān jì cǎisè yāodài.',
    sar: 'الرداء المغولي واسع ودافئ، ويُشَدّ عند الخصر بحزام ملوّن',
    theme: 'clothing', src: 'https://en.wikipedia.org/wiki/Deel_(clothing)',
  },
  naicha: {
    zh: '蒙古奶茶', py: 'Měnggǔ nǎichá', ar: 'شاي الحليب المغولي',
    szh: '砖茶煮奶加盐，每餐必喝。',
    spy: 'Zhuānchá zhǔ nǎi jiā yán, měi cān bì hē.',
    sar: 'شاي القوالب يُغلى مع الحليب والملح، ويُشرب مع كل وجبة',
    theme: 'food', src: 'https://zh.wikipedia.org/wiki/蒙古奶茶',
  },
};

// the far proxy opens '<id>.home' (core): same card as the ger, without the theme/actions
CARDS.home = { zh: CARDS.ger.zh, py: CARDS.ger.py, ar: CARDS.ger.ar, szh: CARDS.ger.szh, spy: CARDS.ger.spy, sar: CARDS.ger.sar };

/** Compare mini-cards (all six themes; zh ≤ 12 chars). */
export const COMPARE = {
  home: { zh: '蒙古包：圆形毡房', py: 'Měnggǔbāo: yuánxíng zhānfáng', ar: 'الخيمة المغولية: بيت دائري من اللباد', card: 'ger' },
  food: { zh: '蒙古奶茶：砖茶煮奶', py: 'Měnggǔ nǎichá: zhuānchá zhǔ nǎi', ar: 'شاي الحليب المغولي: شاي القوالب مع الحليب', card: 'naicha' },
  clothing: { zh: '蒙古袍：系彩色腰带', py: 'Měnggǔpáo: jì cǎisè yāodài', ar: 'الرداء المغولي بحزام ملوّن', card: 'deel' },
  music: { zh: '马头琴：琴头雕成马头', py: 'mǎtóuqín: qíntóu diāo chéng mǎtóu', ar: 'كمان رأس الحصان: رأسه على هيئة رأس حصان', card: 'matouqin' },
  festival: { zh: '那达慕：男儿三艺', py: 'Nàdámù: nán’ér sān yì', ar: 'النادام: فنون الرجال الثلاثة', card: 'naadam' },
  sport: { zh: '搏克：蒙古式摔跤', py: 'bókè: Měnggǔshì shuāijiāo', ar: 'البوخ: المصارعة المغولية', card: 'boke' },
};

/** Traveller greeting (PLAN §15.2): zh + pinyin + Arabic pronunciation + meaning; no native script.
 *  赛白努 = Mongolian «sain baina uu», "hello" (lit. "are you well?"):
 *  https://baike.baidu.com/item/%E8%B5%9B%E7%99%BD%E5%8A%AA/3259452 · https://sublearn.com/learn/mn/vocabulary/сайн-байна-уу */
export const GREETING = { zh: '赛白努', py: 'sàibáinǔ', ar: 'سايْن بايْنو', arMeaning: 'مرحبًا، كيف حالك؟', gesture: 'bow' };

/** Hand food for the traveller: 蒙古奶茶 (research/menggu food_festivals.json → https://zh.wikipedia.org/wiki/蒙古奶茶). */
export const TRAVELLER = { food: { key: 'milktea', zh: '奶茶', py: 'nǎichá', ar: 'شاي الحليب' } };

/** Ceremony banner second line. */
export const TROUPE = { zh: '搏克 · 鹰舞', py: 'bókè · yīngwǔ', ar: 'المصارعة المغولية · رقصة النسر' };
