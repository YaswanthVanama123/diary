// Voice typing using the Web Speech API, in English (en-IN) or Telugu (te-IN).
// Spoken commands ("new line", "full stop", "ఆపు" …) are interpreted here.

const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const voiceSupported = () => Boolean(Recognition);

export const SPEECH_LANG = { en: 'en-IN', te: 'te-IN' };

// Whole-utterance commands. Only matched when the user says just the command.
const COMMANDS = {
  stop: ['stop listening', 'stop dictation', 'stop recording', 'stop voice typing', 'ఆపు', 'ఆపేయ్', 'ఆపేయి', 'ఆపండి', 'ఆపేయండి', 'వినడం ఆపు'],
  undo: ['delete that', 'undo', 'undo that', 'scratch that', 'remove that', 'తీసేయ్', 'తీసేయి', 'తీసేయండి', 'తొలగించు', 'తొలగించండి', 'డిలీట్'],
  next: ['next page', 'next day', 'తర్వాతి పేజీ', 'తరువాతి పేజీ', 'తర్వాత పేజీ', 'తర్వాతి రోజు', 'నెక్స్ట్ పేజ్'],
  prev: ['previous page', 'previous day', 'last page', 'ముందు పేజీ', 'మునుపటి పేజీ', 'మునుపటి రోజు', 'వెనుక పేజీ', 'వెనక్కి'],
  today: ["go to today", "today's page", 'ఈ రోజు పేజీ', 'ఈరోజు పేజీ'],
};

// Inline dictation words → characters. Applied anywhere in an utterance.
const INLINE = [
  { words: ['new paragraph', 'next paragraph', 'కొత్త పేరా', 'కొత్త పేరాగ్రాఫ్', 'న్యూ పేరా', 'న్యూ పేరాగ్రాఫ్'], out: '\n\n' },
  { words: ['new line', 'next line', 'కొత్త లైన్', 'కొత్త లైను', 'కొత్త వరుస', 'న్యూ లైన్', 'నెక్స్ట్ లైన్'], out: '\n' },
  { words: ['full stop', 'ఫుల్ స్టాప్', 'ఫుల్‌స్టాప్', 'ఫుల్స్టాప్', 'పూర్ణ విరామం'], out: '.' },
  { words: ['question mark', 'ప్రశ్నార్థకం', 'ప్రశ్నార్థక గుర్తు', 'క్వశ్చన్ మార్క్'], out: '?' },
  { words: ['exclamation mark', 'exclamation point', 'ఆశ్చర్యార్థకం', 'ఎక్స్‌క్లమేషన్ మార్క్'], out: '!' },
  { words: ['comma', 'కామా', 'కామ'], out: ',' },
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Telugu letters are not \w in JS, so build boundaries by hand.
const BOUND_BEFORE = '(?:^|\\s+)';
const BOUND_AFTER = '(?=$|\\s|[.,!?])';

const INLINE_RES = INLINE.map(({ words, out }) => ({
  re: new RegExp(`${BOUND_BEFORE}(?:${words.map(escapeRe).join('|')})${BOUND_AFTER}\\s*`, 'giu'),
  out,
}));

const normalise = (s) => s.toLowerCase().replace(/[.,!?।]+/g, '').replace(/\s+/g, ' ').trim();

/**
 * Turn a final recognition result into either a command or text to insert.
 * @returns {{kind:'command', name:string} | {kind:'text', text:string} | null}
 */
export function parseTranscript(raw) {
  const said = normalise(raw);
  if (!said) return null;
  for (const [name, phrases] of Object.entries(COMMANDS)) {
    if (phrases.includes(said)) return { kind: 'command', name };
  }
  let text = ` ${raw.trim()}`;
  for (const { re, out } of INLINE_RES) {
    // Punctuation hugs the previous word; line breaks swallow surrounding spaces.
    text = text.replace(re, out === '\n' || out === '\n\n' ? out : `${out} `);
  }
  text = text
    .replace(/[ \t]+([.,!?])/g, '$1')
    .replace(/([.,!?])(?=[^\s.,!?])/g, '$1 ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/[ \t]{2,}/g, ' ');
  text = text.replace(/^ +/, '').replace(/ +$/, '');
  return text ? { kind: 'text', text } : null;
}

/**
 * Join dictated text onto existing text before the caret: handles spacing and
 * (for English) capitalisation of sentence starts.
 */
export function joinDictation(before, text, lang) {
  let out = text;
  const startsWithPunct = /^[.,!?]/.test(out);
  const startsWithBreak = out.startsWith('\n');
  let trimBefore = 0;
  if (startsWithPunct || startsWithBreak) {
    const m = before.match(/[ \t]+$/);
    if (m) trimBefore = m[0].length;
  } else if (before && !/\s$/.test(before)) {
    out = ` ${out}`;
  }
  if (lang === 'en') {
    const prev = before.slice(0, before.length - trimBefore).trimEnd();
    const sentenceStart = !prev || /[.!?]$/.test(prev) || /\n\s*$/.test(before);
    if (sentenceStart) out = out.replace(/^(\s*)([a-z])/, (_, s, c) => s + c.toUpperCase());
    out = out
      .replace(/([.!?]\s+|\n)([a-z])/g, (_, p, c) => p + c.toUpperCase())
      .replace(/\bi\b/g, 'I');
  }
  return { text: out, trimBefore };
}

export class VoiceInput {
  constructor({ onInterim, onFinal, onCommand, onState, onError }) {
    Object.assign(this, { onInterim, onFinal, onCommand, onState, onError });
    this.want = false;
    this.rec = null;
    this.lang = 'en';
    this.quickEnds = 0;
    this.retries = 0;
    // Languages that have started successfully at least once in this listening run.
    this.okLangs = new Set();
  }

  get listening() {
    return this.want;
  }

  start(lang = this.lang) {
    if (!Recognition) {
      this.onError?.('unsupported', lang);
      return;
    }
    this.lang = lang;
    this.want = true;
    this.quickEnds = 0;
    this.retries = 0;
    this.okLangs.clear();
    this.onState?.(true);
    this.spawn();
  }

  stop() {
    this.want = false;
    this.onInterim?.('');
    const rec = this.rec;
    this.rec = null;
    try {
      rec?.stop();
    } catch {
      /* already stopped */
    }
    this.onState?.(false);
  }

  /**
   * Switch language while listening. Must be called from the user's tap:
   * mobile browsers only allow starting recognition inside a user gesture,
   * so the new recogniser is started right now instead of after the old one ends.
   */
  setLang(lang) {
    if (lang === this.lang) return;
    this.lang = lang;
    if (!this.want) return;
    this.detach(this.rec);
    this.rec = null;
    this.onInterim?.('');
    this.quickEnds = 0;
    this.retries = 0;
    this.spawn();
  }

  /** Silence and abort a recogniser we no longer want events from. */
  detach(rec) {
    if (!rec) return;
    rec.onresult = rec.onerror = rec.onend = rec.onstart = null;
    try {
      rec.abort();
    } catch {
      /* already ended */
    }
  }

  /** Work out why the browser refused, instead of always blaming the permission. */
  async diagnose(error, lang) {
    if (error === 'language-not-supported') return 'lang';
    if (error === 'network') return 'network';
    // It worked moments ago in this language: an automatic restart was refused
    // because it did not come from a tap (common on phones).
    if (this.okLangs.has(lang)) return 'tap';
    let state = 'unknown';
    try {
      state = (await navigator.permissions.query({ name: 'microphone' })).state;
    } catch {
      /* Permissions API not available (e.g. older Safari) */
    }
    if (state === 'denied') return 'denied';
    // The microphone is allowed (or another language just worked), so the
    // speech service refused this language on this device.
    if (state === 'granted' || this.okLangs.size > 0 || error === 'service-not-allowed') return 'lang';
    return 'denied';
  }

  spawn() {
    const rec = new Recognition();
    const lang = this.lang;
    rec.lang = SPEECH_LANG[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const startedAt = performance.now();
    let done = 0; // final results already handled in this session

    rec.onstart = () => {
      this.okLangs.add(lang);
      this.retries = 0;
    };

    rec.onresult = (e) => {
      // Walk all results and handle each final one exactly once. Some Android
      // builds report a wrong resultIndex, which would otherwise repeat text.
      let interim = '';
      for (let i = done; i < e.results.length; i++) {
        const r = e.results[i];
        const said = r[0].transcript;
        if (r.isFinal && i === done) {
          done = i + 1;
          const parsed = parseTranscript(said);
          if (parsed?.kind === 'command') this.onCommand?.(parsed.name);
          else if (parsed) this.onFinal?.(parsed.text);
        } else if (!r.isFinal) {
          interim += said;
        }
      }
      this.onInterim?.(interim.trim());
    };

    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      const fatal = ['not-allowed', 'service-not-allowed', 'language-not-supported', 'network'].includes(e.error);
      if (!fatal) return;
      // Stop synchronously so onend cannot restart, then explain what happened.
      this.stop();
      this.diagnose(e.error, lang).then((code) => this.onError?.(code, lang));
    };

    rec.onend = () => {
      if (this.rec !== rec) return;
      this.rec = null;
      if (!this.want) return;
      // Browsers end sessions after silence; keep listening until the user stops.
      this.quickEnds = performance.now() - startedAt < 1000 ? this.quickEnds + 1 : 0;
      if (this.quickEnds > 4) {
        this.stop();
        return;
      }
      setTimeout(() => this.want && !this.rec && this.spawn(), 120);
    };

    this.rec = rec;
    try {
      rec.start();
    } catch {
      // The previous session may still be shutting down: retry briefly.
      this.rec = null;
      if (++this.retries <= 3) setTimeout(() => this.want && !this.rec && this.spawn(), 250);
      else this.stop();
    }
  }
}
