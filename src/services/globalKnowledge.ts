import type { DetectedLanguage } from './languageDetect';

export interface GlobalAnswer {
  replyText: string;
  sourceLabel: string;
  sourceUrl?: string;
  quickReplies: string[];
  suggestedTaskTitle?: string;
  usedGemini: boolean;
}

const WEATHER_CODE_MAP: Record<number, string> = {
  0: 'clear skies',
  1: 'mainly clear',
  2: 'partly cloudy',
  3: 'overcast',
  45: 'foggy',
  48: 'depositing rime fog',
  51: 'light drizzle',
  53: 'moderate drizzle',
  55: 'dense drizzle',
  61: 'light rain',
  63: 'moderate rain',
  65: 'heavy rain',
  71: 'light snow',
  73: 'moderate snow',
  75: 'heavy snow',
  80: 'light rain showers',
  81: 'moderate rain showers',
  82: 'heavy rain showers',
  95: 'thunderstorms',
  96: 'thunderstorm with hail',
  99: 'severe thunderstorm with hail',
};

const CITY_TIMEZONES: Array<{ aliases: string[]; label: string; tz: string }> = [
  { aliases: ['india', 'mumbai', 'delhi', 'new delhi', 'hyderabad', 'bengaluru', 'bangalore', 'chennai', 'kolkata', 'pune', 'ist'], label: 'India (IST)', tz: 'Asia/Kolkata' },
  { aliases: ['new york', 'nyc', 'manhattan', 'boston', 'miami', 'toronto', 'est', 'edt'], label: 'New York', tz: 'America/New_York' },
  { aliases: ['los angeles', 'la', 'san francisco', 'seattle', 'vancouver', 'pst', 'pdt'], label: 'Los Angeles', tz: 'America/Los_Angeles' },
  { aliases: ['chicago', 'dallas', 'houston', 'mexico city', 'cst'], label: 'Chicago', tz: 'America/Chicago' },
  { aliases: ['london', 'uk', 'britain', 'england', 'manchester', 'gmt', 'bst'], label: 'London', tz: 'Europe/London' },
  { aliases: ['paris', 'france', 'berlin', 'germany', 'rome', 'italy', 'madrid', 'spain', 'amsterdam', 'zurich', 'cet'], label: 'Central Europe', tz: 'Europe/Paris' },
  { aliases: ['dubai', 'uae', 'abu dhabi', 'doha'], label: 'Dubai', tz: 'Asia/Dubai' },
  { aliases: ['singapore', 'kuala lumpur', 'malaysia'], label: 'Singapore', tz: 'Asia/Singapore' },
  { aliases: ['tokyo', 'japan', 'osaka', 'kyoto', 'jst'], label: 'Tokyo', tz: 'Asia/Tokyo' },
  { aliases: ['seoul', 'korea', 'south korea'], label: 'Seoul', tz: 'Asia/Seoul' },
  { aliases: ['beijing', 'shanghai', 'china', 'hong kong', 'taipei'], label: 'China / Hong Kong', tz: 'Asia/Shanghai' },
  { aliases: ['sydney', 'australia', 'melbourne', 'aest'], label: 'Sydney', tz: 'Australia/Sydney' },
  { aliases: ['auckland', 'new zealand'], label: 'Auckland', tz: 'Pacific/Auckland' },
  { aliases: ['bangkok', 'thailand', 'jakarta', 'vietnam', 'hanoi'], label: 'Bangkok', tz: 'Asia/Bangkok' },
  { aliases: ['cairo', 'egypt', 'johannesburg', 'south africa', 'cape town'], label: 'Cairo', tz: 'Africa/Cairo' },
  { aliases: ['nairobi', 'kenya', 'riyadh', 'saudi'], label: 'Riyadh / Nairobi', tz: 'Asia/Riyadh' },
  { aliases: ['sao paulo', 'brazil', 'rio', 'buenos aires', 'argentina'], label: 'São Paulo', tz: 'America/Sao_Paulo' },
  { aliases: ['moscow', 'russia', 'istanbul', 'turkey'], label: 'Istanbul / Moscow', tz: 'Europe/Istanbul' },
];

export type GlobalQueryKind = 'weather' | 'time' | 'news' | 'currency' | 'fact' | 'briefing';

export function detectGlobalQuery(text: string): GlobalQueryKind | null {
  const lower = text.toLowerCase().trim();
  if (!lower) return null;

  // Exclude clear personal diary / task commands unless explicitly asking about the world
  const isDiaryAction =
    /^(add|buy|remind me|mark |snooze |draft |finish |call |pay |note:|my shopping|my todo|my task|what's on my plate|what is on my plate|make a task|create a task|add a task|set a reminder)/i.test(
      lower
    );
  if (isDiaryAction) return null;

  if (/\b(around the globe|global briefing|world briefing|what's happening in the world|tell me everything|world update|global update|duniya ki khabar|prapancha varthalu)\b/.test(lower)) {
    return 'briefing';
  }
  if (
    /\b(weather|temperature|forecast|rain|climate|humid|how hot|how cold|mausam|vaatavaranam|vaanilai|havamaana|kaalavastha|abohawa)\b/.test(lower) ||
    /(मौसम|तापमान|వాతావరణం|వర్షం|வானிலை|மழை|ಹವಾಮಾನ|കാലാവസ്ഥ|আবহাওয়া|हवामान|હવામાન|ਮੌਸਮ|ପାଣିପାଗ|موسم|بارش)/.test(text)
  ) {
    return 'weather';
  }
  if (
    /\b(time in|what time|current time|clock in|time zone|timezone|samay|samayam|neram|samaya|shomoy)\b/.test(lower) ||
    /(समय|कितने बजे|సమయం|టైమ్|நேரம்|மணி|ಸಮಯ|സമയം|সময়|वेळ|સમય|ਸਮਾਂ|ସମୟ|وقت)/.test(text)
  ) {
    return 'time';
  }
  if (
    /\b(news|headlines|latest|breaking|happening|current events|world events|on this day|today in history|sports news|tech news|ai news|samachar|varthalu|seithi|suddi|vaarthakal|khobor)\b/.test(lower) ||
    /(खबर|समाचार|వార్తలు|செய்திகள்|ಸುದ್ದಿ|വാർത്ത|খবর|সংবাদ|बातम्या|સમાચાર|ਖ਼ਬਰ|ଖବର|خبریں)/.test(text)
  ) {
    return 'news';
  }
  if (/\b(convert|exchange rate|usd to|inr to|eur to|gbp to|jpy to|aud to|cad to)\b/.test(lower)) {
    return 'currency';
  }
  if (
    /\b(who is|who was|what is|what are|what was|where is|when was|when did|why is|why do|how does|how many|tell me about|explain|capital of|population of|president of|prime minister of|history of|distance to|meaning of|facts about|define)\b/.test(lower) ||
    lower.endsWith('?') ||
    /(कौन है|क्या है|बताओ|ఎవరు|ఏమిటి|చెప్పు|யார்|என்ன|சொல்லு|ಯಾರು|ಏನು|ആരാണ്|എന്താണ്|কে|কী|कोण|काय|કોણ|શું|ਕੌਣ|ਕੀ|କିଏ|କଣ|کون|کیا)/.test(text)
  ) {
    return 'fact';
  }
  return null;
}

const MYMEMORY_SUPPORTED = new Set([
  'hi', 'te', 'ta', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', 'ne', 'sa', 'sd', 'es', 'fr', 'de', 'it', 'pt', 'ar', 'ja', 'ko', 'zh', 'ru',
]);

const WIKI_LANGS = new Set([
  'hi', 'te', 'ta', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', 'ne', 'sa', 'es', 'fr', 'de', 'it', 'pt', 'ar', 'ja', 'ko', 'zh', 'ru',
]);

/**
 * Automatically converts English live info (weather, news, clock, currency, facts)
 * into the speaker's exact Indian language via MyMemory (zero API key needed).
 */
export async function translateTextToLang(
  text: string,
  targetBcp47: string
): Promise<string> {
  const iso = (targetBcp47 || 'en-IN').toLowerCase().split('-')[0];
  if (!text || iso === 'en' || !MYMEMORY_SUPPORTED.has(iso)) return text;

  try {
    // Keep chunk within MyMemory's ~450-char URL-safe segment limit
    const clean = text.slice(0, 450);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|${encodeURIComponent(iso)}`;
    const data = await fetchJsonWithTimeout(url, 6000);
    const translated = data?.responseData?.translatedText;
    if (
      typeof translated === 'string' &&
      translated.trim().length > 2 &&
      !translated.toUpperCase().includes('QUERY LENGTH LIMIT') &&
      !translated.toUpperCase().includes('MYMEMORY WARNING')
    ) {
      return translated.trim();
    }
  } catch {
    // Fallback cleanly to original
  }
  return text;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<any | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchWeather(query: string): Promise<GlobalAnswer | null> {
  const cityMatch = query.match(/(?:weather|temperature|forecast|rain|climate|hot|cold)\s+(?:in|at|for|of)\s+([a-zA-Z\s,'-]{2,40})/i);
  const city = (cityMatch?.[1] || query.replace(/weather|temperature|forecast|today|now|in|the|what's|whats|is|\?/gi, '').trim() || 'Hyderabad').trim();

  const geo = await fetchJsonWithTimeout(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  );
  const place = geo?.results?.[0];
  if (!place) {
    return {
      replyText: `I couldn't find live weather for "${city}". Try asking with a city name like "Weather in London" or "Weather in Mumbai".`,
      sourceLabel: 'Open-Meteo Weather',
      quickReplies: ['Weather in Mumbai', 'Weather in London', 'World news today'],
      usedGemini: false,
    };
  }

  const wx = await fetchJsonWithTimeout(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`
  );
  const cur = wx?.current;
  if (!cur) return null;

  const condition = WEATHER_CODE_MAP[cur.weather_code] || 'mixed conditions';
  const loc = [place.name, place.country].filter(Boolean).join(', ');
  const temp = Math.round(cur.temperature_2m);
  const feels = Math.round(cur.apparent_temperature);
  const wind = Math.round(cur.wind_speed_10m);

  return {
    replyText: `Right now in ${loc}, it's ${temp}°C with ${condition}. It feels like ${feels}°C, humidity is ${cur.relative_humidity_2m}%, and wind is ${wind} km/h.`,
    sourceLabel: `Live Weather • ${loc}`,
    sourceUrl: `https://open-meteo.com/`,
    quickReplies: ['World news today', 'Time in Tokyo', `Make a task to check ${place.name} forecast`],
    suggestedTaskTitle: `Check weather & plan for ${place.name}`,
    usedGemini: false,
  };
}

function fetchWorldTime(query: string): GlobalAnswer {
  const lower = query.toLowerCase();
  const matched = CITY_TIMEZONES.filter((c) => c.aliases.some((a) => lower.includes(a)));
  const targets =
    matched.length > 0
      ? matched.slice(0, 3)
      : [
          CITY_TIMEZONES[0], // India
          CITY_TIMEZONES[4], // London
          CITY_TIMEZONES[1], // New York
          CITY_TIMEZONES[8], // Tokyo
        ];

  const now = new Date();
  const parts = targets.map((t) => {
    const formatted = new Intl.DateTimeFormat(undefined, {
      timeZone: t.tz,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
    }).format(now);
    return `${t.label}: ${formatted}`;
  });

  return {
    replyText:
      matched.length === 1
        ? `The current local time in ${parts[0]}.`
        : `Here's the live world clock — ${parts.join(' • ')}.`,
    sourceLabel: 'Live World Clock',
    quickReplies: ['World news today', 'Weather in Tokyo', 'Time in Dubai'],
    usedGemini: false,
  };
}

async function fetchWorldNews(): Promise<GlobalAnswer> {
  // Primary: BBC World News RSS via free CORS JSON proxy
  const rss = await fetchJsonWithTimeout(
    `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent('https://feeds.bbci.co.uk/news/world/rss.xml')}`,
    6500
  );
  if (rss?.status === 'ok' && Array.isArray(rss.items) && rss.items.length > 0) {
    const top = rss.items.slice(0, 4);
    const headlines = top.map((it: any, i: number) => `${i + 1}. ${String(it.title).trim()}`).join(' ');
    return {
      replyText: `Here are the top headlines around the globe right now: ${headlines}`,
      sourceLabel: 'BBC World News (Live)',
      sourceUrl: top[0]?.link || 'https://www.bbc.com/news/world',
      quickReplies: ['Weather in London', 'On this day in history', 'Make a task to read world news'],
      suggestedTaskTitle: `Read: ${String(top[0]?.title || 'World news headlines').slice(0, 60)}`,
      usedGemini: false,
    };
  }

  // Fallback: Wikipedia Featured "On This Day" global events
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const wiki = await fetchJsonWithTimeout(
    `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`,
    6500
  );
  if (Array.isArray(wiki?.selected) && wiki.selected.length > 0) {
    const events = wiki.selected
      .slice(0, 3)
      .map((e: any) => `In ${e.year}, ${e.text}`)
      .join(' ');
    return {
      replyText: `Here are notable global moments on this day in history: ${events}`,
      sourceLabel: 'Wikipedia Global Feed',
      sourceUrl: 'https://en.wikipedia.org/wiki/Main_Page',
      quickReplies: ['Weather in New York', 'World clock', 'Tell me about space exploration'],
      suggestedTaskTitle: 'Explore global news & history digest',
      usedGemini: false,
    };
  }

  return {
    replyText:
      "I couldn't reach live news right now (check internet connection or add a Gemini API key in Settings for live web-grounded answers). I can still check world time or help organize your AI Dairy!",
    sourceLabel: 'Offline Fallback',
    quickReplies: ['World clock', "What's on my plate today?"],
    usedGemini: false,
  };
}

async function fetchCurrency(query: string): Promise<GlobalAnswer | null> {
  const m = query.match(/(\d+(?:\.\d+)?)?\s*([a-zA-Z]{3})\s*(?:to|in|into)\s*([a-zA-Z]{3})/i);
  if (!m) return null;
  const amount = m[1] ? parseFloat(m[1]) : 1;
  const from = m[2].toUpperCase();
  const to = m[3].toUpperCase();

  const data = await fetchJsonWithTimeout(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`);
  const rate = data?.rates?.[to];
  if (!rate) return null;
  const converted = (amount * rate).toFixed(2);
  return {
    replyText: `${amount} ${from} equals approximately ${converted} ${to} at the live rate (1 ${from} = ${rate.toFixed(4)} ${to}).`,
    sourceLabel: `Exchange Rate • ${from}/${to}`,
    sourceUrl: 'https://www.exchangerate-api.com/',
    quickReplies: ['Convert 100 EUR to INR', 'World news today'],
    suggestedTaskTitle: `Review ${from} to ${to} conversion (${converted} ${to})`,
    usedGemini: false,
  };
}

async function fetchWikipediaFact(query: string, targetBcp47 = 'en-IN'): Promise<GlobalAnswer | null> {
  const cleaned = query
    .replace(/^(who is|who was|what is|what are|what was|where is|when was|when did|tell me about|explain|facts about|history of|define|search for|look up|about)\s+/i, '')
    .replace(/[?.!।]+$/g, '')
    .trim();
  if (!cleaned) return null;

  const iso = targetBcp47.toLowerCase().split('-')[0];
  const tryLangs = WIKI_LANGS.has(iso) && iso !== 'en' ? [iso, 'en'] : ['en'];

  for (const lang of tryLangs) {
    const searchData = await fetchJsonWithTimeout(
      `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleaned)}&utf8=&format=json&origin=*&srlimit=1`
    );
    const title = searchData?.query?.search?.[0]?.title;
    if (!title) continue;

    const summary = await fetchJsonWithTimeout(
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`
    );
    if (!summary?.extract) continue;

    const sentences = String(summary.extract)
      .split(/(?<=[.!?।])\s+/)
      .slice(0, 2)
      .join(' ');

    return {
      replyText: sentences,
      sourceLabel: `Wikipedia (${lang.toUpperCase()}) • ${summary.title}`,
      sourceUrl: summary?.content_urls?.desktop?.page,
      quickReplies: ['World news today', `Weather in Hyderabad`, `Read more about ${summary.title}`],
      suggestedTaskTitle: `Learn more about ${summary.title}`,
      usedGemini: false,
    };
  }
  return null;
}

async function fetchGeminiGroundedAnswer(
  apiKey: string,
  query: string,
  detectedLanguage: DetectedLanguage,
  diaryContext: string
): Promise<GlobalAnswer | null> {
  if (!apiKey || apiKey.trim().length < 10) return null;
  const models = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-flash-latest'];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are "AI Dairy Live", a warm, smart female voice assistant who knows everything around the globe AND manages the user's daily diary.
LANGUAGE RULE: Reply strictly in ${detectedLanguage.name} (${detectedLanguage.bcp47}), matching the user's casual conversational style.
Keep your answer concise (2-4 crisp, natural spoken sentences) with no markdown stars or emojis so it sounds great read aloud.
User diary snapshot: ${diaryContext}
User question: "${query}"`,
                  },
                ],
              },
            ],
            tools: [{ googleSearch: {} }],
            generationConfig: { temperature: 0.6 },
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p?.text || '')
        .join(' ')
        .trim();
      if (!text) continue;

      const webChunk = data?.candidates?.[0]?.groundingMetadata?.groundingChunks?.[0]?.web;
      return {
        replyText: text,
        sourceLabel: webChunk?.title ? `Gemini 3.8 • ${webChunk.title}` : `Gemini (${model}) • Global Search`,
        sourceUrl: webChunk?.uri,
        quickReplies: ['World news today', 'What is on my schedule?', 'Make this a task'],
        suggestedTaskTitle: query.length <= 65 ? `Follow up: ${query}` : undefined,
        usedGemini: true,
      };
    } catch {
      continue;
    }
  }
  return null;
}

export async function answerGlobalQuery(
  query: string,
  kind: GlobalQueryKind,
  opts: {
    geminiApiKey: string;
    detectedLanguage: DetectedLanguage;
    diaryContext: string;
  }
): Promise<GlobalAnswer> {
  // 1. If Gemini API key is configured, use live Google Search grounded Gemini!
  if (opts.geminiApiKey) {
    const gemini = await fetchGeminiGroundedAnswer(
      opts.geminiApiKey,
      query,
      opts.detectedLanguage,
      opts.diaryContext
    );
    if (gemini) return gemini;
  }

  // 2. Free live worldwide APIs (work out of the box with ZERO API key)
  // Automatically converted into the speaker's exact Indian language!
  const targetLang = opts.detectedLanguage.bcp47;
  const targetIso = targetLang.toLowerCase().split('-')[0];
  const needsTranslate =
    targetIso !== 'en' && !opts.detectedLanguage.isRomanized;

  const localize = async (ans: GlobalAnswer, alreadyLocalized = false): Promise<GlobalAnswer> => {
    if (alreadyLocalized || !needsTranslate) return ans;
    const translated = await translateTextToLang(ans.replyText, targetLang);
    return { ...ans, replyText: translated };
  };

  if (kind === 'weather') {
    const wx = await fetchWeather(query);
    if (wx) return localize(wx);
  }

  if (kind === 'time') {
    return localize(fetchWorldTime(query));
  }

  if (kind === 'currency') {
    const fx = await fetchCurrency(query);
    if (fx) return localize(fx);
  }

  if (kind === 'news') {
    return localize(await fetchWorldNews());
  }

  if (kind === 'briefing') {
    const [news, wx] = await Promise.all([
      fetchWorldNews(),
      fetchWeather('Hyderabad'),
    ]);
    const timeSnap = fetchWorldTime('india london new york tokyo');
    const pieces = [
      wx ? wx.replyText : '',
      news.replyText,
      timeSnap.replyText,
    ].filter(Boolean);
    return localize({
      replyText: pieces.join(' '),
      sourceLabel: 'Global Live Briefing',
      sourceUrl: news.sourceUrl,
      quickReplies: ['Weather in London', 'Make a task from this briefing', "What's on my plate today?"],
      suggestedTaskTitle: 'Review daily global briefing notes',
      usedGemini: false,
    });
  }

  const fact = await fetchWikipediaFact(query, targetLang);
  if (fact) {
    const alreadyNative = fact.sourceLabel.includes(`(${targetIso.toUpperCase()})`);
    return localize(fact, alreadyNative);
  }

  return localize({
    replyText: `I searched worldwide for "${query}" and didn't find a direct quick summary right now. Try asking for world news, weather in any city, live world clock, currency conversion, or a specific topic.`,
    sourceLabel: 'Global Search',
    quickReplies: ['World news today', 'Weather in Tokyo', 'Time in New York', 'Global briefing'],
    usedGemini: false,
  });
}
