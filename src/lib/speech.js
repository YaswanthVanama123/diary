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
  }

  get listening() {
    return this.want;
  }

  start(lang = this.lang) {
    if (!Recognition) {
      this.onError?.('unsupported');
      return;
    }
    this.lang = lang;
    this.want = true;
    this.quickEnds = 0;
    this.onState?.(true);
    this.spawn();
  }

  stop() {
    this.want = false;
    this.onInterim?.('');
    try {
      this.rec?.stop();
    } catch {
      /* already stopped */
    }
    this.onState?.(false);
  }

  /** Switch language while listening by restarting the recogniser. */
  setLang(lang) {
    this.lang = lang;
    if (this.want && this.rec) {
      try {
        this.rec.abort();
      } catch {
        /* restarted in onend */
      }
    }
  }

  spawn() {
    const rec = new Recognition();
    rec.lang = SPEECH_LANG[this.lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const startedAt = performance.now();

    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const said = r[0].transcript;
        if (r.isFinal) {
          const parsed = parseTranscript(said);
          if (parsed?.kind === 'command') this.onCommand?.(parsed.name);
          else if (parsed) this.onFinal?.(parsed.text);
        } else {
          interim += said;
        }
      }
      this.onInterim?.(interim.trim());
    };

    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      const map = {
        'not-allowed': 'denied',
        'service-not-allowed': 'denied',
        network: 'network',
        'language-not-supported': 'lang',
      };
      this.onError?.(map[e.error] || e.error);
      if (map[e.error]) this.stop();
    };

    rec.onend = () => {
      if (this.rec === rec) this.rec = null;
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
      setTimeout(() => this.want && this.spawn(), 300);
    }
  }
}
