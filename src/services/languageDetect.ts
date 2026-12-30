export interface DetectedLanguage {
  bcp47: string;
  name: string;
  style:
    | 'en'
    | 'hi'
    | 'hinglish'
    | 'te'
    | 'tenglish'
    | 'ta'
    | 'tanglish'
    | 'kn'
    | 'kanglish'
    | 'ml'
    | 'manglish'
    | 'bn'
    | 'banglish'
    | 'mr'
    | 'gu'
    | 'pa'
    | 'or'
    | 'as'
    | 'ur'
    | 'sa'
    | 'ne'
    | 'kok'
    | 'mai'
    | 'doi'
    | 'brx'
    | 'mni'
    | 'sd'
    | 'ks'
    | 'sat'
    | 'es'
    | 'fr'
    | 'de'
    | 'it'
    | 'pt'
    | 'ar'
    | 'ja'
    | 'ko'
    | 'zh'
    | 'ru'
    | 'other';
  isRomanized?: boolean;
}

/**
 * Detects the exact language & conversational style across ALL 22 Scheduled
 * Indian languages (+ English IN & romanized code-mixed speech like Hinglish,
 * Tenglish, Tanglish, Kanglish, Manglish, Banglish) and major world languages.
 */
export function detectLanguage(text: string, fallbackLocale = 'en-IN'): DetectedLanguage {
  const clean = text.trim();
  if (!clean) return fallbackToDetected(fallbackLocale);

  // 1. Exact Unicode script detection across all Indian & global scripts
  if (/[\u0C00-\u0C7F]/.test(clean)) return { bcp47: 'te-IN', name: 'Telugu (తెలుగు)', style: 'te' };
  if (/[\u0B80-\u0BFF]/.test(clean)) return { bcp47: 'ta-IN', name: 'Tamil (தமிழ்)', style: 'ta' };
  if (/[\u0C80-\u0CFF]/.test(clean)) return { bcp47: 'kn-IN', name: 'Kannada (ಕನ್ನಡ)', style: 'kn' };
  if (/[\u0D00-\u0D7F]/.test(clean)) return { bcp47: 'ml-IN', name: 'Malayalam (മലയാളം)', style: 'ml' };
  if (/[\u0B00-\u0B7F]/.test(clean)) return { bcp47: 'or-IN', name: 'Odia (ଓଡ଼ିଆ)', style: 'or' };
  if (/[\u0A80-\u0AFF]/.test(clean)) return { bcp47: 'gu-IN', name: 'Gujarati (ગુજરાતી)', style: 'gu' };
  if (/[\u0A00-\u0A7F]/.test(clean)) return { bcp47: 'pa-IN', name: 'Punjabi (ਪੰਜਾਬੀ)', style: 'pa' };
  if (/[\u1C50-\u1C7F]/.test(clean)) return { bcp47: 'sat-IN', name: 'Santali (ᱥᱟᱱᱛᱟᱲᱤ)', style: 'sat' };
  if (/[\uABC0-\uABFF]/.test(clean)) return { bcp47: 'mni-IN', name: 'Manipuri (মৈতৈলোন্)', style: 'mni' };

  // Bengali / Assamese / Manipuri (Bengali script)
  if (/[\u0980-\u09FF]/.test(clean)) {
    if (/[ৰৱ]/.test(clean) || /(কাইলৈ|গাখীৰ|আৰু|কিনিব|লাগিব|হয়নে|নহয়)/.test(clean)) {
      return { bcp47: 'as-IN', name: 'Assamese (অসমীয়া)', style: 'as' };
    }
    if (/(হয়েং|অমসুং|মপোক|শঙ্গোম)/.test(clean)) {
      return { bcp47: 'mni-IN', name: 'Manipuri (মৈতৈলোন্)', style: 'mni' };
    }
    return { bcp47: 'bn-IN', name: 'Bengali (বাংলা)', style: 'bn' };
  }

  // Devanagari script: Hindi / Marathi / Nepali / Sanskrit / Konkani / Maithili / Dogri / Bodo
  if (/[\u0900-\u097F]/.test(clean)) {
    if (/(आहे|नाही|माझे|तुम्ही|उद्या|खरेदी|वाढदिवस|पाठवा|करा|पाहिजे|काय)/.test(clean)) {
      return { bcp47: 'mr-IN', name: 'Marathi (मराठी)', style: 'mr' };
    }
    if (/(भोलि|छैन|तपाईं|किन्नु|पर्छ|बजेट|काम|खबर|कस्तो)/.test(clean)) {
      return { bcp47: 'ne-IN', name: 'Nepali (नेपाली)', style: 'ne' };
    }
    if (/(अस्ति|श्वः|मम|भवान्|क्रेतव्यानि|पुष्पाणि|कार्यम्)/.test(clean)) {
      return { bcp47: 'sa-IN', name: 'Sanskrit (संस्कृतम्)', style: 'sa' };
    }
    if (/(फाल्यां|वाडदीस|आसा|आनी|विकतीं|घेवपाचीं)/.test(clean)) {
      return { bcp47: 'kok-IN', name: 'Konkani (कोंकणी)', style: 'kok' };
    }
    if (/(काल्हि|अछि|किनबाक|अहाँक)/.test(clean)) {
      return { bcp47: 'mai-IN', name: 'Maithili (मैथिली)', style: 'mai' };
    }
    if (/(बायनांगौ|जोनोम|आरो|गाबोन)/.test(clean)) {
      return { bcp47: 'brx-IN', name: 'Bodo (बड़ो)', style: 'brx' };
    }
    if (/(दा जन्मदिन|खरीदने न|तुस|तुंदा)/.test(clean)) {
      return { bcp47: 'doi-IN', name: 'Dogri (डोगरी)', style: 'doi' };
    }
    return { bcp47: 'hi-IN', name: 'Hindi (हिन्दी)', style: 'hi' };
  }

  // Perso-Arabic script: Urdu / Sindhi / Kashmiri / Arabic
  if (/[\u0600-\u06FF]/.test(clean)) {
    if (/[ڀٻٿٽٺڄڃڇڌڏڍڦڪڳڱڻ]/.test(clean) || /(سڀاڻي|آهي|خريد ڪرڻا)/.test(clean)) {
      return { bcp47: 'sd-IN', name: 'Sindhi (سنڌي)', style: 'sd' };
    }
    if (/[ٲٳ]/.test(clean) || /(پگاہ|چھُ|تہِ)/.test(clean)) {
      return { bcp47: 'ks-IN', name: 'Kashmiri (کٲشُر)', style: 'ks' };
    }
    if (/(ہیں|نہیں|ہے|کرنا|کل|میرا|آپ|سالگرہ|دودھ|پھول|آج|کیا)/.test(clean)) {
      return { bcp47: 'ur-IN', name: 'Urdu (اردو)', style: 'ur' };
    }
    return { bcp47: 'ar-SA', name: 'Arabic (العربية)', style: 'ar' };
  }

  if (/[\u3040-\u30FF]/.test(clean)) return { bcp47: 'ja-JP', name: 'Japanese', style: 'ja' };
  if (/[\uAC00-\uD7AF]/.test(clean)) return { bcp47: 'ko-KR', name: 'Korean', style: 'ko' };
  if (/[\u4E00-\u9FFF]/.test(clean)) return { bcp47: 'zh-CN', name: 'Chinese', style: 'zh' };
  if (/[\u0400-\u04FF]/.test(clean)) return { bcp47: 'ru-RU', name: 'Russian', style: 'ru' };

  // 2. Latin-script transliterated Indian languages & slang (code-mixed speech)
  const lower = ` ${clean.toLowerCase()} `;

  const hinglishScore = countMatches(lower, [
    /\b(hai|hain|kya|kaise|kaisa|kaisi|karna|karo|kar|kal|aaj|subah|shaam|baje|mein|main|tum|aap|mera|meri|mere|mujhe|nahi|haan|acha|accha|theek|thik|bhejna|bhej|kharidna|kharid|laana|doodh|paneer|pasand|aur|yaar|bhai|dost|batana|batao|yaad|dila|dilo|chahiye|raha|rahi|gaya|gayi|kyu|kyun|abhi|baad|dekh|sun|suno|kuch|bahut|bhi|ho|hua|hogi|samachar|mausam|samay|kaam)\b/g,
  ]);
  const tenglishScore = countMatches(lower, [
    /\b(repu|ivala|eeroju|eraju|ela|unnaru|unnav|unnanu|cheyali|cheyyi|cheppu|pampali|pampu|konali|konu|kavali|ledu|avunu|sare|chala|baagundi|baaga|nenu|naaku|naa|nee|lo|em|emi|undi|unnayi|meeku|nuvvu|enti|enduku|eppudu|akkada|ikkada|ra|andi|amma|nanna|pelli|puttinaroju|chey|paal|bujji|bro|mama|guru|tinnava|marchipoku|gurtu|cheyi|vellali|istam|istham|varthalu|vaatavaranam|samayam|pani)\b/g,
  ]);
  const tanglishScore = countMatches(lower, [
    /\b(naalaiku|innaiku|epdi|eppadi|irukkinga|irukka|iruku|pannanum|pannu|sollu|sollunga|anuppanum|anuppu|vaanganum|vaangu|venum|vendam|aama|illa|romba|nalla|naan|enakku|ungalukku|nee|enna|yen|eppo|inga|anga|thambi|akka|anna|machi|da|paal|pazham|kaalai|mani|marakkama|nyabagam|pidikkum|pidikum|seithi|vaanilai|neram|velai)\b/g,
  ]);
  const kanglishScore = countMatches(lower, [
    /\b(naale|ivattu|hege|hegiddira|maadbeku|maadu|helu|heli|kalisi|kalisu|togobeku|beku|beda|howdu|illa|tumba|chennagide|naanu|nanage|nimge|neenu|enu|yake|yaavaga|illi|alli|maga|guru|nimma|nanna|ishta|nenapu|belagge|sanje|suddi|havamaana|samaya|kelasa)\b/g,
  ]);
  const manglishScore = countMatches(lower, [
    /\b(naale|innu|engane|und|undu|cheyyanam|parayu|ayakkanam|vaanganam|venam|venda|athe|alla|valare|nannayi|njan|enikku|ningalkku|nee|enthu|enthina|eppol|ivide|avide|chetta|chechi|paal|pazham|ormippikku|ishtam|vaarthakal|kaalavastha|samayam|joli)\b/g,
  ]);
  const banglishScore = countMatches(lower, [
    /\b(kaal|aaj|kemon|acho|achen|korte|hobe|bolo|bolun|kinte|dorkar|lagbe|ha|na|khub|bhalo|ami|amar|tumi|apni|ki|keno|kokhon|ekhane|okhane|dudh|phul|mone|koriyo|bhalobashi|khobor|abohawa|shomoy|kaaj)\b/g,
  ]);
  const spanishScore = countMatches(lower, [
    /\b(hola|mañana|hoy|cumpleaños|comprar|leche|pan|flores|gracias|por favor|cómo|estás|qué|tengo|quiero|necesito|recordar|llamar|nota|también|pero|para|con|las|los|una|del|feliz|amigo|amiga|ahora|después|regalo|chocolates|gustan|gusta|buenos|días|noches)\b/g,
  ]);
  const frenchScore = countMatches(lower, [
    /\b(bonjour|salut|demain|anniversaire|acheter|lait|fleurs|merci|comment|allez|vous|je|suis|veux|besoin|rappeler|appeler|envoyer|avec|pour|dans|les|des|une|très|bien|aussi|mais|adore|aime|cadeau|maintenant|soir|matin|rapport)\b/g,
  ]);
  const germanScore = countMatches(lower, [
    /\b(hallo|guten|morgen|heute|geburtstag|kaufen|milch|blumen|danke|bitte|wie|geht|ich|habe|muss|erinnern|anrufen|schicken|mit|für|und|oder|nicht|sehr|gut|auch|aber|geschenk|jetzt|abend|notiz|mag|liebt)\b/g,
  ]);
  const portugueseScore = countMatches(lower, [
    /\b(olá|oi|amanhã|hoje|aniversário|comprar|leite|flores|obrigado|obrigada|como|está|você|preciso|quero|lembrar|ligar|enviar|com|para|uma|não|muito|bom|também|presente|gosta|agora|noite)\b/g,
  ]);
  const italianScore = countMatches(lower, [
    /\b(ciao|domani|oggi|compleanno|comprare|latte|fiori|grazie|come|stai|devo|voglio|ricordare|chiamare|inviare|con|per|una|molto|bene|anche|regalo|piace|adesso|sera|buongiorno)\b/g,
  ]);

  const scores: Array<{ score: number; det: DetectedLanguage }> = [
    { score: tenglishScore, det: { bcp47: 'te-IN', name: 'Telugu (Tenglish)', style: 'tenglish', isRomanized: true } },
    { score: tanglishScore, det: { bcp47: 'ta-IN', name: 'Tamil (Tanglish)', style: 'tanglish', isRomanized: true } },
    { score: kanglishScore, det: { bcp47: 'kn-IN', name: 'Kannada (Kanglish)', style: 'kanglish', isRomanized: true } },
    { score: manglishScore, det: { bcp47: 'ml-IN', name: 'Malayalam (Manglish)', style: 'manglish', isRomanized: true } },
    { score: banglishScore, det: { bcp47: 'bn-IN', name: 'Bengali (Banglish)', style: 'banglish', isRomanized: true } },
    { score: hinglishScore, det: { bcp47: 'hi-IN', name: 'Hindi (Hinglish)', style: 'hinglish', isRomanized: true } },
    { score: spanishScore, det: { bcp47: 'es-ES', name: 'Spanish', style: 'es' } },
    { score: frenchScore, det: { bcp47: 'fr-FR', name: 'French', style: 'fr' } },
    { score: germanScore, det: { bcp47: 'de-DE', name: 'German', style: 'de' } },
    { score: portugueseScore, det: { bcp47: 'pt-BR', name: 'Portuguese', style: 'pt' } },
    { score: italianScore, det: { bcp47: 'it-IT', name: 'Italian', style: 'it' } },
  ];

  scores.sort((a, b) => b.score - a.score);
  if (scores[0].score >= 1) {
    if (scores[0].score >= 2 || clean.split(/\s+/).length <= 5) {
      return scores[0].det;
    }
    const enWords = countMatches(lower, [
      /\b(the|is|are|was|were|have|has|need|want|add|please|show|remind|birthday|shopping|what|when|how|tomorrow|today|buy|call|send|finish|draft|wish|flowers|gift|notes|list|done|mark|snooze|weather|news|time|task|make|create|world|globe)\b/g,
    ]);
    if (scores[0].score >= enWords) {
      return scores[0].det;
    }
  }

  return fallbackToDetected(fallbackLocale);
}

function countMatches(text: string, regexes: RegExp[]): number {
  let total = 0;
  for (const re of regexes) {
    const m = text.match(re);
    if (m) total += m.length;
  }
  return total;
}

function fallbackToDetected(locale: string): DetectedLanguage {
  const code = (locale || 'en-IN').toLowerCase();
  if (code.startsWith('hi')) return { bcp47: 'hi-IN', name: 'Hindi (हिन्दी)', style: 'hi' };
  if (code.startsWith('te')) return { bcp47: 'te-IN', name: 'Telugu (తెలుగు)', style: 'te' };
  if (code.startsWith('ta')) return { bcp47: 'ta-IN', name: 'Tamil (தமிழ்)', style: 'ta' };
  if (code.startsWith('kn')) return { bcp47: 'kn-IN', name: 'Kannada (ಕನ್ನಡ)', style: 'kn' };
  if (code.startsWith('ml')) return { bcp47: 'ml-IN', name: 'Malayalam (മലയാളം)', style: 'ml' };
  if (code.startsWith('bn')) return { bcp47: 'bn-IN', name: 'Bengali (বাংলা)', style: 'bn' };
  if (code.startsWith('mr')) return { bcp47: 'mr-IN', name: 'Marathi (मराठी)', style: 'mr' };
  if (code.startsWith('gu')) return { bcp47: 'gu-IN', name: 'Gujarati (ગુજરાતી)', style: 'gu' };
  if (code.startsWith('pa')) return { bcp47: 'pa-IN', name: 'Punjabi (ਪੰਜਾਬੀ)', style: 'pa' };
  if (code.startsWith('or')) return { bcp47: 'or-IN', name: 'Odia (ଓଡ଼ିଆ)', style: 'or' };
  if (code.startsWith('as')) return { bcp47: 'as-IN', name: 'Assamese (অসমীয়া)', style: 'as' };
  if (code.startsWith('ur')) return { bcp47: 'ur-IN', name: 'Urdu (اردو)', style: 'ur' };
  if (code.startsWith('sa')) return { bcp47: 'sa-IN', name: 'Sanskrit (संस्कृतम्)', style: 'sa' };
  if (code.startsWith('ne')) return { bcp47: 'ne-IN', name: 'Nepali (नेपाली)', style: 'ne' };
  if (code.startsWith('kok')) return { bcp47: 'kok-IN', name: 'Konkani (कोंकणी)', style: 'kok' };
  if (code.startsWith('mai')) return { bcp47: 'mai-IN', name: 'Maithili (मैथिली)', style: 'mai' };
  if (code.startsWith('doi')) return { bcp47: 'doi-IN', name: 'Dogri (डोगरी)', style: 'doi' };
  if (code.startsWith('brx')) return { bcp47: 'brx-IN', name: 'Bodo (बड़ो)', style: 'brx' };
  if (code.startsWith('mni')) return { bcp47: 'mni-IN', name: 'Manipuri (মৈতৈলোন্)', style: 'mni' };
  if (code.startsWith('sd')) return { bcp47: 'sd-IN', name: 'Sindhi (سنڌي)', style: 'sd' };
  if (code.startsWith('ks')) return { bcp47: 'ks-IN', name: 'Kashmiri (کٲشُر)', style: 'ks' };
  if (code.startsWith('sat')) return { bcp47: 'sat-IN', name: 'Santali (ᱥᱟᱱᱛᱟᱲᱤ)', style: 'sat' };
  if (code.startsWith('es')) return { bcp47: 'es-ES', name: 'Spanish', style: 'es' };
  if (code.startsWith('fr')) return { bcp47: 'fr-FR', name: 'French', style: 'fr' };
  if (code.startsWith('de')) return { bcp47: 'de-DE', name: 'German', style: 'de' };
  if (code.startsWith('it')) return { bcp47: 'it-IT', name: 'Italian', style: 'it' };
  if (code.startsWith('pt')) return { bcp47: 'pt-BR', name: 'Portuguese', style: 'pt' };
  if (code.startsWith('ar')) return { bcp47: 'ar-SA', name: 'Arabic', style: 'ar' };
  if (code.startsWith('ja')) return { bcp47: 'ja-JP', name: 'Japanese', style: 'ja' };
  if (code.startsWith('ko')) return { bcp47: 'ko-KR', name: 'Korean', style: 'ko' };
  if (code.startsWith('zh')) return { bcp47: 'zh-CN', name: 'Chinese', style: 'zh' };
  if (code.startsWith('ru')) return { bcp47: 'ru-RU', name: 'Russian', style: 'ru' };
  return { bcp47: locale || 'en-IN', name: 'English (India)', style: 'en' };
}

export type ReplyIntent =
  | 'greeting'
  | 'how_are_you'
  | 'thank_you'
  | 'added_gifts'
  | 'draft_wish'
  | 'snoozed'
  | 'marked_bought'
  | 'marked_done'
  | 'task_created'
  | 'daily_summary'
  | 'shopping_list'
  | 'shopping_empty'
  | 'gift_with_prefs'
  | 'gift_generic'
  | 'note_recall'
  | 'fallback'
  | 'dump_sorted';

/**
 * Generates warm, casual, natural spoken replies strictly in the speaker's
 * exact Indian or world language.
 */
export function localizedReply(
  style: DetectedLanguage['style'],
  intent: ReplyIntent,
  vars: Record<string, string | number> = {}
): string {
  const s = (k: string) => String(vars[k] ?? '');

  if (style === 'hi') {
    switch (intent) {
      case 'greeting': return 'हे! मैं सुन रही हूँ। बताओ आज क्या काम है? मैं सब कुछ हिन्दी में व्यवस्थित कर दूँगी।';
      case 'how_are_you': return 'मैं बिल्कुल बढ़िया हूँ, धन्यवाद! बताओ आज तुम्हारे लिए क्या करूँ?';
      case 'thank_you': return 'कोई बात नहीं! जब भी ज़रूरत हो बस बोल देना।';
      case 'task_created': return `हो गया! मैंने ${s('date')} के लिए "${s('title')}" कार्य आपकी एआई डायरी में जोड़ दिया है।`;
      case 'added_gifts': return `हो गया! मैंने ${s('who')} के लिए ${s('names')} शॉपिंग लिस्ट में जोड़ दिया है।`;
      case 'draft_wish': return `ये रहा ${s('who')} के लिए प्यारा संदेश: ${s('wish')}`;
      case 'snoozed': return `ठीक है, मैं ${s('title')} को ${s('mins')} मिनट बाद फिर याद दिला दूँगी।`;
      case 'marked_bought': return `बढ़िया! ${s('names')} खरीदा हुआ मार्क कर दिया है। अभी ${s('left')} आइटम बाकी हैं।`;
      case 'marked_done': return `शाबाश! "${s('title')}" पूरा मार्क कर दिया है।`;
      case 'daily_summary': return `आज तुम्हारे पास ${s('todos')} काम, ${s('rems')} रिमाइंडर और ${s('shop')} शॉपिंग आइटम बाकी हैं।${s('extra')}`;
      case 'shopping_list': return `तुम्हें अभी ${s('items')} लेना है। कुछ और जोड़ना है क्या?`;
      case 'shopping_empty': return 'तुम्हारी शॉपिंग लिस्ट अभी खाली है!';
      case 'gift_with_prefs': return `नोट्स के अनुसार ${s('who')} को ${s('prefs')} पसंद है। शॉपिंग लिस्ट में जोड़ दूँ?`;
      case 'gift_generic': return `${s('who')} के लिए ताज़े फूल, चॉकलेट या कार्ड बेहतरीन रहेगा। जोड़ दूँ?`;
      case 'note_recall': return `तुम्हारे नोट "${s('title')}" में लिखा है: ${s('content')}`;
      case 'dump_sorted': return `बढ़िया, सब कुछ सेट कर दिया है! ${s('summary')}${s('bdayHint')}`;
      default: return `मैंने सुना: "${s('text')}"। काम जोड़ूँ, दुनिया की खबर बताऊँ, या आज का शेड्यूल सुनाऊँ?`;
    }
  }

  if (style === 'hinglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Main sun rahi hoon. Batao aaj kya chal raha hai?';
      case 'how_are_you': return 'Main bilkul badhiya hoon! Tum batao, aaj kya help karoon?';
      case 'thank_you': return 'Arre koi baat nahi! Jab bhi zaroorat ho bol dena.';
      case 'task_created': return `Done! Maine ${s('date')} ke liye "${s('title')}" task tumhari AI Dairy mein add kar diya hai.`;
      case 'added_gifts': return `Ho gaya! Maine ${s('who')} ke liye ${s('names')} shopping list mein add kar diya hai.`;
      case 'draft_wish': return `Ye lo ${s('who')} ke liye wish: ${s('wish')}`;
      case 'snoozed': return `Done, ${s('title')} ko ${s('mins')} minute baad yaad dila dungi.`;
      case 'marked_bought': return `Nice! ${s('names')} bought mark kar diya hai. Ab ${s('left')} items baaki hain.`;
      case 'marked_done': return `Awesome! "${s('title')}" complete mark kar diya hai.`;
      case 'daily_summary': return `Aaj tumhare paas ${s('todos')} tasks, ${s('rems')} reminders aur ${s('shop')} shopping items hain.${s('extra')}`;
      case 'shopping_list': return `Shopping list mein abhi ${s('items')} hai.`;
      case 'shopping_empty': return 'Tumhari shopping list abhi bilkul clear hai!';
      case 'gift_with_prefs': return `Notes ke hisaab se ${s('who')} ko ${s('prefs')} pasand hai. Add kar doon?`;
      case 'gift_generic': return `${s('who')} ke liye flowers ya chocolate badhiya rahega. Add kar doon?`;
      case 'note_recall': return `Note "${s('title')}": ${s('content')}`;
      case 'dump_sorted': return `Sab neatly set ho gaya! ${s('summary')}${s('bdayHint')}`;
      default: return `Maine suna "${s('text')}". Task add karoon, news bataun, ya schedule sunaun?`;
    }
  }

  if (style === 'te') {
    switch (intent) {
      case 'greeting': return 'హాయ్! నేను వింటున్నాను. నువ్వు ఏమి చెప్పాలన్నా తెలుగులో చెప్పు, నేను అలాగే సమాధానం ఇస్తాను.';
      case 'how_are_you': return 'నేను చాలా బాగున్నాను! నువ్వు ఎలా ఉన్నావు? ఈరోజు ఏమి సహాయం చేయాలి?';
      case 'thank_you': return 'పరవాలేదు! ఎప్పుడైనా నన్ను అడుగు.';
      case 'task_created': return `అయిపోయింది! ${s('date')} కోసం "${s('title')}" పనిని నీ AI డైరీలో చేర్చాను.`;
      case 'added_gifts': return `అయిపోయింది! ${s('who')} కోసం ${s('names')} షాపింగ్ లిస్ట్‌లో యాడ్ చేశాను.`;
      case 'draft_wish': return `${s('who')} కోసం ఈ శుభాకాంక్ష: ${s('wish')}`;
      case 'snoozed': return `సరే, ${s('title')} గురించి ${s('mins')} నిమిషాల్లో మళ్లీ గుర్తు చేస్తాను.`;
      case 'marked_bought': return `బాగుంది! ${s('names')} కొన్నట్లు మార్క్ చేశాను. ఇంకా ${s('left')} ఐటమ్స్ ఉన్నాయి.`;
      case 'marked_done': return `సూపర్! "${s('title')}" పూర్తయినట్లు మార్క్ చేశాను.`;
      case 'daily_summary': return `ఈరోజు నీకు ${s('todos')} పనులు, ${s('rems')} రిమైండర్లు మరియు ${s('shop')} షాపింగ్ ఐటమ్స్ ఉన్నాయి.${s('extra')}`;
      case 'shopping_list': return `నీ షాపింగ్ లిస్ట్‌లో ${s('items')} ఉన్నాయి.`;
      case 'shopping_empty': return 'నీ షాపింగ్ లిస్ట్ ఇప్పుడు ఖాళీగా ఉంది!';
      case 'gift_with_prefs': return `నీ నోట్స్ ప్రకారం ${s('who')} కి ${s('prefs')} ఇష్టం. యాడ్ చేయమంటావా?`;
      case 'gift_generic': return `${s('who')} కోసం పూల బొకే లేదా చాక్లెట్లు బాగుంటాయి. యాడ్ చేయమంటావా?`;
      case 'note_recall': return `నీ నోట్ "${s('title')}": ${s('content')}`;
      case 'dump_sorted': return `బాగుంది! అన్నీ చక్కగా సర్దేసాను. ${s('summary')}${s('bdayHint')}`;
      default: return `నువ్వు "${s('text')}" అన్నావని విన్నాను. పని యాడ్ చేయాలా, వార్తలు చెప్పాలా, లేదా ఈరోజు ప్లాన్ చెప్పమంటావా?`;
    }
  }

  if (style === 'tenglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Nenu vintunnanu. Cheppu eeroju em help cheyali?';
      case 'how_are_you': return 'Nenu chala baagunnanu! Nuvvu ela unnav?';
      case 'thank_you': return 'Parledu! Eppudaina cheppu.';
      case 'task_created': return `Done! ${s('date')} kosam "${s('title')}" task nee AI Dairy lo add chesanu.`;
      case 'added_gifts': return `Aipoindi! ${s('who')} kosam ${s('names')} shopping list lo add chesanu.`;
      case 'draft_wish': return `${s('who')} kosam wish: ${s('wish')}`;
      case 'snoozed': return `Okay, ${s('mins')} minutes tarvata ${s('title')} malli gurtu chestanu.`;
      case 'daily_summary': return `Eeroju neeku ${s('todos')} tasks, ${s('rems')} reminders, ${s('shop')} shopping items unnayi.${s('extra')}`;
      case 'shopping_list': return `Nee shopping list lo ${s('items')} unnayi.`;
      case 'shopping_empty': return 'Nee shopping list clear ga undi!';
      case 'gift_with_prefs': return `Notes prakaram ${s('who')} ki ${s('prefs')} ishtam. Add cheyamantava?`;
      case 'gift_generic': return `${s('who')} kosam flowers leda chocolates baaguntayi.`;
      case 'note_recall': return `Note "${s('title')}": ${s('content')}`;
      case 'dump_sorted': return `Anni neat ga sort chesesanu! ${s('summary')}${s('bdayHint')}`;
      default: return `Nenu vinna: "${s('text')}". Task add cheyala, news cheppala, leda schedule cheppala?`;
    }
  }

  if (style === 'ta') {
    switch (intent) {
      case 'greeting': return 'வணக்கம்! நான் தமிழில் கேட்டுக்கொண்டிருக்கிறேன். இன்று என்ன செய்ய வேண்டும் என்று சொல்லுங்கள்.';
      case 'how_are_you': return 'நான் மிகவும் நன்றாக இருக்கிறேன்! நீங்கள் எப்படி இருக்கிறீர்கள்?';
      case 'thank_you': return 'பரவாயில்லை! எப்போது வேண்டுமானாலும் கேளுங்கள்.';
      case 'task_created': return `முடிந்தது! ${s('date')} க்காக "${s('title')}" பணியை உங்கள் AI டைரியில் சேர்த்துவிட்டேன்.`;
      case 'added_gifts': return `முடிந்தது! ${s('who')} காக ${s('names')} ஐ ஷாப்பிங் பட்டியலில் சேர்த்தேன்.`;
      case 'draft_wish': return `${s('who')} கான வாழ்த்து: ${s('wish')}`;
      case 'snoozed': return `சரி, ${s('mins')} நிமிடங்களில் ${s('title')} பற்றி நினைவூட்டுகிறேன்.`;
      case 'marked_done': return `சூப்பர்! "${s('title')}" முடிந்தது எனக் குறித்தேன்.`;
      case 'daily_summary': return `இன்று ${s('todos')} பணிகள், ${s('rems')} நினைவூட்டல்கள், ${s('shop')} ஷாப்பிங் பொருட்கள் உள்ளன.${s('extra')}`;
      case 'shopping_list': return `ஷாப்பிங் பட்டியலில் ${s('items')} உள்ளன.`;
      case 'shopping_empty': return 'உங்கள் ஷாப்பிங் பட்டியல் காலியாக உள்ளது!';
      case 'note_recall': return `குறிப்பு "${s('title')}": ${s('content')}`;
      case 'dump_sorted': return `சூப்பர்! எல்லாவற்றையும் சரியாக பிரித்து வைத்தேன். ${s('summary')}`;
      default: return `நீங்கள் "${s('text')}" என்று சொன்னீர்கள். பணி சேர்க்கவா அல்லது செய்திகளைச் சொல்லவா?`;
    }
  }

  if (style === 'tanglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Naan ketkuren. Solunga enna help pannanum?';
      case 'task_created': return `Done! ${s('date')} ku "${s('title')}" task AI Dairy la add pannitten.`;
      case 'daily_summary': return `Innaiku ${s('todos')} tasks, ${s('rems')} reminders, ${s('shop')} shopping iruku.`;
      case 'dump_sorted': return `Ellam neat ah sort pannitten! ${s('summary')}`;
      default: return `Neenga "${s('text')}" nu sonninga. Task add pannava illa news sollava?`;
    }
  }

  if (style === 'kn') {
    switch (intent) {
      case 'greeting': return 'ನಮಸ್ಕಾರ! ನಾನು ಕನ್ನಡದಲ್ಲಿ ಕೇಳುತ್ತಿದ್ದೇನೆ. ಇಂದು ಏನು ಮಾಡಬೇಕು ಎಂದು ಹೇಳಿ.';
      case 'how_are_you': return 'ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ! ನೀವು ಹೇಗಿದ್ದೀರಾ?';
      case 'thank_you': return 'ಪರವಾಗಿಲ್ಲ! ಯಾವಾಗ ಬೇಕಾದರೂ ಕೇಳಿ.';
      case 'task_created': return `ಆಯ್ತು! ${s('date')} ಗಾಗಿ "${s('title')}" ಕೆಲಸವನ್ನು ನಿಮ್ಮ AI ಡೈರಿಯಲ್ಲಿ ಸೇರಿಸಿದ್ದೇನೆ.`;
      case 'added_gifts': return `ಆಯ್ತು! ${s('who')} ಗಾಗಿ ${s('names')} ಸೇರಿಸಿದ್ದೇನೆ.`;
      case 'daily_summary': return `ಇಂದು ${s('todos')} ಕೆಲಸಗಳು, ${s('rems')} ಜ್ಞಾಪನೆಗಳು ಮತ್ತು ${s('shop')} ಶಾಪಿಂಗ್ ವಸ್ತುಗಳಿವೆ.`;
      case 'dump_sorted': return `ಸೂಪರ್! ಎಲ್ಲವನ್ನೂ ಸರಿಯಾಗಿ ಜೋಡಿಸಿದ್ದೇನೆ. ${s('summary')}`;
      default: return `ನೀವು "${s('text')}" ಎಂದು ಹೇಳಿದ್ದೀರಿ. ಮುಂದೆ ಏನು ಮಾಡಲಿ ಹೇಳಿ!`;
    }
  }

  if (style === 'kanglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Naanu keltiddini. Ivattu enu help maadbeku?';
      case 'task_created': return `Done! ${s('date')} ge "${s('title')}" task add maadidini.`;
      case 'daily_summary': return `Ivattu ${s('todos')} tasks, ${s('rems')} reminders, ${s('shop')} shopping ive.`;
      default: return `Neenu "${s('text')}" anta helidya. Task add maadla illa news helala?`;
    }
  }

  if (style === 'ml') {
    switch (intent) {
      case 'greeting': return 'നമസ്കാരം! ഞാൻ മലയാളത്തിൽ കേൾക്കുന്നു. ഇന്ന് എന്താണ് സഹായം വേണ്ടത്?';
      case 'how_are_you': return 'ഞാൻ സുഖമായിരിക്കുന്നു! നിങ്ങൾക്ക് എങ്ങനെയുണ്ട്?';
      case 'thank_you': return 'സാരമില്ല! എപ്പോൾ വേണമെങ്കിലും ചോദിക്കൂ.';
      case 'task_created': return `ശരി! ${s('date')} ലേക്ക് "${s('title')}" എന്ന ജോലി നിങ്ങളുടെ AI ഡയറിയിൽ ചേർത്തു.`;
      case 'daily_summary': return `ഇന്ന് ${s('todos')} ജോലികളും ${s('rems')} ഓർമ്മപ്പെടുത്തലുകളും ${s('shop')} ഷോപ്പിംഗ് ഇനങ്ങളുമുണ്ട്.`;
      case 'dump_sorted': return `എല്ലാം ഭംഗിയായി ക്രമീകരിച്ചു! ${s('summary')}`;
      default: return `നിങ്ങൾ "${s('text')}" എന്ന് പറഞ്ഞു. എന്തു സഹായമാണ് വേണ്ടത്?`;
    }
  }

  if (style === 'manglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Njan kelkkunnund. Innu entha cheyyendath?';
      case 'task_created': return `Done! ${s('date')} nu "${s('title')}" task add cheythu.`;
      default: return `Ningal "${s('text')}" ennu paranju. Enthenkilum add cheyyano?`;
    }
  }

  if (style === 'bn') {
    switch (intent) {
      case 'greeting': return 'নমস্কার! আমি বাংলায় শুনছি। বলুন আজ কীভাবে সাহায্য করতে পারি?';
      case 'how_are_you': return 'আমি ভালো আছি! আপনি কেমন আছেন?';
      case 'thank_you': return 'কোনো ব্যাপার না! যখন দরকার হবে বলবেন।';
      case 'task_created': return `হয়ে গেছে! ${s('date')} এর জন্য "${s('title')}" কাজটি আপনার এআই ডায়েরিতে যোগ করেছি।`;
      case 'daily_summary': return `আজ আপনার ${s('todos')}টি কাজ, ${s('rems')}টি রিমাইন্ডার এবং ${s('shop')}টি কেনাকাটার জিনিস আছে।`;
      case 'dump_sorted': return `দারুণ! সবকিছু সুন্দর করে সাজিয়ে রেখেছি। ${s('summary')}`;
      default: return `আমি শুনলাম: "${s('text')}"। কাজ যোগ করব নাকি খবর বলব?`;
    }
  }

  if (style === 'banglish') {
    switch (intent) {
      case 'greeting': return 'Hey! Ami shunchi. Bolo aaj ki help korbo?';
      case 'task_created': return `Done! ${s('date')} er jonno "${s('title')}" task add korechi.`;
      default: return `Tumi "${s('text')}" bolle. Task add korbo na khobor bolbo?`;
    }
  }

  if (style === 'mr') {
    switch (intent) {
      case 'greeting': return 'नमस्कार! मी मराठीत ऐकत आहे. आज काय मदत करू ते सांगा.';
      case 'how_are_you': return 'मी मजेत आहे! तुम्ही कसे आहात?';
      case 'thank_you': return 'काही हरकत नाही! कधीही विचारा.';
      case 'task_created': return `झाले! ${s('date')} साठी "${s('title')}" हे काम तुमच्या AI डायरीत जोडले आहे.`;
      case 'daily_summary': return `आज तुमच्याकडे ${s('todos')} कामे, ${s('rems')} रिमाइंडर्स आणि ${s('shop')} खरेदीच्या वस्तू आहेत.`;
      case 'dump_sorted': return `छान! सर्व काही नीट लावून ठेवले आहे. ${s('summary')}`;
      default: return `तुम्ही "${s('text')}" म्हणालात. काम जोडू का किंवा बातम्या सांगू?`;
    }
  }

  if (style === 'gu') {
    switch (intent) {
      case 'greeting': return 'નમસ્તે! હું ગુજરાતીમાં સાંભળી રહી છું. આજે શું મદદ કરું?';
      case 'how_are_you': return 'હું મજામાં છું! તમે કેમ છો?';
      case 'thank_you': return 'કોઈ વાંધો નહીં! ગમે ત્યારે કહેજો.';
      case 'task_created': return `થઈ ગયું! ${s('date')} માટે "${s('title')}" કાર્ય તમારી AI ડાયરીમાં ઉમેરી દીધું છે.`;
      case 'daily_summary': return `આજે તમારી પાસે ${s('todos')} કાર્યો, ${s('rems')} રિમાઇન્ડર અને ${s('shop')} ખરીદીની વસ્તુઓ છે.`;
      case 'dump_sorted': return `સરસ! બધું વ્યવસ્થિત ગોઠવી દીધું છે. ${s('summary')}`;
      default: return `મેં સાંભળ્યું: "${s('text')}". કાર્ય ઉમેરું કે સમાચાર જણાવું?`;
    }
  }

  if (style === 'pa') {
    switch (intent) {
      case 'greeting': return 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਪੰਜਾਬੀ ਵਿੱਚ ਸੁਣ ਰਹੀ ਹਾਂ। ਦੱਸੋ ਅੱਜ ਕੀ ਮਦਦ ਕਰਾਂ?';
      case 'how_are_you': return 'ਮੈਂ ਬਿਲਕੁਲ ਠੀਕ ਹਾਂ! ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?';
      case 'thank_you': return 'ਕੋਈ ਗੱਲ ਨਹੀਂ! ਜਦੋਂ ਲੋੜ ਹੋਵੇ ਦੱਸ ਦਿਓ।';
      case 'task_created': return `ਹੋ ਗਿਆ! ${s('date')} ਲਈ "${s('title')}" ਕੰਮ ਤੁਹਾਡੀ AI ਡਾਇਰੀ ਵਿੱਚ ਜੋੜ ਦਿੱਤਾ ਹੈ।`;
      case 'daily_summary': return `ਅੱਜ ਤੁਹਾਡੇ ਕੋਲ ${s('todos')} ਕੰਮ, ${s('rems')} ਰੀਮਾਈਂਡਰ ਅਤੇ ${s('shop')} ਖਰੀਦਦਾਰੀ ਦੀਆਂ ਚੀਜ਼ਾਂ ਹਨ।`;
      case 'dump_sorted': return `ਵਧੀਆ! ਸਭ ਕੁਝ ਸਹੀ ਢੰਗ ਨਾਲ ਸੈੱਟ ਕਰ ਦਿੱਤਾ ਹੈ। ${s('summary')}`;
      default: return `ਮੈਂ ਸੁਣਿਆ: "${s('text')}"। ਕੰਮ ਜੋੜਾਂ ਜਾਂ ਖ਼ਬਰਾਂ ਦੱਸਾਂ?`;
    }
  }

  if (style === 'or') {
    switch (intent) {
      case 'greeting': return 'ନମସ୍କାର! ମୁଁ ଓଡ଼ିଆରେ ଶୁଣୁଛି। ଆଜି କିପରି ସାହାଯ୍ୟ କରିବି?';
      case 'task_created': return `ହୋଇଗଲା! ${s('date')} ପାଇଁ "${s('title')}" କାମଟି ଆପଣଙ୍କ AI ଡାଏରୀରେ ଯୋଡ଼ି ଦିଆଗଲା।`;
      case 'daily_summary': return `ଆଜି ଆପଣଙ୍କର ${s('todos')}ଟି କାମ, ${s('rems')}ଟି ରିମାଇଣ୍ଡର ଏବଂ ${s('shop')}ଟି ସପିଂ ଜିନିଷ ଅଛି।`;
      default: return `ମୁଁ ଶୁଣିଲି: "${s('text')}"। କାମ ଯୋଡ଼ିବି କି ଖବର କହିବି?`;
    }
  }

  if (style === 'as') {
    switch (intent) {
      case 'greeting': return 'নমস্কাৰ! মই অসমীয়াত শুনি আছোঁ। আজি কেনেকৈ সহায় কৰিম?';
      case 'task_created': return `হৈ গ'ল! ${s('date')} ৰ বাবে "${s('title')}" কামটো আপোনাৰ AI ডায়েৰীত যোগ কৰিলোঁ।`;
      case 'daily_summary': return `আজি আপোনাৰ ${s('todos')}টা কাম, ${s('rems')}টা ৰিমাইণ্ডাৰ আৰু ${s('shop')}টা বজাৰৰ বস্তু আছে।`;
      default: return `মই শুনিলোঁ: "${s('text')}"। কাম যোগ কৰিম নে খবৰ ক'ম?`;
    }
  }

  if (style === 'ur') {
    switch (intent) {
      case 'greeting': return 'السلام علیکم! میں اردو میں سن رہی ہوں۔ بتائیے آج کیا مدد کروں؟';
      case 'how_are_you': return 'میں بالکل ٹھیک ہوں! آپ کیسے ہیں؟';
      case 'thank_you': return 'کوئی بات نہیں! جب چاہیں پوچھ لیں۔';
      case 'task_created': return `ہو گیا! ${s('date')} کے لیے "${s('title')}" کام آپ کی AI ڈائری میں شامل کر دیا ہے۔`;
      case 'daily_summary': return `آج آپ کے پاس ${s('todos')} کام، ${s('rems')} یاد دہانیاں اور ${s('shop')} خریداری کی چیزیں ہیں۔`;
      default: return `میں نے سنا: "${s('text')}"۔ کام شامل کروں یا خبریں بتاؤں؟`;
    }
  }

  if (style === 'ne') {
    switch (intent) {
      case 'greeting': return 'नमस्ते! म नेपालीमा सुन्दै छु। आज के मद्दत गरूँ?';
      case 'task_created': return `भयो! ${s('date')} को लागि "${s('title')}" काम तपाईंको AI डायरीमा थपियो।`;
      case 'daily_summary': return `आज तपाईंसँग ${s('todos')} काम, ${s('rems')} रिमाइन्डर र ${s('shop')} किनमेल छन्।`;
      default: return `मैले सुनें: "${s('text')}"। काम थपूँ कि समाचार सुनाऊँ?`;
    }
  }

  if (style === 'sa') {
    switch (intent) {
      case 'greeting': return 'नमस्ते! अहं संस्कृते शृणोमि। अद्य किं सहाय्यं करोमि?';
      case 'task_created': return `सिद्धम्! ${s('date')} कृते "${s('title')}" कार्यं योजितम्।`;
      default: return `अहं श्रुतवती: "${s('text')}"। किम् अहं सहाय्यं करोमि?`;
    }
  }

  if (style === 'kok' || style === 'mai' || style === 'doi' || style === 'brx') {
    if (intent === 'task_created') return `झालें! ${s('date')} खातीर "${s('title')}" कार्य जोडलें।`;
    if (intent === 'greeting') return 'नमस्कार! हांव तुमचें आयकतां। आयज कितें मदत करूं?';
    return `हांवें आयकलें: "${s('text')}"।`;
  }

  if (style === 'mni') {
    if (intent === 'task_created') return `লোইরে! ${s('date')} গী ওইনা "${s('title')}" থবক হাপচিল্লে।`;
    return `খুরুমজরি! ঐহাক মণিপুরীদা তারে: "${s('text')}"।`;
  }

  if (style === 'sd') {
    if (intent === 'task_created') return `ٿي ويو! ${s('date')} لاءِ "${s('title')}" ڪم شامل ڪيو ويو۔`;
    return `سلام! مان سنڌي ۾ ٻڌي رهي آهيان: "${s('text')}"۔`;
  }

  if (style === 'ks') {
    if (intent === 'task_created') return `گۆو! ${s('date')} خٲطرٕ "${s('title')}" کٲم آیہِ شامل کرنہٕ۔`;
    return `آداب! بہٕ چھس کٲشُر منز بوزان: "${s('text')}"۔`;
  }

  if (style === 'sat') {
    if (intent === 'task_created') return `ᱦᱩᱭᱮᱱᱟ! ${s('date')} ᱞᱟᱹᱜᱤᱫ "${s('title')}" ᱠᱟᱹᱢᱤ ᱥᱮᱞᱮᱫ ᱮᱱᱟ᱾`;
    return `ᱡᱚᱦᱟᱨ! ᱤᱧ ᱥᱟᱱᱛᱟᱲᱤ ᱛᱮ ᱟᱸᱡᱚᱢ ᱮᱫᱟ: "${s('text')}"᱾`;
  }

  if (style === 'es') {
    switch (intent) {
      case 'greeting': return '¡Hola! Te escucho. Cuéntame qué tienes en mente hoy.';
      case 'how_are_you': return '¡Estoy súper bien! ¿En qué te puedo ayudar hoy?';
      case 'thank_you': return '¡De nada! Aquí estoy cuando me necesites.';
      case 'task_created': return `¡Listo! Creé la tarea "${s('title')}" para ${s('date')}.`;
      case 'daily_summary': return `Hoy tienes ${s('todos')} tareas, ${s('rems')} recordatorios y ${s('shop')} compras.${s('extra')}`;
      default: return `Te escuché decir "${s('text')}". ¿Quieres agregar una tarea o ver noticias del mundo?`;
    }
  }

  if (style === 'fr') {
    switch (intent) {
      case 'greeting': return "Coucou ! Je t'écoute. Comment puis-je t'aider aujourd'hui ?";
      case 'task_created': return `C'est fait ! J'ai ajouté la tâche "${s('title')}" pour ${s('date')}.`;
      case 'daily_summary': return `Tu as ${s('todos')} tâches, ${s('rems')} rappels et ${s('shop')} articles aujourd'hui.${s('extra')}`;
      default: return `J'ai entendu "${s('text')}". Veux-tu ajouter une tâche ou écouter les actualités ?`;
    }
  }

  if (style === 'de') {
    switch (intent) {
      case 'greeting': return 'Hey! Ich höre dir zu. Wie kann ich dir heute helfen?';
      case 'task_created': return `Erledigt! Ich habe die Aufgabe "${s('title')}" für ${s('date')} hinzugefügt.`;
      case 'daily_summary': return `Du hast heute ${s('todos')} Aufgaben, ${s('rems')} Erinnerungen und ${s('shop')} Einkäufe.${s('extra')}`;
      default: return `Ich habe "${s('text')}" gehört. Soll ich eine Aufgabe hinzufügen?`;
    }
  }

  // Natural warm English (India)
  switch (intent) {
    case 'greeting': return "Hey! I'm listening in English or any Indian language — just speak naturally and I'll switch and reply in your exact language.";
    case 'how_are_you': return "I'm doing great, thanks for asking! How can I help with your day or anything around the globe?";
    case 'thank_you': return "Of course! Anytime you need anything, just speak to me.";
    case 'task_created': return `Done! I created a task in your AI Dairy for ${s('date')}: "${s('title')}". You'll see it right under that date on your calendar.`;
    case 'added_gifts': return `Done! I added ${s('names')} for ${s('who')} to your shopping list. Want me to draft a birthday wish too?`;
    case 'draft_wish': return `Here's one for ${s('who')}: ${s('wish')}. Want me to make it funnier or shorter?`;
    case 'snoozed': return `Sure thing! I'll snooze ${s('title')} and check back with you in ${s('mins')} minutes.`;
    case 'marked_bought': return `Nice, I checked off ${s('names')}. You've got ${s('left')} items left on your list.`;
    case 'marked_done': return `Awesome, I marked ${s('title')} as done.`;
    case 'daily_summary': return `You've got ${s('todos')} open tasks, ${s('rems')} reminders, and ${s('shop')} items to pick up today.${s('extra')}`;
    case 'shopping_list': return `Right now you need to pick up ${s('items')}.`;
    case 'shopping_empty': return 'Your shopping list is completely clear right now!';
    case 'gift_with_prefs': return `From your personal notes, ${s('who')} loves ${s('prefs')}. Should I add both to your shopping list?`;
    case 'gift_generic': return `For ${s('who')}, fresh flowers, dark chocolate, or a card always works well. Add any to your shopping list?`;
    case 'note_recall': return `From your note ${s('title')}: ${s('content')}`;
    case 'dump_sorted': return `Got it! Everything's neatly organized. ${s('summary')}${s('bdayHint')}`;
    default: return `I heard you say, "${s('text')}". Ask me anything around the globe, switch to any Indian language, or say "Make a task to..."`;
  }
}
