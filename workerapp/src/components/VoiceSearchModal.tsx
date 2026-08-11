import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Animated, Easing, TextInput } from 'react-native';
import { MicIcon, MicOffIcon, SearchIcon, SparklesIcon, XCircleIcon } from './CustomIcons';
import { COLORS } from '../theme/colors';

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
  placeholderHint = "Say something like 'Electrical', 'Cleaning', or 'Plumbing'...",
  sampleSuggestions = ['Cleaning', 'Electrician', 'Plumber', 'AC Service', 'Painting', 'Carpenter']
}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const recognitionRef = useRef<any>(null);

  // Pulse animation for mic
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setTranscript('');
      setManualText('');
      startSpeechRecognition();

      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      stopSpeechRecognition();
    }

    return () => {
      stopSpeechRecognition();
    };
  }, [visible]);

  const startSpeechRecognition = () => {
    try {
      if (typeof window !== 'undefined') {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.continuous = false;
          recognition.interimResults = true;
          recognition.lang = 'en-IN';

          recognition.onstart = () => {
            setIsListening(true);
          };

          recognition.onresult = (event: any) => {
            let current = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              current += event.results[i][0].transcript;
            }
            if (current) {
              setTranscript(current);
            }
          };

          recognition.onerror = (event: any) => {
            console.log('Speech recognition error:', event.error);
            setIsListening(false);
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
    } catch (e) {
      console.warn('Speech recognition init error:', e);
      setIsListening(true);
    }
  };

  const stopSpeechRecognition = () => {
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    } catch (e) {}
    setIsListening(false);
  };

  const handleDone = (textToSubmit?: string) => {
    const finalQuery = (textToSubmit || transcript || manualText).trim();
    stopSpeechRecognition();
    if (finalQuery) {
      onSpeechResult(finalQuery);
    }
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Voice Search</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <XCircleIcon color={COLORS.textMuted} size={22} />
            </TouchableOpacity>
          </View>

          {/* Glowing Animated Mic Circle */}
          <View style={styles.micContainer}>
            <Animated.View
              style={[
                styles.pulseRing,
                { transform: [{ scale: pulseAnim }], opacity: isListening ? 0.6 : 0.2 }
              ]}
            />
            <TouchableOpacity
              onPress={() => {
                if (isListening) {
                  stopSpeechRecognition();
                } else {
                  startSpeechRecognition();
                }
              }}
              style={[styles.micBtn, { backgroundColor: isListening ? '#EF4444' : COLORS.primary }]}
            >
              {isListening ? (
                <MicIcon color="#FFFFFF" size={32} />
              ) : (
                <MicOffIcon color="#FFFFFF" size={32} />
              )}
            </TouchableOpacity>
          </View>

          {/* Status / Transcript */}
          <Text style={styles.statusText}>
            {isListening ? '🎙️ Listening... Speak now!' : 'Tap mic to start speaking'}
          </Text>

          {/* Display Recognized Text */}
          <View style={styles.transcriptBox}>
            {transcript ? (
              <Text style={styles.transcriptText}>"{transcript}"</Text>
            ) : (
              <TextInput
                style={styles.manualInput}
                value={manualText}
                onChangeText={setManualText}
                placeholder={placeholderHint}
                placeholderTextColor="#94a3b8"
              />
            )}
          </View>

          {/* Quick Voice Suggestions */}
          <Text style={styles.suggestionTitle}>Or tap a quick search suggestion:</Text>
          <View style={styles.pillsContainer}>
            {sampleSuggestions.map((item, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.pill}
                onPress={() => handleDone(item)}
              >
                <SparklesIcon color={COLORS.primary} size={12} />
                <Text style={styles.pillText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { opacity: (transcript || manualText).trim() ? 1 : 0.5 }
              ]}
              disabled={!(transcript || manualText).trim()}
              onPress={() => handleDone()}
            >
              <Text style={styles.submitBtnText}>Search</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a'
  },
  closeBtn: {
    padding: 4
  },
  micContainer: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 12
  },
  pulseRing: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#3B82F6'
  },
  micBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 10
  },
  transcriptBox: {
    width: '100%',
    minHeight: 52,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginVertical: 8
  },
  transcriptText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#083281',
    textAlign: 'center'
  },
  manualInput: {
    width: '100%',
    fontSize: 14,
    color: '#0f172a',
    textAlign: 'center'
  },
  suggestionTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 8,
    marginBottom: 6,
    alignSelf: 'flex-start'
  },
  pillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
    width: '100%'
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bfdbfe'
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#083281'
  },
  actionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center'
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b'
  },
  submitBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#083281',
    alignItems: 'center'
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
