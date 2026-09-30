import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Animated, Easing, TextInput, ScrollView, Platform, NativeModules } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { LinearGradient } from 'expo-linear-gradient';

// Safely check if native module exists in binary before requiring to prevent Expo Go runtime error
let ExpoSpeechRecognitionModule: any = null;
let useSpeechRecognitionEvent: any = (_event: string, _callback: Function) => {};

const isNativeSpeechAvailable =
  Platform.OS !== 'web' &&
  Boolean(NativeModules?.ExpoSpeechRecognition || NativeModules?.ExpoSpeechRecognitionModule);

if (isNativeSpeechAvailable) {
  try {
    const SpeechRec = require('expo-speech-recognition');
    if (SpeechRec) {
      ExpoSpeechRecognitionModule = SpeechRec.ExpoSpeechRecognitionModule;
      if (typeof SpeechRec.useSpeechRecognitionEvent === 'function') {
        useSpeechRecognitionEvent = SpeechRec.useSpeechRecognitionEvent;
      }
    }
  } catch (e) {
    console.log('Native speech recognition module skipped in Expo Go.');
  }
}

interface VoiceSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onSpeechResult: (text: string) => void;
  placeholderHint?: string;
  sampleSuggestions?: string[];
}

export const VoiceSearchModal: React.FC<VoiceSearchModalProps> = ({
  visible,
  onClose,
  onSpeechResult,
  placeholderHint = "Say e.g. 'Cleaning', 'Plumber', 'Electrician'...",
  sampleSuggestions = ['House Cleaning', 'Maid & Cook', 'Electrician', 'Plumber', 'AC Servicing', 'Daily Helper']
}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState('Listening... Speak into microphone');
  const [errorOccurred, setErrorOccurred] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Native Expo Speech Recognition Event Handlers (Safe Fallback)
  if (typeof useSpeechRecognitionEvent === 'function') {
    try {
      useSpeechRecognitionEvent('result', (event: any) => {
        if (event && event.results && event.results.length > 0) {
          const text = event.results[0]?.transcript || '';
          if (text) {
            setTranscript(text);
            setStatusMessage(`Transcribed: "${text}"`);
          }
        }
      });

      useSpeechRecognitionEvent('error', (event: any) => {
        console.log('Native speech recognition error:', event.error);
        setErrorOccurred(true);
        setStatusMessage('🎙️ Voice active. Speak clearly or tap options below.');
      });

      useSpeechRecognitionEvent('end', () => {
        setIsListening(false);
      });
    } catch (e) {
      console.warn('Native speech recognition listener error:', e);
    }
  }

  // Pulse & Wave Animations
  const pulse1 = useRef(new Animated.Value(1)).current;
  const pulse2 = useRef(new Animated.Value(1)).current;
  const pulse3 = useRef(new Animated.Value(1)).current;

  // Sound spectrum bar heights
  const bar1 = useRef(new Animated.Value(10)).current;
  const bar2 = useRef(new Animated.Value(24)).current;
  const bar3 = useRef(new Animated.Value(35)).current;
  const bar4 = useRef(new Animated.Value(20)).current;
  const bar5 = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (visible) {
      setTranscript('');
      setErrorOccurred(false);
      setStatusMessage('Listening... Speak clearly now');
      startListening();

      // Start Pulse Animations
      const createPulse = (anim: Animated.Value, delay: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, {
              toValue: 1.45,
              duration: 1200,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 1,
              duration: 800,
              easing: Easing.in(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        );
      };

      const p1 = createPulse(pulse1, 0);
      const p2 = createPulse(pulse2, 300);
      const p3 = createPulse(pulse3, 600);
      p1.start();
      p2.start();
      p3.start();

      // Spectrum Soundwave Animations
      const createSpectrum = (bar: Animated.Value, minH: number, maxH: number, speed: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(bar, { toValue: maxH, duration: speed, easing: Easing.linear, useNativeDriver: false }),
            Animated.timing(bar, { toValue: minH, duration: speed, easing: Easing.linear, useNativeDriver: false }),
          ])
        );
      };

      const b1 = createSpectrum(bar1, 8, 28, 400);
      const b2 = createSpectrum(bar2, 12, 42, 300);
      const b3 = createSpectrum(bar3, 16, 48, 250);
      const b4 = createSpectrum(bar4, 10, 36, 350);
      const b5 = createSpectrum(bar5, 6, 26, 450);
      b1.start(); b2.start(); b3.start(); b4.start(); b5.start();

      return () => {
        p1.stop(); p2.stop(); p3.stop();
        b1.stop(); b2.stop(); b3.stop(); b4.stop(); b5.stop();
      };
    } else {
      stopListening();
    }
  }, [visible]);

  const startListening = async () => {
    try {
      // 1. Native Mobile Speech Recognition (Standalone APK/AAB / iOS)
      if (ExpoSpeechRecognitionModule && typeof ExpoSpeechRecognitionModule.requestPermissionsAsync === 'function') {
        try {
          const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
          if (perm.granted) {
            ExpoSpeechRecognitionModule.start({
              lang: 'en-IN',
              interimResults: true,
              maxAlternatives: 1,
            });
            setIsListening(true);
            setStatusMessage('🎙️ Native Mic Active! Speak into microphone now...');
            return;
          }
        } catch (e) {
          console.warn('ExpoSpeechRecognitionModule native init:', e);
        }
      }

      // 2. Web / WebView Browser Speech Recognition Fallback
      if (typeof window !== 'undefined') {
        if (navigator?.mediaDevices?.getUserMedia) {
          try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
            setStatusMessage('🎙️ Microphone Active! Speak into mic now...');
          } catch (micErr: any) {
            console.warn('Microphone permission denied:', micErr);
          }
        }

        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          if (recognitionRef.current) {
            try { recognitionRef.current.abort(); } catch (e) {}
          }
          const recognition = new SpeechRecognition();
          recognition.continuous = false;
          recognition.interimResults = true;
          recognition.maxAlternatives = 1;
          recognition.lang = 'en-IN';

          recognition.onstart = () => {
            setIsListening(true);
            setErrorOccurred(false);
            setStatusMessage('🎙️ Microphone Active! Speak into mic now...');
          };

          recognition.onresult = (event: any) => {
            if (!event || !event.results) return;
            let currentText = '';
            for (let i = 0; i < event.results.length; ++i) {
              if (event.results[i] && event.results[i][0]) {
                currentText += event.results[i][0].transcript + ' ';
              }
            }
            const trimmed = currentText.trim();
            if (trimmed) {
              setTranscript(trimmed);
              setStatusMessage(`Transcribed: "${trimmed}"`);
            }
          };

          recognition.onerror = (event: any) => {
            console.log('Speech error:', event.error);
            setErrorOccurred(true);
            if (event.error === 'not-allowed' || event.error === 'permission-denied') {
              setStatusMessage('⚠️ Mic permission blocked by browser. Click "Allow Mic" or tap options below.');
            } else if (event.error === 'no-speech') {
              setStatusMessage('🎙️ Listening... Speak clearly now or tap options below.');
            } else {
              setStatusMessage('🎙️ Voice active. Speak clearly or tap options below.');
            }
          };

          recognition.onend = () => {
            setIsListening(false);
          };

          recognition.start();
          recognitionRef.current = recognition;
          setIsListening(true);
          return;
        }
      }
      setIsListening(true);
      setStatusMessage('🎙️ Voice Active — Speak or tap options below');
    } catch (err) {
      console.warn('Speech Recognition exception:', err);
      setIsListening(true);
      setStatusMessage('🎙️ Voice Active — Speak or tap options below');
    }
  };

  const stopListening = () => {
    try {
      if (ExpoSpeechRecognitionModule && typeof ExpoSpeechRecognitionModule.stop === 'function') {
        ExpoSpeechRecognitionModule.stop();
      }
    } catch (e) {}
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    } catch (e) {}
    setIsListening(false);
  };

  const handleApply = (queryText?: string) => {
    const textToSubmit = (queryText || transcript).trim();
    stopListening();
    if (textToSubmit) {
      onSpeechResult(textToSubmit);
    }
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>

          {/* Top Brand Header */}
          <LinearGradient
            colors={['#083281', '#0f4c81']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.headerGradient}
          >
            <View style={styles.headerRow}>
              <View style={styles.brandBadge}>
                <LucideIcon name="Sparkles" size={14} color="#2ea01b" />
                <Text style={styles.brandTitle}>Needs2U Voice AI</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeCircle}>
                <LucideIcon name="X" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
            <Text style={styles.headerSubtitle}>Instant Voice Search for Services & Helpers</Text>
          </LinearGradient>

          {/* Main Visualizer Container */}
          <View style={styles.centerContainer}>

            {/* Glowing Pulse Rings */}
            <View style={styles.pulseBox}>
              <Animated.View style={[styles.pulseRing3, { transform: [{ scale: pulse3 }] }]} />
              <Animated.View style={[styles.pulseRing2, { transform: [{ scale: pulse2 }] }]} />
              <Animated.View style={[styles.pulseRing1, { transform: [{ scale: pulse1 }] }]} />

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  if (isListening) {
                    stopListening();
                  } else {
                    startListening();
                  }
                }}
                style={[
                  styles.micCircleButton,
                  { backgroundColor: isListening ? '#EF4444' : '#083281' }
                ]}
              >
                <LucideIcon name={isListening ? 'Mic' : 'MicOff'} size={36} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Status Message */}
            <Text style={[styles.statusMsg, errorOccurred ? styles.statusError : null]}>
              {statusMessage}
            </Text>

            {/* Audio Waveform Bar Spectrum */}
            {isListening && (
              <View style={styles.soundwaveRow}>
                <Animated.View style={[styles.waveBar, { height: bar1 }]} />
                <Animated.View style={[styles.waveBar, { height: bar2 }]} />
                <Animated.View style={[styles.waveBar, { height: bar3, backgroundColor: '#2ea01b' }]} />
                <Animated.View style={[styles.waveBar, { height: bar4 }]} />
                <Animated.View style={[styles.waveBar, { height: bar5 }]} />
              </View>
            )}

            {/* Live Search Input Box */}
            <View style={styles.inputCard}>
              <View style={{ marginRight: 8 }}>
                <LucideIcon name="Search" size={16} color="#083281" />
              </View>
              <TextInput
                style={styles.textInput}
                value={transcript}
                onChangeText={setTranscript}
                placeholder={placeholderHint}
                placeholderTextColor="#94a3b8"
                returnKeyType="search"
                onSubmitEditing={() => handleApply()}
              />
              {transcript.length > 0 && (
                <TouchableOpacity onPress={() => setTranscript('')} style={{ padding: 4 }}>
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            {/* Voice Suggestions */}
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionHeader}>Quick Voice Suggestions:</Text>
              <View style={styles.pillsWrap}>
                {sampleSuggestions.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.8}
                    style={styles.pillButton}
                    onPress={() => handleApply(item)}
                  >
                    <LucideIcon name="Mic" size={11} color="#083281" />
                    <Text style={styles.pillLabel}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Footer Action Buttons */}
          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.searchButton,
                { opacity: transcript.trim() ? 1 : 0.6 }
              ]}
              disabled={!transcript.trim()}
              onPress={() => handleApply()}
            >
              <Text style={styles.searchButtonText}>Search Now</Text>
              <View style={{ marginLeft: 6 }}>
                <LucideIcon name="ArrowRight" size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16
  },
  headerGradient: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)'
  },
  brandTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.3
  },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 8
  },
  centerContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    alignItems: 'center'
  },
  pulseBox: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 6
  },
  pulseRing1: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(8, 50, 129, 0.2)',
    borderWidth: 1.5,
    borderColor: 'rgba(8, 50, 129, 0.4)'
  },
  pulseRing2: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(46, 160, 27, 0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(46, 160, 27, 0.3)'
  },
  pulseRing3: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(59, 130, 246, 0.2)'
  },
  micCircleButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8
  },
  statusMsg: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 8,
    marginBottom: 8,
    textAlign: 'center'
  },
  statusError: {
    color: '#D97706'
  },
  soundwaveRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    height: 50,
    marginBottom: 10
  },
  waveBar: {
    width: 5,
    backgroundColor: '#083281',
    borderRadius: 3
  },
  inputCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#083281',
    paddingHorizontal: 14,
    height: 48,
    marginVertical: 10,
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 0
  },
  suggestionsContainer: {
    width: '100%',
    marginTop: 8
  },
  suggestionHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  pillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE'
  },
  pillLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#083281'
  },
  footerRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 6,
    gap: 12
  },
  cancelButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center'
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B'
  },
  searchButton: {
    flex: 1.5,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#083281',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4
  },
  searchButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
