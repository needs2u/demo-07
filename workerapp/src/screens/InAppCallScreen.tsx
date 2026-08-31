// In-app calling disabled — Phone icons now open the native dialer instead
// (see JobScreens.tsx handleCallCustomer). Not imported/rendered anywhere
// anymore (see App.tsx, JobScreens.tsx). Kept commented, not deleted, in
// case in-app calling comes back later.
//
// import React, { useRef, useState, useEffect } from 'react';
// import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Linking } from 'react-native';
// import { SafeAreaView } from 'react-native-safe-area-context';
// import { WebView } from 'react-native-webview';
// import { io } from 'socket.io-client';
// import { SOCKET_URL } from '../lib/api';
// import { useWorkerStore } from '../store/workerStore';
// import { ChevronLeftIcon, PhoneIcon } from '../components/CustomIcons';
// 
// type Props = {
//   targetId: string;
//   bookingId: string;
//   targetPhone?: string;
//   // True when this screen was opened to answer an incoming call (from the
//   // socket-relayed 'incoming_call' event). The worker must NOT auto-dial in
//   // that case — Twilio already pushes the call to this Device once it
//   // registers. Omit/false when the worker is placing an outbound call.
//   isIncoming?: boolean;
//   onBack: () => void;
// };
// 
// export const InAppCallScreen: React.FC<Props> = ({ targetId, bookingId, targetPhone, isIncoming, onBack }) => {
//   const { worker } = useWorkerStore();
//   const webViewRef = useRef<any>(null);
//   const [callStatus, setCallStatus] = useState<'Connecting' | 'Ringing' | 'Connected' | 'Ended'>('Connecting');
//   const [isMuted, setIsMuted] = useState(false);
//   const [isSpeaker, setIsSpeaker] = useState(false);
//   const [callDuration, setCallDuration] = useState(0);
// 
//   // Identity logic: Use workerId if calling as worker
//   const myWorkerId = (worker as any)?.id || (worker as any)?._id || '';
//   const identity = `worker_${myWorkerId}`;
//   // Only the caller (outbound leg) should tell call.html to auto-dial. When
//   // answering an incoming call we just register the Device and wait for
//   // Twilio to push the call in, otherwise both legs try to dial each other.
//   const target = !isIncoming && targetId ? `user_${targetId}` : '';
// 
//   const webViewUrl = `${SOCKET_URL}/public/call.html?identity=${identity}&target=${target}&bookingId=${bookingId}&role=worker`;
// 
//   useEffect(() => {
//     // Announce the outbound call to the customer app so it can open its own
//     // InAppCallScreen and register a Twilio Device before we dial it. Only
//     // needed when WE are placing the call, not when answering one.
//     if (isIncoming || !targetId) return;
// 
//     const callSocket = io(SOCKET_URL, { transports: ['polling', 'websocket'] });
//     callSocket.on('connect', () => {
//       callSocket.emit('incoming_call', {
//         bookingId,
//         targetId,
//         senderId: myWorkerId,
//         callerName: (worker as any)?.name || 'Service Partner',
//         targetRoom: `user_${targetId}`,
//       });
//     });
// 
//     return () => {
//       callSocket.disconnect();
//     };
//   }, [isIncoming, targetId, bookingId, myWorkerId]);
// 
//   useEffect(() => {
//     let timer: any;
//     if (callStatus === 'Connected') {
//       timer = setInterval(() => {
//         setCallDuration((prev) => prev + 1);
//       }, 1000);
//     }
//     return () => clearInterval(timer);
//   }, [callStatus]);
// 
//   const formatDuration = (secs: number) => {
//     const m = Math.floor(secs / 60);
//     const s = secs % 60;
//     return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
//   };
// 
//   const onMessage = (event: any) => {
//     try {
//       const data = JSON.parse(event.nativeEvent.data);
//       console.log('[Worker Call WebView Message]:', data);
//       if (data.event === 'callRinging') {
//         setCallStatus('Ringing');
//       } else if (data.event === 'callConnected') {
//         setCallStatus('Connected');
//       } else if (data.event === 'callEnded') {
//         setCallStatus('Ended');
//         setTimeout(() => {
//           onBack();
//         }, 1200);
//       }
//     } catch (e) {
//       console.log('WebView Message Error:', e);
//     }
//   };
// 
//   const handleEndCall = () => {
//     setCallStatus('Ended');
//     try {
//       webViewRef.current?.injectJavaScript(`
//         if (window.endCall) window.endCall();
//         true;
//       `);
//     } catch (_) {}
//     setTimeout(() => {
//       onBack();
//     }, 800);
//   };
// 
//   const toggleMute = () => {
//     const nextMute = !isMuted;
//     setIsMuted(nextMute);
//     try {
//       webViewRef.current?.injectJavaScript(`
//         if (window.toggleMute) window.toggleMute(${nextMute});
//         true;
//       `);
//     } catch (_) {}
//   };
// 
//   const toggleSpeaker = () => {
//     setIsSpeaker(!isSpeaker);
//   };
// 
//   const handleDirectPhoneCall = () => {
//     if (targetPhone) {
//       Linking.openURL(`tel:${targetPhone}`);
//     } else {
//       Linking.openURL('tel:');
//     }
//   };
// 
//   return (
//     <SafeAreaView style={styles.container}>
//       {/* 1. Full-size active WebRTC Engine WebView (Runs underneath at full size so Android JS/WebRTC never throttles) */}
//       <View style={StyleSheet.absoluteFill}>
//         <WebView
//           ref={webViewRef}
//           source={{ uri: webViewUrl }}
//           style={{ flex: 1 }}
//           onMessage={onMessage}
//           allowsInlineMediaPlayback={true}
//           mediaPlaybackRequiresUserAction={false}
//           javaScriptEnabled={true}
//           domStorageEnabled={true}
//           originWhitelist={['*']}
//           onError={(e) => console.log('[Worker WebView Load Error]:', e.nativeEvent)}
//         />
//       </View>
// 
//       {/* 2. Classic Native Call UI Overlay (Sits Opaque on top - zIndex 10) */}
//       <View style={[StyleSheet.absoluteFill, styles.overlayContainer]}>
//         {/* Header */}
//         <View style={styles.header}>
//           <TouchableOpacity onPress={handleEndCall} style={styles.backBtn}>
//             <ChevronLeftIcon color="#ffffff" size={20} />
//           </TouchableOpacity>
//           <View style={styles.headerTitleContainer}>
//             <Text style={styles.title}>Customer Call</Text>
//             <Text style={styles.encryptedText}>End-to-End Encrypted</Text>
//           </View>
//         </View>
// 
//         {/* Classic Call Card UI */}
//         <View style={styles.callContent}>
//           <View style={styles.avatarWrapper}>
//             <View style={styles.avatarRingOuter} />
//             <View style={styles.avatarRingInner} />
//             <View style={styles.avatarCircle}>
//               <PhoneIcon size={40} color="#22c55e" />
//             </View>
//           </View>
// 
//           <Text style={styles.contactName}>Customer</Text>
//           <Text style={styles.bookingSubText}>Booking #{bookingId ? String(bookingId).slice(-6) : 'Job'}</Text>
// 
//           <View style={styles.statusBadge}>
//             {callStatus === 'Connecting' && (
//               <View style={styles.statusRow}>
//                 <ActivityIndicator size="small" color="#60a5fa" style={{ marginRight: 8 }} />
//                 <Text style={styles.statusText}>Connecting call...</Text>
//               </View>
//             )}
//             {callStatus === 'Ringing' && (
//               <View style={styles.statusRow}>
//                 <Text style={styles.statusText}>Ringing...</Text>
//               </View>
//             )}
//             {callStatus === 'Connected' && (
//               <View style={styles.statusRow}>
//                 <View style={styles.liveDot} />
//                 <Text style={styles.durationText}>{formatDuration(callDuration)}</Text>
//               </View>
//             )}
//             {callStatus === 'Ended' && (
//               <Text style={styles.endedText}>Call Ended</Text>
//             )}
//           </View>
//         </View>
// 
//         {/* Actions Bar */}
//         <View style={styles.actionsBar}>
//           <View style={styles.actionsRow}>
//             {/* Mute Button */}
//             <TouchableOpacity
//               onPress={toggleMute}
//               style={[styles.actionBtn, isMuted && styles.actionBtnActive]}
//             >
//               <Text style={{ color: isMuted ? '#ef4444' : '#ffffff', fontSize: 13, fontWeight: '700' }}>
//                 {isMuted ? 'Muted' : 'Mute'}
//               </Text>
//             </TouchableOpacity>
// 
//             {/* End Call Button */}
//             <TouchableOpacity onPress={handleEndCall} style={styles.endCallBtn}>
//               <PhoneIcon size={26} color="#ffffff" />
//             </TouchableOpacity>
// 
//             {/* Speaker Button */}
//             <TouchableOpacity
//               onPress={toggleSpeaker}
//               style={[styles.actionBtn, isSpeaker && styles.actionBtnActive]}
//             >
//               <Text style={{ color: isSpeaker ? '#3b82f6' : '#ffffff', fontSize: 13, fontWeight: '700' }}>
//                 {isSpeaker ? 'Speaker' : 'Audio'}
//               </Text>
//             </TouchableOpacity>
//           </View>
// 
//           <TouchableOpacity onPress={handleDirectPhoneCall} style={styles.cellularBtn}>
//             <PhoneIcon size={14} color="#94a3b8" />
//             <Text style={styles.cellularBtnText}>Cellular Call Fallback</Text>
//           </TouchableOpacity>
//         </View>
//       </View>
//     </SafeAreaView>
//   );
// };
// 
// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#0b1329',
//   },
//   overlayContainer: {
//     backgroundColor: '#0b1329',
//     zIndex: 10,
//   },
//   header: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingHorizontal: 20,
//     paddingVertical: 14,
//     borderBottomWidth: 1,
//     borderBottomColor: '#1e293b',
//   },
//   backBtn: {
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     backgroundColor: '#1e293b',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginRight: 12,
//   },
//   headerTitleContainer: {
//     flex: 1,
//   },
//   title: {
//     color: '#ffffff',
//     fontSize: 16,
//     fontWeight: '800',
//   },
//   encryptedText: {
//     color: '#22c55e',
//     fontSize: 10,
//     fontWeight: '700',
//     marginTop: 2,
//   },
//   callContent: {
//     flex: 1,
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingHorizontal: 24,
//   },
//   avatarWrapper: {
//     width: 140,
//     height: 140,
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginBottom: 24,
//     position: 'relative',
//   },
//   avatarRingOuter: {
//     position: 'absolute',
//     width: 140,
//     height: 140,
//     borderRadius: 70,
//     borderWidth: 1.5,
//     borderColor: 'rgba(34, 197, 94, 0.2)',
//   },
//   avatarRingInner: {
//     position: 'absolute',
//     width: 114,
//     height: 114,
//     borderRadius: 57,
//     borderWidth: 1.5,
//     borderColor: 'rgba(34, 197, 94, 0.4)',
//   },
//   avatarCircle: {
//     width: 88,
//     height: 88,
//     borderRadius: 44,
//     backgroundColor: '#1e293b',
//     alignItems: 'center',
//     justifyContent: 'center',
//     borderWidth: 2,
//     borderColor: '#22c55e',
//     shadowColor: '#22c55e',
//     shadowOpacity: 0.3,
//     shadowRadius: 10,
//     elevation: 8,
//   },
//   contactName: {
//     color: '#ffffff',
//     fontSize: 22,
//     fontWeight: '800',
//     marginBottom: 6,
//     textAlign: 'center',
//   },
//   bookingSubText: {
//     color: '#64748b',
//     fontSize: 13,
//     fontWeight: '600',
//     marginBottom: 24,
//   },
//   statusBadge: {
//     backgroundColor: '#1e293b',
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderRadius: 20,
//     borderWidth: 1,
//     borderColor: '#334155',
//   },
//   statusRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },
//   statusText: {
//     color: '#93c5fd',
//     fontSize: 14,
//     fontWeight: '700',
//   },
//   liveDot: {
//     width: 8,
//     height: 8,
//     borderRadius: 4,
//     backgroundColor: '#22c55e',
//     marginRight: 8,
//   },
//   durationText: {
//     color: '#ffffff',
//     fontSize: 16,
//     fontWeight: '800',
//     letterSpacing: 1,
//   },
//   endedText: {
//     color: '#ef4444',
//     fontSize: 14,
//     fontWeight: '700',
//   },
//   actionsBar: {
//     paddingHorizontal: 32,
//     paddingBottom: 40,
//     paddingTop: 16,
//     alignItems: 'center',
//   },
//   actionsRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     width: '100%',
//     maxWidth: 320,
//     marginBottom: 24,
//   },
//   actionBtn: {
//     width: 64,
//     height: 64,
//     borderRadius: 32,
//     backgroundColor: '#1e293b',
//     alignItems: 'center',
//     justifyContent: 'center',
//     borderWidth: 1,
//     borderColor: '#334155',
//   },
//   actionBtnActive: {
//     backgroundColor: '#334155',
//     borderColor: '#22c55e',
//   },
//   endCallBtn: {
//     width: 72,
//     height: 72,
//     borderRadius: 36,
//     backgroundColor: '#dc2626',
//     alignItems: 'center',
//     justifyContent: 'center',
//     shadowColor: '#dc2626',
//     shadowOpacity: 0.4,
//     shadowRadius: 10,
//     elevation: 8,
//   },
//   cellularBtn: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#1e293b',
//     paddingHorizontal: 16,
//     paddingVertical: 10,
//     borderRadius: 18,
//     borderWidth: 1,
//     borderColor: '#334155',
//   },
//   cellularBtnText: {
//     color: '#94a3b8',
//     fontSize: 12,
//     fontWeight: '700',
//     marginLeft: 8,
//   },
// });
// 
// export default InAppCallScreen;
