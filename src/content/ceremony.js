// 盛典 · المهرجان الكبير — every visible ceremony string (ceremony agent, W2). Registered under the namespace 'ceremony'.
// Region names / troupe titles come from contracts.REGIONS + content/<id>.js TROUPE; emblem names from contracts.CEREMONY.EMBLEMS.
// Arabic lines: MSA, no trailing period. Pinyin with tone marks.
export const CARDS = {};

export const STR = {
  title: { zh: '盛典', py: 'shèngdiǎn', ar: 'المهرجان الكبير' },
  open: { zh: '开幕', py: 'kāimù', ar: 'الافتتاح' },
  thanks: { zh: '谢谢', py: 'xièxie', ar: 'شكرًا' },
  // closing line (no slogans): an invitation to keep exploring
  closing: { zh: '谢谢观看，一起去集市逛逛吧', py: 'Xièxie guānkàn, yìqǐ qù jíshì guàngguang ba', ar: 'شكرًا على المشاهدة، هيا نتجوّل معًا في السوق' },
  // finale line under the ring dance
  finale: { zh: '六个民族，同跳一支舞', py: 'Liù gè mínzú, tóng tiào yì zhī wǔ', ar: 'ستة شعوب ترقص رقصة واحدة' },
  // host-only status chip (audience phones never see it)
  chipOn: { zh: '已连接', ar: 'متصل' },
  chipOff: { zh: '未连接', ar: 'غير متصل' },
  chipMs: { zh: '毫秒', ar: 'ميلي ثانية' },
  chipKey: { zh: '密钥不符', ar: 'المفتاح غير مطابق' },
  chipStop: { zh: '长按停止', ar: 'اضغط مطولًا للإيقاف' },
};
