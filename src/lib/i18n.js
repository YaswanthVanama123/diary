// UI language strings (English / Telugu) and date formatting.
import { fromKey } from './dates.js';

const STRINGS = {
  en: {
    appTitle: 'My Diary',
    tapToOpen: 'Tap the diary to open it',
    placeholder: 'Dear diary, today…',
    words: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
    saved: 'Saved',
    saving: 'Saving…',
    listening: 'Listening… speak in English',
    listeningShort: 'Listening',
    startVoice: 'Speak to write',
    stopVoice: 'Stop voice typing',
    today: 'Today',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    calendar: 'Calendar',
    backToPage: 'Back to page',
    monthCount: (n) => (n === 1 ? '1 page written this month' : `${n} pages written this month`),
    streak: (n) => (n === 1 ? '1 day writing streak' : `${n} day writing streak`),
    noStreak: 'Write today to start a streak',
    howAreYou: 'How do you feel?',
    moods: { happy: 'Happy', calm: 'Calm', okay: 'Okay', sad: 'Sad', angry: 'Angry' },
    night: 'Switch to night lamp',
    day: 'Switch to daylight',
    menu: 'More options',
    export: 'Download backup',
    import: 'Restore from backup',
    close: 'Close the diary',
    help: 'Voice commands',
    imported: (n) => (n === 1 ? 'Restored 1 page' : `Restored ${n} pages`),
    importNothing: 'Backup restored — nothing new to add',
    importFailed: 'That file is not a diary backup',
    exported: 'Backup downloaded',
    voiceUnsupported: 'Voice typing needs Chrome, Edge or Safari. You can still type.',
    micDenied: 'Microphone permission was denied. Allow it in the browser settings.',
    voiceNetwork: 'Voice typing needs an internet connection.',
    voiceLang: (name, ios) =>
      ios
        ? `iPhone doesn't let websites recognise ${name} speech yet. Tap the page and use the 🎤 on your keyboard instead.`
        : `This browser can't recognise ${name} speech on this device. Tap the mic again to use your keyboard's 🎤, or on Android use Chrome with the Google app updated.`,
    voiceKeyboard: (name, ios) => `To speak ${name}, tap the 🎤 on your keyboard. ${ios ? 'iPhone' : 'This browser'} doesn't recognise ${name} speech for websites yet.`,
    voiceKeyboardClosed: (name) => `Tap the page, then use the 🎤 on your keyboard to speak ${name}.`,
    voiceTap: 'Voice typing paused — tap the mic to keep talking.',
    langNames: { en: 'English', te: 'Telugu' },
    nextPageCorner: 'Turn to next day',
    prevPageCorner: 'Turn to previous day',
    langLabel: 'Writing language',
    page: 'Page',
    helpTitle: 'Speak naturally — I write it down',
    helpIntro: 'Tap the microphone and talk. Pause anytime. Say these words to control writing:',
    helpRows: [
      ['“new line”', 'Start a new line'],
      ['“new paragraph”', 'Leave a blank line'],
      ['“full stop”, “comma”, “question mark”', 'Punctuation'],
      ['“delete that”', 'Remove what was just written'],
      ['“next page” / “previous page”', 'Turn the page'],
      ['“stop listening”', 'Turn the microphone off'],
    ],
    helpTe: 'In తెలుగు: “కొత్త లైన్”, “ఫుల్ స్టాప్”, “కామా”, “తీసేయ్”, “ఆపు”',
    helpNote: 'Your pages are saved only on this device. Download a backup from the menu now and then.',
    gotIt: 'Got it',
    noWebgl: '3D is not available on this device, showing a simple diary instead.',
    loading: 'Opening your diary…',
  },
  te: {
    appTitle: 'నా డైరీ',
    tapToOpen: 'డైరీ తెరవడానికి తాకండి',
    placeholder: 'ప్రియమైన డైరీ, ఈ రోజు…',
    words: (n) => `${n} పదాలు`,
    saved: 'సేవ్ అయింది',
    saving: 'సేవ్ అవుతోంది…',
    listening: 'వింటున్నాను… తెలుగులో మాట్లాడండి',
    listeningShort: 'వింటున్నాను',
    startVoice: 'మాట్లాడి రాయండి',
    stopVoice: 'వాయిస్ టైపింగ్ ఆపండి',
    today: 'ఈ రోజు',
    prevDay: 'మునుపటి రోజు',
    nextDay: 'తర్వాతి రోజు',
    calendar: 'క్యాలెండర్',
    backToPage: 'పేజీకి వెళ్ళండి',
    monthCount: (n) => (n === 1 ? 'ఈ నెలలో 1 పేజీ రాశారు' : `ఈ నెలలో ${n} పేజీలు రాశారు`),
    streak: (n) => (n === 1 ? 'ఈ రోజు రాశారు — వరుస మొదలైంది' : `${n} రోజులుగా వరుసగా రాస్తున్నారు`),
    noStreak: 'ఈ రోజు రాసి వరుస మొదలుపెట్టండి',
    howAreYou: 'మీ మనసు ఎలా ఉంది?',
    moods: { happy: 'సంతోషం', calm: 'ప్రశాంతం', okay: 'పర్వాలేదు', sad: 'బాధ', angry: 'కోపం' },
    night: 'రాత్రి దీపం',
    day: 'పగటి వెలుగు',
    menu: 'మరిన్ని',
    export: 'బ్యాకప్ డౌన్‌లోడ్ చేయండి',
    import: 'బ్యాకప్ నుండి తిరిగి తెచ్చుకోండి',
    close: 'డైరీ మూసివేయండి',
    help: 'వాయిస్ ఆదేశాలు',
    imported: (n) => `${n} పేజీలు తిరిగి వచ్చాయి`,
    importNothing: 'బ్యాకప్ తెరిచాం — కొత్తగా చేర్చేది ఏమీ లేదు',
    importFailed: 'ఈ ఫైల్ డైరీ బ్యాకప్ కాదు',
    exported: 'బ్యాకప్ డౌన్‌లోడ్ అయింది',
    voiceUnsupported: 'వాయిస్ టైపింగ్‌కు Chrome, Edge లేదా Safari కావాలి. మీరు టైప్ చేయవచ్చు.',
    micDenied: 'మైక్ అనుమతి ఇవ్వలేదు. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి.',
    voiceNetwork: 'వాయిస్ టైపింగ్‌కు ఇంటర్నెట్ కావాలి.',
    voiceLang: (name, ios) =>
      ios
        ? `iPhone లో వెబ్‌సైట్లకు ఇంకా ${name} మాటల గుర్తింపు లేదు. పేజీని తాకి, కీబోర్డ్‌లోని 🎤 వాడండి.`
        : `ఈ బ్రౌజర్ ఈ పరికరంలో ${name} మాటలను గుర్తించలేదు. కీబోర్డ్ 🎤 కోసం మైక్‌ను మళ్ళీ తాకండి, లేదా Android లో Google యాప్ అప్‌డేట్ చేసి Chrome వాడండి.`,
    voiceKeyboard: (name, ios) => `${name}‌లో మాట్లాడాలంటే కీబోర్డ్‌లోని 🎤 నొక్కండి. ${ios ? 'iPhone' : 'ఈ బ్రౌజర్'} వెబ్‌సైట్లకు ఇంకా ${name} మాటల గుర్తింపు ఇవ్వడం లేదు.`,
    voiceKeyboardClosed: (name) => `పేజీని తాకి, కీబోర్డ్‌లోని 🎤 తో ${name}‌లో మాట్లాడండి.`,
    voiceTap: 'వాయిస్ టైపింగ్ ఆగింది — కొనసాగించడానికి మైక్ తాకండి.',
    langNames: { en: 'ఇంగ్లీష్', te: 'తెలుగు' },
    nextPageCorner: 'తర్వాతి రోజుకు తిప్పండి',
    prevPageCorner: 'మునుపటి రోజుకు తిప్పండి',
    langLabel: 'రాసే భాష',
    page: 'పేజీ',
    helpTitle: 'మామూలుగా మాట్లాడండి — నేను రాస్తాను',
    helpIntro: 'మైక్ తాకి మాట్లాడండి. రాతను నియంత్రించడానికి ఈ మాటలు చెప్పండి:',
    helpRows: [
      ['“కొత్త లైన్”', 'కొత్త లైన్ మొదలు'],
      ['“కొత్త పేరా”', 'ఖాళీ లైన్ వదలండి'],
      ['“ఫుల్ స్టాప్”, “కామా”, “ప్రశ్నార్థకం”', 'విరామ చిహ్నాలు'],
      ['“తీసేయ్”', 'ఇప్పుడే రాసింది తీసేయండి'],
      ['“తర్వాతి పేజీ” / “మునుపటి పేజీ”', 'పేజీ తిప్పండి'],
      ['“ఆపు”', 'మైక్ ఆపండి'],
    ],
    helpTe: 'English లో: “new line”, “full stop”, “comma”, “delete that”, “stop listening”',
    helpNote: 'మీ పేజీలు ఈ పరికరంలో మాత్రమే ఉంటాయి. అప్పుడప్పుడు మెనూ నుండి బ్యాకప్ తీసుకోండి.',
    gotIt: 'సరే',
    noWebgl: 'ఈ పరికరంలో 3D అందుబాటులో లేదు, సాధారణ డైరీ చూపిస్తున్నాం.',
    loading: 'మీ డైరీ తెరుస్తున్నాం…',
  },
};

export const QUOTES = {
  en: [
    'Every day is a fresh page.',
    'Write it down, and let your heart breathe.',
    'Small steps make long journeys.',
    'Be gentle with yourself today.',
    'Gratitude turns what we have into enough.',
    'Memories are the diary we all carry.',
    'Some days are for growing quietly.',
  ],
  te: [
    'ప్రతి రోజూ ఒక కొత్త పేజీ.',
    'రాసేయండి, మనసు తేలికపడుతుంది.',
    'చిన్న అడుగులే పెద్ద ప్రయాణాలు.',
    'ఈ రోజు మీ పట్ల మీరు దయగా ఉండండి.',
    'కృతజ్ఞత ఉన్నదాన్నే సరిపడేలా చేస్తుంది.',
    'జ్ఞాపకాలే మనం మోసుకెళ్ళే డైరీ.',
    'కొన్ని రోజులు నిశ్శబ్దంగా ఎదగడానికే.',
  ],
};

let lang = 'te';
const listeners = new Set();

export const getLang = () => lang;
export const locale = () => (lang === 'te' ? 'te-IN' : 'en-IN');

export function setLang(next) {
  lang = next === 'te' ? 'te' : 'en';
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn(lang));
}

export const onLangChange = (fn) => listeners.add(fn);

/** Look up a string; function entries are called with the args. */
export function t(name, ...args) {
  const v = STRINGS[lang][name] ?? STRINGS.en[name];
  return typeof v === 'function' ? v(...args) : v;
}

const fmtCache = new Map();
function fmt(opts) {
  const id = locale() + JSON.stringify(opts);
  if (!fmtCache.has(id)) fmtCache.set(id, new Intl.DateTimeFormat(locale(), opts));
  return fmtCache.get(id);
}

export const weekdayLong = (key) => fmt({ weekday: 'long' }).format(fromKey(key));
export const dateLong = (key) => fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(fromKey(key));
export const monthYear = (year, month) => fmt({ month: 'long', year: 'numeric' }).format(new Date(year, month, 1, 12));
export const monthLong = (key) => fmt({ month: 'long' }).format(fromKey(key));

/** Sunday-first narrow weekday initials for the calendar. */
export function weekdayInitials() {
  const f = fmt({ weekday: lang === 'te' ? 'narrow' : 'short' });
  const out = [];
  for (let i = 0; i < 7; i++) out.push(f.format(new Date(2023, 0, 1 + i, 12))); // 1 Jan 2023 is a Sunday
  return lang === 'te' ? out : out.map((s) => s.slice(0, 2));
}

export function quoteFor(key) {
  const list = QUOTES[lang];
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
