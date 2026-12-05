// Every core UI string: simplified Chinese (+ pinyin with tone marks where shown) and MSA Arabic. No other language is visible.
// Region / market / feature strings live in src/content/*.js.

export const STR = {
  title: { zh: '民族', py: 'Mínzú', ar: 'ستة شعوب، عالم واحد', subZh: '六个民族 · 一个世界' },
  loading: { zh: '加载中', ar: 'جارٍ التحميل' },
  skip: { zh: '跳过', ar: 'تخطَّ' },
  close: { zh: '关闭', ar: 'إغلاق' },
  hint: { zh: '轻触任何东西来探索 · 拖动旋转视角', ar: 'المس أي شيء لاستكشافه · اسحب لتدوير المشهد' },
  dock: {
    map: { zh: '地图', ar: 'الخريطة' },
    compare: { zh: '对比', ar: 'مقارنة' },
    traveller: { zh: '旅人', ar: 'المسافر' },
    ceremony: { zh: '盛典', ar: 'المهرجان' },
    sound: { zh: '声音', ar: 'الصوت' },
  },
  menu: { zh: '去哪里', py: 'qù nǎlǐ', ar: 'إلى أين' },
  night: { zh: '夜晚', ar: 'الليل' },
  dusk: { zh: '黄昏', ar: 'الغروب' },
  home: { zh: '复位', ar: 'العودة' },
  tapToJoin: { zh: '轻触开启声音', ar: 'المس لتشغيل الصوت' },
  // countdown digits 1..10
  digitsZh: ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'],
  digitsAr: ['', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠'],
};

/** Fill static DOM text from STR: elements with data-i18n="path.to.key" (zh/ar/py chosen by data-f, default zh). */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const v = el.dataset.i18n.split('.').reduce((o, k) => (o ? o[k] : undefined), STR);
    if (v == null) continue;
    el.textContent = typeof v === 'string' ? v : v[el.dataset.f || 'zh'] || '';
  }
  for (const el of root.querySelectorAll('[data-i18n-label]')) {
    const v = el.dataset.i18nLabel.split('.').reduce((o, k) => (o ? o[k] : undefined), STR);
    if (v) el.setAttribute('aria-label', `${v.zh} · ${v.ar}`);
  }
}
