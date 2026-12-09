'use strict';
// Hinglish helper: turns the owner's English task into short, simple Roman-script
// Hinglish. Two modes:
//  - offline (default, free, private): word/phrase rules below
//  - AI (only if ANTHROPIC_API_KEY is set): better sentences via the Claude API
// The owner can always edit the result before saving, so neither mode is final.

const ICONS = {
  '🧹': ['clean', 'sweep', 'mop', 'dust', 'saaf', 'jhaadu', 'pocha'],
  '🧽': ['wash', 'dishes', 'utensils', 'bartan', 'dhona', 'dho'],
  '🍳': ['cook', 'food', 'kitchen', 'tea', 'chai', 'lunch', 'dinner', 'breakfast', 'khana'],
  '🚚': ['deliver', 'delivery', 'load', 'unload', 'transport', 'drop', 'pickup', 'pick'],
  '🛒': ['buy', 'purchase', 'market', 'grocery', 'groceries', 'kharid'],
  '📞': ['call', 'phone', 'ring'],
  '💰': ['money', 'payment', 'pay', 'cash', 'collect', 'bill', 'rent', 'paisa'],
  '🔧': ['repair', 'fix', 'mechanic', 'broken', 'install'],
  '📦': ['pack', 'box', 'boxes', 'parcel', 'stock', 'count', 'godown', 'store'],
  '🧺': ['clothes', 'laundry', 'iron', 'kapde', 'bedsheet', 'towel'],
  '🪴': ['plant', 'plants', 'garden', 'paudhe'],
  '🗑️': ['garbage', 'trash', 'dustbin', 'kachra', 'waste'],
  '🚗': ['car', 'drive', 'vehicle', 'gaadi', 'bike'],
  '📋': [],
};
const ICON_LIST = Object.keys(ICONS);

// Verbs at the start of an English order -> Hinglish verb that goes at the END.
const VERBS = {
  'clean': 'saaf karo', 'sweep': 'jhaadu lagao', 'mop': 'pocha lagao', 'dust': 'saaf karo',
  'wash': 'dho do', 'cook': 'banao', 'make': 'banao', 'prepare': 'taiyaar karo',
  'bring': 'le aao', 'get': 'le aao', 'fetch': 'le aao', 'take': 'le jao', 'carry': 'le jao',
  'buy': 'khareed lo', 'purchase': 'khareed lo', 'deliver': 'pahuncha do', 'send': 'bhej do',
  'give': 'de do', 'collect': 'le lo', 'call': 'ko phone karo', 'phone': 'ko phone karo',
  'check': 'check karo', 'count': 'gino', 'pack': 'pack karo', 'load': 'load karo',
  'unload': 'utaaro', 'open': 'kholo', 'close': 'band karo', 'lock': 'lock karo',
  'fix': 'theek karo', 'repair': 'theek karo', 'arrange': 'jamao', 'put': 'rakho',
  'keep': 'rakho', 'place': 'rakho', 'move': 'shift karo', 'fill': 'bharo', 'empty': 'khaali karo',
  'cut': 'kaato', 'iron': 'press karo', 'fold': 'tah karo', 'water': 'ko paani do',
  'throw': 'phenk do', 'remove': 'hatao', 'tell': 'ko batao', 'ask': 'se poocho',
  'wait': 'ruko', 'go': 'jao', 'come': 'aao', 'start': 'shuru karo', 'finish': 'khatam karo',
  'complete': 'poora karo', 'help': 'ki madad karo', 'serve': 'serve karo', 'feed': 'ko khana do',
  'pay': 'ko paise do', 'drop': 'chhod do', 'pick': 'utha lo', 'switch': 'chalu/band karo',
  'turn': 'chalu/band karo', 'paint': 'paint karo', 'change': 'badlo', 'write': 'likho',
};
// Words swapped for simpler Hindi words. Most other English words are kept as is
// (kitchen, table, floor ... are already understood in Hinglish).
const WORDS = {
  'water': 'paani', 'clothes': 'kapde', 'vegetables': 'sabzi', 'vegetable': 'sabzi',
  'room': 'kamra', 'rooms': 'kamre', 'money': 'paise', 'shop': 'dukaan', 'house': 'ghar',
  'home': 'ghar', 'milk': 'doodh', 'rice': 'chawal', 'flour': 'aata', 'sugar': 'cheeni',
  'salt': 'namak', 'oil': 'tel', 'door': 'darwaza', 'window': 'khidki', 'windows': 'khidkiyan',
  'garbage': 'kachra', 'trash': 'kachra', 'utensils': 'bartan', 'dishes': 'bartan',
  'stairs': 'seedhiyan', 'roof': 'chhat', 'gate': 'gate', 'key': 'chaabi', 'keys': 'chaabi',
  'plants': 'paudhe', 'all': 'saare', 'new': 'naya', 'old': 'purana', 'big': 'bada', 'small': 'chhota',
  'and': 'aur', 'or': 'ya', 'with': 'ke saath', 'again': 'phir se', 'carefully': 'dhyan se',
  'quickly': 'jaldi', 'fast': 'jaldi', 'slowly': 'dheere', 'properly': 'achhe se', 'everything': 'sab kuch',
  'this': 'ye', 'that': 'wo', 'these': 'ye', 'those': 'wo', 'my': 'mera', 'our': 'hamara', 'your': 'apna',
  'today': 'aaj', 'tomorrow': 'kal', 'tonight': 'aaj raat', 'now': 'abhi', 'immediately': 'turant',
  'asap': 'turant', 'morning': 'subah', 'evening': 'shaam', 'night': 'raat', 'afternoon': 'dopahar',
  'every': 'har', 'day': 'din', 'daily': 'roz', 'hour': 'ghanta', 'hours': 'ghante', 'minutes': 'minute',
};
const TIME_WORDS = new Set(['today', 'tomorrow', 'tonight', 'now', 'immediately', 'asap', 'morning', 'evening', 'night', 'afternoon', 'daily']);
const DROP = new Set(['the', 'a', 'an', 'please', 'kindly', 'pls', 'plz', 'up', 'out', 'off', 'on', 'it', 'them']);
// English preposition -> Hindi postposition (goes AFTER its noun).
const PREP = { 'in': 'mein', 'inside': 'ke andar', 'into': 'mein', 'on': 'par', 'at': 'par', 'from': 'se', 'to': 'ko', 'for': 'ke liye', 'near': 'ke paas', 'under': 'ke neeche', 'behind': 'ke peeche', 'before': 'se pehle', 'by': 'tak', 'until': 'tak', 'after': 'ke baad' };

function clockWords(h, m, ampm) {
  let hh = Number(h);
  const mm = m ? `:${m}` : '';
  let part = '';
  if (ampm) {
    const pm = ampm.toLowerCase() === 'pm';
    if (pm && hh !== 12) hh += 12;
    if (!pm && hh === 12) hh = 0;
    part = hh < 4 ? 'raat' : hh < 12 ? 'subah' : hh < 16 ? 'dopahar' : hh < 20 ? 'shaam' : 'raat';
    hh = hh % 12 || 12;
  }
  return `${part ? part + ' ' : ''}${hh}${mm} baje`;
}

function translateClause(clause) {
  // Times like "5 pm", "10:30am" become one token "shaam_5_baje".
  clause = clause.replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi, (_, h, m, ap) => clockWords(h, m, ap).replace(/ /g, '_'));
  const tokens = clause.split(/\s+/).filter(Boolean);
  let verb = null;
  const words = [];
  let i = 0;
  while (i < tokens.length && DROP.has(tokens[i].toLowerCase())) i++;
  if (i < tokens.length && VERBS[tokens[i].toLowerCase()]) { verb = VERBS[tokens[i].toLowerCase()]; i++; }
  // Group words after each preposition so the postposition follows its noun.
  let pending = null; const groups = []; const times = [];
  const flush = () => {
    if (!pending) return;
    const isTime = pending.words.length && pending.words.every((x) => /baje$/.test(x));
    if (pending.words.length) {
      // "at 5 pm" -> "shaam 5 baje" (no "par"); other time groups keep their postposition.
      if (isTime && pending.post === 'par') times.push(pending.words.join(' '));
      else if (isTime) times.push(pending.words.join(' ') + ' ' + pending.post);
      else groups.push(pending.words.join(' ') + ' ' + pending.post);
    }
    pending = null;
  };
  for (; i < tokens.length; i++) {
    const raw = tokens[i]; const w = raw.toLowerCase();
    if (PREP[w]) { flush(); pending = { post: PREP[w], words: [] }; continue; }
    if (DROP.has(w)) continue;
    if (TIME_WORDS.has(w)) { times.push(WORDS[w]); continue; }
    const out = raw.includes('_') ? raw.replace(/_/g, ' ') : (WORDS[w] || raw);
    (pending ? pending.words : words).push(out);
  }
  flush();
  const parts = [...times, ...words, ...groups];
  if (verb) parts.push(verb);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function translateOffline(text) {
  const clauses = text.replace(/\s+/g, ' ').split(/[.;!\n]+|,|\bthen\b/i).map((c) => c.replace(/^\s*(and|also)\b/i, '').trim()).filter(Boolean);
  // "wash X and iron Y" -> two clauses, but "salt and sugar" stays one.
  const split = clauses.flatMap((c) => c.split(/\s+and\s+(?=(\w+))/i).filter((_, k) => k % 2 === 0)
    .reduce((acc, part) => {
      const first = part.split(/\s+/)[0].toLowerCase();
      if (acc.length && !VERBS[first]) acc[acc.length - 1] += ' and ' + part; else acc.push(part);
      return acc;
    }, []));
  const out = split.map(translateClause).filter(Boolean);
  const joined = out.map((c) => c.charAt(0).toUpperCase() + c.slice(1)).join('. ');
  return joined || text;
}

function pickIcon(text) {
  const words = String(text).toLowerCase().split(/[^a-z]+/);
  for (const icon of ICON_LIST) if (ICONS[icon].some((k) => words.includes(k))) return icon;
  return '📋';
}

const SYSTEM = `You rewrite work instructions for shop and home staff in India who can barely read.
Rewrite the owner's instruction as very simple Hinglish in Roman script (Hindi words written in English letters, common English words like kitchen, floor, box allowed).
Rules: at most 2 short sentences, at most 15 words total, everyday words only, keep every number, name, time and quantity exactly, put the action word at the end like spoken Hindi (e.g. "Kitchen ka floor saaf karo").
Reply with only the rewritten instruction, nothing else.`;

let client = null;
async function translateAI(text) {
  if (!client) {
    const Anthropic = require('@anthropic-ai/sdk');
    client = new (Anthropic.default || Anthropic)({ timeout: 20000, maxRetries: 1 });
  }
  const res = await client.beta.messages.create({
    model: process.env.HINGLISH_MODEL || 'claude-opus-5-5',
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: text }],
  });
  if (res.stop_reason === 'refusal') throw new Error('refused');
  const out = res.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
  if (!out || out.length > 300) throw new Error('bad output');
  return out;
}

async function translate(text) {
  const icon = pickIcon(text);
  if (process.env.ANTHROPIC_API_KEY) {
    try { return { text: await translateAI(text), icon, source: 'ai' }; }
    catch (e) { console.warn('[hinglish] AI translation failed, using offline rules:', e.constructor.name); }
  }
  return { text: translateOffline(text), icon, source: 'offline' };
}

module.exports = { translate, translateOffline, pickIcon, ICON_LIST };
