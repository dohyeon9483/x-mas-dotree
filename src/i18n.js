// 한국어 / 영어 문구
// - 처음 언어: 직접 고른 언어(저장됨) → 없으면 브라우저 언어 (한국어가 아니면 영어)
// - HTML은 data-i18n(글자), data-i18n-ph(placeholder), data-i18n-aria(aria-label) 속성으로 바꿈
// - 바꾸면 onLang()에 등록한 함수들이 다시 그림 (새로고침 없음)

const KEY = 'dotree:lang';

const DICT = {
  ko: {
    'meta.title': '도트리 · 나만의 크리스마스 트리 QR',
    'canvas.aria': '크리스마스 트리',
    close: '닫기',
    'music.on': '♪ 음악 켜기',
    'music.tap': '♪ 화면을 누르면 음악이 나와요',
    'music.playing': '♪ 재생 중',
    'preview.bar': '👀 받는 사람에게 이렇게 보여요',
    'preview.exit': '← 꾸미기로 돌아가기',
    'vs.tree': '🎄 트리',
    'vs.qr': '▦ QR',
    'card.make': '나도 트리 만들기',
    'card.merry': '메리 크리스마스!',
    'card.tap': '트리를 탭해보세요 ✦',
    'sec.color': '컬러',
    'sec.deco': '장식 붙이기',
    'tool.deco': '붙이기',
    'tool.erase': '지우개',
    'tool.rotate': '돌려보기',
    'cardText.ph': '카드에 쓸 말 (20자) → 트리를 눌러 붙이기',
    undo: '↶ 되돌리기',
    auto: '🎲 자동 꾸미기',
    clearDecos: '모두 떼기',
    'sec.tree': '트리',
    topper: '꼭대기',
    'top.star': '별',
    'top.heart': '하트',
    'top.none': '없음',
    'sec.music': '음악',
    'music.note': '고른 곡이 반복해서 나오고, 받는 사람에게도 들려요. 다시 누르면 음악 없이 보내요.',
    'sec.msg': '받는 사람에게 보일 메시지',
    'to.ph': '받는 사람 (예: 지민)',
    'msg.ph': '전하고 싶은 말 (최대 60자)',
    'from.ph': '보내는 사람',
    'qr.show': 'QR로 보기',
    'qr.back': '트리로 돌아가기',
    share: '공유하기',
    'share.note': '공유 링크는 크리스마스까지 열려요 🎄',
    'card.until': '크리스마스까지 열 수 있는 카드예요 🎄',
    'intro.to': '{to}에게 크리스마스 카드가 도착했어요',
    'intro.arrived': '크리스마스 카드가 도착했어요',
    'intro.tap': '눌러서 열기 ✦',
    expired: '열어보려던 카드는 크리스마스가 지나 사라졌어요. 대신 나만의 트리를 만들어 보세요 🎄',
    preview: '미리보기',
    save: 'QR 이미지 저장',
    'letter.empty': '메시지를 쓰면 여기에 편지로 보여요',
    'hint.envelope': '봉투를 누르면 메시지가 열려요',
    'note.empty': '(빈 카드)',
    'toast.cardFirst': '카드에 쓸 말을 먼저 적어주세요',
    'toast.cardMax': '메시지 카드는 {n}장까지 붙일 수 있어요',
    'toast.decoMax': '장식은 {n}개까지 붙일 수 있어요',
    'toast.saved': 'QR 이미지를 저장했어요 · 카톡엔 링크도 같이 보내면 바로 열려요',
    'toast.copiedShare': '공유 문구와 링크를 복사했어요 · 카톡에 붙여넣기 하세요',
    'toast.copyFail': '복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요',
    'toast.previewMake': '받는 사람은 여기서 자기 트리를 만들러 가요',
    decoCount: '장식 {d}/{dm} · 카드 {c}/{cm}',
    qrDense: '장식·메시지가 많을수록 QR이 촘촘해져요',
    'share.title': '도트리 크리스마스 카드',
    'share.text': '크리스마스 트리 카드가 도착했어요 🎄',
    'share.to': '{to}에게 ',
    'title.from': '{from}님의 크리스마스 트리 · 도트리',
    'title.view': '크리스마스 트리 · 도트리',
    'export.scan': '카메라로 스캔하면 트리와 함께 열려요',
    'export.made': 'made with 도트리',
    'lang.toggle': 'English',
    'lang.aria': 'Switch to English',
  },
  en: {
    'meta.title': 'Dotree · Your Pixel Christmas Tree QR',
    'canvas.aria': 'Christmas tree',
    close: 'Close',
    'music.on': '♪ Play music',
    'music.tap': '♪ Tap the screen for music',
    'music.playing': '♪ Playing',
    'preview.bar': '👀 This is what they’ll see',
    'preview.exit': '← Back to decorating',
    'vs.tree': '🎄 Tree',
    'vs.qr': '▦ QR',
    'card.make': 'Make my own tree',
    'card.merry': 'Merry Christmas!',
    'card.tap': 'Tap the tree ✦',
    'sec.color': 'Colors',
    'sec.deco': 'Ornaments',
    'tool.deco': 'Place',
    'tool.erase': 'Erase',
    'tool.rotate': 'Rotate',
    'cardText.ph': 'Card message (20 chars) → tap the tree',
    undo: '↶ Undo',
    auto: '🎲 Auto decorate',
    clearDecos: 'Remove all',
    'sec.tree': 'Tree',
    topper: 'Topper',
    'top.star': 'Star',
    'top.heart': 'Heart',
    'top.none': 'None',
    'sec.music': 'Music',
    'music.note': 'Your pick plays on repeat — they’ll hear it too. Tap it again for no music.',
    'sec.msg': 'Your message',
    'to.ph': 'To (e.g. Alex)',
    'msg.ph': 'Your message (up to 60 chars)',
    'from.ph': 'From',
    'qr.show': 'Turn into QR',
    'qr.back': 'Back to tree',
    share: 'Share',
    'share.note': 'Shared links stay open until Christmas 🎄',
    'card.until': 'This card stays open until Christmas 🎄',
    'intro.to': 'A Christmas card for {to}',
    'intro.arrived': 'A Christmas card for you',
    'intro.tap': 'Tap to open ✦',
    expired: 'That card has expired (cards last until Christmas). Why not make your own tree? 🎄',
    preview: 'Preview',
    save: 'Save QR image',
    'letter.empty': 'Your message will show here as a letter',
    'hint.envelope': 'Tap an envelope to read the message',
    'note.empty': '(empty card)',
    'toast.cardFirst': 'Write your card message first',
    'toast.cardMax': 'You can add up to {n} message cards',
    'toast.decoMax': 'You can add up to {n} ornaments',
    'toast.saved': 'QR image saved · send the link too so it opens right away',
    'toast.copiedShare': 'Message and link copied · paste it in your chat',
    'toast.copyFail': 'Couldn’t copy. Please copy the link from the address bar',
    'toast.previewMake': 'This is where they go to make their own tree',
    decoCount: 'Ornaments {d}/{dm} · Cards {c}/{cm}',
    qrDense: 'More ornaments and text make the QR denser',
    'share.title': 'Dotree Christmas card',
    'share.text': 'A Christmas tree card for you 🎄',
    'share.to': 'To {to} — ',
    'title.from': '{from}’s Christmas tree · Dotree',
    'title.view': 'Christmas tree · Dotree',
    'export.scan': 'Scan with your camera to open the tree',
    'export.made': 'made with Dotree',
    'lang.toggle': '한국어',
    'lang.aria': '한국어로 보기',
    // 이름들
    'pal.classic': 'Classic', 'pal.blush': 'Blush', 'pal.silver': 'Silver', 'pal.midnight': 'Midnight',
    'pal.mint': 'Mint', 'pal.neon': 'Neon', 'pal.snowy': 'Snowy', 'pal.retro': 'Retro',
    'orn.bauble': 'Bauble', 'orn.bulb': 'Bulb', 'orn.ginger': 'Gingerbread', 'orn.bell': 'Bell',
    'orn.cane': 'Candy cane', 'orn.gift': 'Gift', 'orn.stocking': 'Stocking', 'orn.bow': 'Bow',
    'orn.snowman': 'Snowman', 'orn.flake': 'Snowflake', 'orn.star': 'Star', 'orn.pinecone': 'Pinecone',
    'orn.holly': 'Holly', 'orn.candy': 'Candy', 'orn.hat': 'Santa hat', 'orn.deer': 'Reindeer',
    'orn.card': 'Message card',
    'song.jingle': 'Jingle Bells', 'song.wewish': 'We Wish You a Merry Christmas', 'song.deck': 'Deck the Halls',
    'song.silent': 'Silent Night', 'song.otree': 'O Christmas Tree', 'song.joy': 'Joy to the World',
    'song.angels': 'Angels We Have Heard on High', 'song.noel': 'The First Noel', 'song.auld': 'Auld Lang Syne',
  },
};

function detect() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {}
  return /^ko\b/i.test(navigator.language || '') ? 'ko' : 'en';
}

let lang = detect();
const listeners = [];

export const getLang = () => lang;

// 문구 가져오기: {이름} 자리에 값을 넣음. 영어에 없으면 한국어, 그것도 없으면 fallback
export function t(key, vars = {}, fallback) {
  const s = DICT[lang][key] ?? DICT.ko[key] ?? fallback ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// 데이터 이름 (컬러·장식·곡): 영어일 때만 사전에서, 한국어는 원래 이름
export const nameOf = (kind, id, koName) => (lang === 'en' ? t(`${kind}.${id}`, {}, koName) : koName);

export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

export function onLang(fn) { listeners.push(fn); }

export function setLang(next) {
  if (next === lang) return;
  lang = next;
  try { localStorage.setItem(KEY, lang); } catch {}
  applyStatic();
  listeners.forEach((fn) => fn());
}
