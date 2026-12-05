// Music strings + soundtrack data (wave 4, AUDIO-ENGINE). Visible text only zh / pinyin / Arabic.
// SOUNDTRACK: original piece rendered offline by tools/world/w4-audio-soundtrack.mjs (D major pentatonic, 72 BPM, 64 bars).
// The file holds the loop plus `overlap` seconds (= the loop's first seconds) so two <audio> elements can crossfade gaplessly.
export const SOUNDTRACK = { file: 'assets/audio/soundtrack.m4a', loop: 213.3333333, overlap: 6 };

// real recordings (AUDIO-SOURCES): assets/audio/culture/index.json → {cardId: {file, title:{zh,py,ar}, license, sourceUrl, author}}
export const CULTURE_DIR = 'assets/audio/culture/';

// card id → culture voice (features/music.js) for the procedural fallback when a clip is missing
export const CULTURE_OF = {
  'weiwuer.dutar': 'weiwuer', 'menggu.matouqin': 'menggu', 'han.luogu': 'han', 'hui.huaer': 'hui', 'zang.guozhuang': 'zang', 'man.dangu': 'man',
};

// "now playing" titles for the procedural fallback (marked 示意 · illustrative, so nobody takes it for a recording)
export const FALLBACK = {
  weiwuer: { zh: '都塔尔与手鼓（示意）', py: 'Dūtǎ’ěr yǔ shǒugǔ (shìyì)', ar: 'الدوتار والدف (أداء توضيحي)' },
  menggu: { zh: '马头琴长调（示意）', py: 'Mǎtóuqín chángdiào (shìyì)', ar: 'كمان رأس الحصان والأغنية الطويلة (أداء توضيحي)' },
  han: { zh: '锣鼓与唢呐（示意）', py: 'Luógǔ yǔ suǒnà (shìyì)', ar: 'الطبول والصنوج ومزمار السونا (أداء توضيحي)' },
  hui: { zh: '花儿与口弦（示意）', py: 'Huā’ér yǔ kǒuxián (shìyì)', ar: 'أغاني الهوا أر والقيثارة الفموية (أداء توضيحي)' },
  zang: { zh: '锅庄与扎木聂（示意）', py: 'Guōzhuāng yǔ zhāmùniè (shìyì)', ar: 'رقصة الدائرة وعود الدرانيين (أداء توضيحي)' },
  man: { zh: '单鼓与腰铃（示意）', py: 'Dāngǔ yǔ yāolíng (shìyì)', ar: 'الطبل الواحد وأجراس الخصر (أداء توضيحي)' },
};

export const PLAY_STR = {
  nowPlaying: { zh: '正在播放', py: 'zhèngzài bōfàng', ar: 'يُعزف الآن' },
  stop: { zh: '停止', py: 'tíngzhǐ', ar: 'إيقاف' },
  play: { zh: '播放', py: 'bōfàng', ar: 'تشغيل' },
  source: { zh: '来源', ar: 'المصدر' },
};
