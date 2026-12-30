import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
  resultIndex: number;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

// Well-known high-quality female voice names across Edge, Chrome, Windows, macOS, Android, iOS
const FEMALE_VOICE_HINTS =
  /\b(female|neerja|swara|shruti|pallavi|sapna|sobha|tanishaa|aarohi|dhwani|arya|aria|jenny|sonia|libby|samantha|ava|allison|kate|serena|moira|karen|tessa|fiona|zira|hazel|susan|heera|kalpana|veena|lekha|aditi|raveena|kajal|elvira|helena|sabina|paloma|monica|paulina|denise|hortense|amelie|amélie|audrey|katja|hedda|vicki|elsa|isabella|luciana|francisca|ayumi|haruka|kyoko|yuna|sun-hi|xiaoxiao|huihui|yaoyao|mei-jia|sin-ji|svetlana|irina|milena|salma|zariyah|google\s+(?:uk\s+english\s+female|us\s+english|हिन्दी|తెలుగు|தமிழ்|ಕನ್ನಡ|മലയാളം|বাংলা|español|français|deutsch|italiano|português|日本語|한국어|普通话))\b/i;

const MALE_VOICE_HINTS =
  /\b(male|david|mark|george|daniel|james|rishi|prabhat|hemant|mohan|valluvar|gagan|madhur|midhun|bashkar|manohar|arnab|jorge|pablo|diego|henri|claude|thomas|stefan|conrad|pietro|ichiro|keita|injoon|yunxi|dmitry|pavel|shakir|hamed|aaron|alex|fred|bruce|ralph|oliver|ryan|guy|eric)\b/i;

export function isLikelyFemaleVoice(name: string): boolean {
  return FEMALE_VOICE_HINTS.test(name) && !MALE_VOICE_HINTS.test(name);
}

/**
 * Strips markdown symbols, emojis, and raw URLs so TTS sounds warm and natural like Gemini Live.
 */
function sanitizeForLiveSpeech(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>~]+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s*[•|]\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function scoreFemaleVoice(
  voice: SpeechSynthesisVoice,
  targetLang: string,
  preferFemale: boolean
): number {
  const vLang = voice.lang.toLowerCase();
  const tLang = targetLang.toLowerCase();
  const baseLang = tLang.split('-')[0];
  const name = voice.name;

  let score = 0;

  // Match the exact language first so she replies fluently in EVERY language
  if (vLang === tLang) score += 100;
  else if (vLang.startsWith(baseLang + '-')) score += 85;
  else if (vLang === baseLang) score += 80;
  else return -1000;

  // Prefer natural/neural/online voices (closest to Gemini Live Chat quality)
  if (/natural|neural|online|google|premium|enhanced/i.test(name)) score += 35;

  // Strongly prioritize female voices
  if (preferFemale) {
    if (FEMALE_VOICE_HINTS.test(name)) score += 55;
    if (MALE_VOICE_HINTS.test(name)) score -= 65;
  }

  return score;
}

// Closest Indian speech-synthesis family fallbacks when an OS lacks a rare native voice pack
const INDIAN_TTS_FALLBACKS: Record<string, string[]> = {
  hi: ['hi-in', 'mr-in', 'en-in'],
  mr: ['mr-in', 'hi-in', 'en-in'],
  sa: ['sa-in', 'hi-in', 'mr-in', 'en-in'],
  ne: ['ne-np', 'ne-in', 'hi-in', 'en-in'],
  kok: ['kok-in', 'mr-in', 'hi-in', 'en-in'],
  mai: ['mai-in', 'hi-in', 'en-in'],
  doi: ['doi-in', 'hi-in', 'pa-in', 'en-in'],
  brx: ['brx-in', 'hi-in', 'bn-in', 'en-in'],
  te: ['te-in', 'en-in'],
  ta: ['ta-in', 'ta-sg', 'en-in'],
  kn: ['kn-in', 'en-in'],
  ml: ['ml-in', 'en-in'],
  bn: ['bn-in', 'bn-bd', 'hi-in', 'en-in'],
  as: ['as-in', 'bn-in', 'hi-in', 'en-in'],
  mni: ['mni-in', 'bn-in', 'hi-in', 'en-in'],
  or: ['or-in', 'bn-in', 'hi-in', 'en-in'],
  gu: ['gu-in', 'hi-in', 'en-in'],
  pa: ['pa-in', 'hi-in', 'en-in'],
  ur: ['ur-in', 'ur-pk', 'hi-in', 'en-in'],
  sd: ['sd-in', 'ur-in', 'ur-pk', 'hi-in', 'en-in'],
  ks: ['ks-in', 'ur-in', 'ur-pk', 'hi-in', 'en-in'],
  sat: ['sat-in', 'hi-in', 'bn-in', 'en-in'],
};

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: string,
  preferFemale: boolean,
  preferredURI?: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const targetBase = targetLang.toLowerCase().split('-')[0];

  // Honor manual voice choice only when it speaks the target language
  if (preferredURI) {
    const manual = voices.find((v) => v.voiceURI === preferredURI);
    if (manual && manual.lang.toLowerCase().startsWith(targetBase)) {
      return manual;
    }
  }

  // Try exact locale first, then closest Indian language family fallback
  const candidateLangs = INDIAN_TTS_FALLBACKS[targetBase]
    ? [targetLang, ...INDIAN_TTS_FALLBACKS[targetBase]]
    : [targetLang];

  for (const cand of candidateLangs) {
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -999;

    for (const v of voices) {
      const s = scoreFemaleVoice(v, cand, preferFemale);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }

    if (best && bestScore > -500) return best;
  }

  // Graceful fallback to the most natural female voice available
  const fallbackFemale = voices.find(
    (v) =>
      FEMALE_VOICE_HINTS.test(v.name) &&
      !MALE_VOICE_HINTS.test(v.name) &&
      /natural|neural|online|google/i.test(v.name)
  );
  return fallbackFemale || voices.find((v) => FEMALE_VOICE_HINTS.test(v.name)) || voices[0] || null;
}

export function useSpeechEngine(options: {
  language: string;
  preferFemaleVoice: boolean;
  voiceOutputEnabled: boolean;
  speechRate: number;
  voiceURI: string;
}) {
  const { language, preferFemaleVoice, voiceOutputEnabled, speechRate, voiceURI } = options;

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [activeVoiceName, setActiveVoiceName] = useState<string>('');
  const [activeVoiceLang, setActiveVoiceLang] = useState<string>(language);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isListeningRef = useRef(false);
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const ttsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      const best = pickBestVoice(available, language, preferFemaleVoice, voiceURI);
      if (best) {
        setActiveVoiceName(best.name);
        setActiveVoiceLang(best.lang);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported, language, preferFemaleVoice, voiceURI]);

  const stopSpeaking = useCallback(() => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [ttsSupported]);

  const speak = useCallback(
    (text: string, opts?: { lang?: string; force?: boolean; onEnd?: () => void }) => {
      const cleanText = sanitizeForLiveSpeech(text);
      if (!ttsSupported || (!voiceOutputEnabled && !opts?.force) || !cleanText) {
        opts?.onEnd?.();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        const targetLang = opts?.lang || language;
        const chosenVoice = pickBestVoice(voices, targetLang, preferFemaleVoice, voiceURI);

        utterance.lang = chosenVoice?.lang || targetLang;
        // Gemini Live-style warm, smooth, expressive female voice cadence
        utterance.rate = Math.min(1.4, Math.max(0.8, speechRate || 1.0));
        utterance.pitch =
          preferFemaleVoice && chosenVoice && MALE_VOICE_HINTS.test(chosenVoice.name)
            ? 1.28 // Gentle lift only if OS has no female pack for this locale
            : 1.04;

        if (chosenVoice) {
          utterance.voice = chosenVoice;
          setActiveVoiceName(chosenVoice.name);
          setActiveVoiceLang(chosenVoice.lang);
        } else {
          setActiveVoiceLang(targetLang);
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          setIsSpeaking(false);
          opts?.onEnd?.();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          opts?.onEnd?.();
        };

        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        opts?.onEnd?.();
      }
    },
    [ttsSupported, voiceOutputEnabled, language, preferFemaleVoice, speechRate, voiceURI, voices]
  );

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
  }, []);

  const startListening = useCallback(
    (handlers?: {
      onFinalText?: (fullText: string) => void;
      langOverride?: string;
      continuous?: boolean;
    }) => {
      setError(null);
      if (!speechSupported) {
        setError(
          'Live microphone recognition is unavailable in this browser. You can type or tap "Try Sample Voice Dump" below.'
        );
        return false;
      }

      stopSpeaking();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }

      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition!;
      const recognition = new Ctor();
      recognition.continuous = handlers?.continuous ?? true;
      recognition.interimResults = true;
      recognition.lang = handlers?.langOverride || language;

      let accumulatedFinal = '';
      setFinalTranscript('');
      setInterimTranscript('');

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            accumulatedFinal += `${chunk} `;
          } else {
            interim += chunk;
          }
        }
        setFinalTranscript(accumulatedFinal.trim());
        setInterimTranscript(interim.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied. Allow mic access or use text/sample input.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected — tap the mic and speak naturally.');
        } else if (event.error !== 'aborted') {
          setError(`Voice input error: ${event.error}`);
        }
        isListeningRef.current = false;
        setIsListening(false);
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
        if (accumulatedFinal.trim() && handlers?.onFinalText) {
          handlers.onFinalText(accumulatedFinal.trim());
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        isListeningRef.current = true;
        setIsListening(true);
        return true;
      } catch {
        setError('Could not start microphone. Please try again.');
        return false;
      }
    },
    [speechSupported, stopSpeaking, language]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  return {
    speechSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    finalTranscript,
    interimTranscript,
    liveTranscript: `${finalTranscript}${finalTranscript && interimTranscript ? ' ' : ''}${interimTranscript}`.trim(),
    error,
    setError,
    voices,
    activeVoiceName,
    activeVoiceLang,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    resetTranscript: () => {
      setFinalTranscript('');
      setInterimTranscript('');
      setError(null);
    },
  };
}
