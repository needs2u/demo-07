import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// expo-speech-recognition throws on import when its native module isn't in the
// binary (Expo Go), so only load it once the module is known to be registered.
// Expo modules are not exposed on react-native's NativeModules, so that can't
// be used for this check.
let SpeechModule: any = null;
let useSpeechEvent: any = (_event: string, _listener: Function) => {};

if (Platform.OS !== 'web' && requireOptionalNativeModule('ExpoSpeechRecognition')) {
  try {
    const SpeechRec = require('expo-speech-recognition');
    SpeechModule = SpeechRec.ExpoSpeechRecognitionModule;
    useSpeechEvent = SpeechRec.useSpeechRecognitionEvent;
  } catch (e) {
    console.warn('expo-speech-recognition failed to load:', e);
  }
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access is needed for voice search.',
  'service-not-allowed': 'Voice recognition is turned off on this device.',
  'no-speech': "Didn't catch that. Tap the mic and try again.",
  'speech-timeout': "Didn't catch that. Tap the mic and try again.",
  'audio-capture': "Couldn't use the microphone. Tap the mic to try again.",
  'network': 'Voice search needs an internet connection.',
  'language-not-supported': 'This language is not supported for voice search.',
  'busy': 'Voice recognition is busy. Tap the mic to try again.',
};
const DEFAULT_ERROR = "Couldn't hear you. Tap the mic to try again.";

interface VoiceRecognitionOptions {
  // Speech events are global, so only the instance that is on screen reacts to them
  active: boolean;
  onFinalResult?: (text: string) => void;
  lang?: string;
}

export const useVoiceRecognition = ({ active, onFinalResult, lang = 'en-IN' }: VoiceRecognitionOptions) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorOccurred, setErrorOccurred] = useState(false);
  // Permission denied with "don't ask again" — only the system settings can grant it now
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const webRecognitionRef = useRef<any>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const fail = (message: string) => {
    setIsListening(false);
    setErrorOccurred(true);
    setStatusMessage(message);
  };

  useSpeechEvent('start', () => {
    if (!activeRef.current) return;
    setIsListening(true);
    setStatusMessage('Listening... Speak now');
  });

  useSpeechEvent('result', (event: any) => {
    if (!activeRef.current) return;
    const text = (event?.results?.[0]?.transcript || '').trim();
    if (!text) return;
    setTranscript(text);
    setStatusMessage(`Heard: "${text}"`);
    if (event.isFinal) onFinalResult?.(text);
  });

  useSpeechEvent('error', (event: any) => {
    if (!activeRef.current || event?.error === 'aborted') return;
    fail(ERROR_MESSAGES[event?.error] || DEFAULT_ERROR);
  });

  useSpeechEvent('end', () => {
    if (!activeRef.current) return;
    setIsListening(false);
  });

  const startWeb = async () => {
    const WebSpeechRecognition =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (!WebSpeechRecognition) {
      fail('Voice search is not available here. Type your search instead.');
      return;
    }

    if (webRecognitionRef.current) {
      try { webRecognitionRef.current.abort(); } catch (e) {}
    }
    const recognition = new WebSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = lang;

    recognition.onstart = () => {
      setIsListening(true);
      setStatusMessage('Listening... Speak now');
    };
    recognition.onresult = (event: any) => {
      let text = '';
      let isFinal = false;
      for (let i = 0; i < (event?.results?.length || 0); ++i) {
        text += (event.results[i][0]?.transcript || '') + ' ';
        isFinal = isFinal || event.results[i].isFinal;
      }
      text = text.trim();
      if (!text) return;
      setTranscript(text);
      setStatusMessage(`Heard: "${text}"`);
      if (isFinal) onFinalResult?.(text);
    };
    recognition.onerror = (event: any) => {
      if (event?.error === 'aborted') return;
      fail(ERROR_MESSAGES[event?.error] || DEFAULT_ERROR);
    };
    recognition.onend = () => setIsListening(false);

    recognition.start();
    webRecognitionRef.current = recognition;
  };

  const start = async () => {
    setErrorOccurred(false);
    setPermissionBlocked(false);
    setStatusMessage('Starting microphone...');
    try {
      if (!SpeechModule) {
        await startWeb();
        return;
      }

      const permission = await SpeechModule.requestPermissionsAsync();
      // The modal may have been closed while the system permission dialog was up
      if (!activeRef.current) return;
      if (!permission.granted) {
        const blocked = permission.canAskAgain === false;
        setPermissionBlocked(blocked);
        fail(
          blocked
            ? 'Microphone access is turned off. Enable it in Settings to use voice search.'
            : 'Microphone access is needed for voice search. Tap the mic to allow it.'
        );
        return;
      }
      if (!SpeechModule.isRecognitionAvailable()) {
        fail('Voice recognition is not available on this device. Type your search instead.');
        return;
      }

      SpeechModule.start({ lang, interimResults: true, maxAlternatives: 1 });
      setIsListening(true);
      setStatusMessage('Listening... Speak now');
    } catch (err) {
      console.warn('Voice recognition failed to start:', err);
      fail("Couldn't start voice search. Tap the mic to try again.");
    }
  };

  // discard: drop whatever was heard so far instead of delivering a final result
  const stop = (discard = false) => {
    try {
      if (SpeechModule) {
        if (discard) SpeechModule.abort();
        else SpeechModule.stop();
      }
    } catch (e) {}
    try {
      if (webRecognitionRef.current) {
        if (discard) webRecognitionRef.current.abort();
        else webRecognitionRef.current.stop();
        webRecognitionRef.current = null;
      }
    } catch (e) {}
    if (discard) setIsListening(false);
  };

  const reset = () => {
    setTranscript('');
    setErrorOccurred(false);
    setPermissionBlocked(false);
    setStatusMessage('');
  };

  return { isListening, transcript, setTranscript, statusMessage, errorOccurred, permissionBlocked, start, stop, reset };
};
