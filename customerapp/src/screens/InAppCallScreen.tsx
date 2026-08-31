// In-app calling disabled — Phone icons now open the native dialer instead
// (see LiveTrackingScreen.tsx handleCallWorker). Not imported/routed anywhere
// anymore (see AppNavigator.tsx). Kept commented, not deleted, in case
// in-app calling comes back later.
//
// import React, { useRef, useState, useEffect } from 'react';
// import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Linking } from 'react-native';
// import { SafeAreaView } from 'react-native-safe-area-context';
// import { WebView } from 'react-native-webview';
// import { RootStackScreenProps } from '../navigation/types';
// import { SOCKET_URL } from '../api/client';
// import { useStore } from '../store/useStore';
// import { LucideIcon } from '../components/LucideIcon';
// import { io } from 'socket.io-client';
// 
// export const InAppCallScreen: React.FC<RootStackScreenProps<'InAppCall'>> = ({ route, navigation }) => {
//   const { targetId, bookingId, targetPhone, isIncoming } = (route.params || {}) as any;
//   const { user } = useStore();
//   const webViewRef = useRef<WebView>(null);
//   const [callStatus, setCallStatus] = useState<'Connecting' | 'Ringing' | 'Connected' | 'Ended'>('Connecting');
//   const [isMuted, setIsMuted] = useState(false);
//   const [isSpeaker, setIsSpeaker] = useState(false);
//   const [callDuration, setCallDuration] = useState(0);
// 
//   // Identity logic: Use userId if calling as user (fallback to _id)
//   const myUserId = user?.id || (user as any)?._id || '';
//   const identity = `user_${myUserId}`;
//   // Only the caller (outbound leg) should tell call.html to auto-dial. When
//   // answering an incoming call we just register the Device and wait for
//   // Twilio to push the call in, otherwise both legs try to dial each other.
//   const target = !isIncoming && targetId ? `worker_${targetId}` : '';
// 
//   const webViewUrl = `${SOCKET_URL}/public/call.html?identity=${identity}&target=${target}&bookingId=${bookingId}&role=customer`;
// 
//   useEffect(() => {
//     // Announce the outbound call to the worker app so it can open its own
//     // InAppCallScreen and register a Twilio Device before we dial it. Only
//     // needed when WE are placing the call, not when answering one.
//     if (isIncoming || !targetId) return;
// 
//     const callSocket = io(SOCKET_URL, { transports: ['polling', 'websocket'] });
//     callSocket.on('connect', () => {
//       console.log('[Call Socket] Connected to server, emitting incoming_call...');
//       callSocket.emit('incoming_call', {
//         bookingId,
//         targetId,
//         workerId: targetId,
//         senderId: myUserId,
//         callerName: user?.name || 'Customer',
//         targetRoom: `worker_${targetId}`,
//       });
//     });
// 
//     return () => {
//       callSocket.disconnect();
//     };
//   }, [isIncoming, targetId, bookingId, myUserId, user?.name]);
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
//       console.log('[Call WebView Message]:', data);
//       if (data.event === 'callRinging') {
//         setCallStatus('Ringing');
//       } else if (data.event === 'callConnected') {
//         setCallStatus('Connected');
//       } else if (data.event === 'callEnded') {
//         setCallStatus('Ended');
//         setTimeout(() => {
//           if (navigation.canGoBack()) navigation.goBack();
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
//       if (navigation.canGoBack()) navigation.goBack();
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
//           onError={(e) => console.log('[WebView Load Error]:', e.nativeEvent)}
//         />
//       </View>
// 
//       {/* 2. Classic Native Call UI Overlay (Sits Opaque on top - zIndex 10) */}
//       <View style={[StyleSheet.absoluteFill, styles.overlayContainer]}>
//         {/* Top Header */}
//         <View style={styles.header}>
//           <TouchableOpacity onPress={handleEndCall} style={styles.backBtn}>
//             <LucideIcon name="ArrowLeft" size={22} color="#ffffff" />
//           </TouchableOpacity>
//           <View style={styles.headerTitleContainer}>
//             <Text style={styles.title}>Secure Voice Call</Text>
//             <View style={styles.encryptedBadge}>
//               <LucideIcon name="Lock" size={10} color="#22c55e" />
//               <Text style={styles.encryptedText}>End-to-End Encrypted</Text>
//             </View>
//           </View>
//         </View>
// 
//         {/* Classic Call Card UI */}
//         <View style={styles.callContent}>
//           {/* Avatar with Ring */}
//           <View style={styles.avatarWrapper}>
//             <View style={styles.avatarRingOuter} />
//             <View style={styles.avatarRingInner} />
//             <View style={styles.avatarCircle}>
//               <LucideIcon name="UserCheck" size={44} color="#3b82f6" />
//             </View>
//           </View>
// 
//           {/* Contact Name & Subtitle */}
//           <Text style={styles.contactName}>Service Provider</Text>
//           <Text style={styles.bookingSubText}>Booking #{bookingId ? String(bookingId).slice(-6) : 'Active'}</Text>
// 
//           {/* Dynamic Status / Timer */}
//           <View style={styles.statusBadge}>
//             {callStatus === 'Connecting' && (
//               <View style={styles.statusRow}>
//                 <ActivityIndicator size="small" color="#60a5fa" style={{ marginRight: 8 }} />
//                 <Text style={styles.statusText}>Connecting to worker...</Text>
//               </View>
//             )}
//             {callStatus === 'Ringing' && (
//               <View style={styles.statusRow}>
//                 <LucideIcon name="PhoneCall" size={16} color="#60a5fa" style={{ marginRight: 8 }} />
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
//         {/* Classic Call Actions Bar */}
//         <View style={styles.actionsBar}>
//           <View style={styles.actionsRow}>
//             {/* Mute Button */}
//             <TouchableOpacity
//               onPress={toggleMute}
//               style={[styles.actionBtn, isMuted && styles.actionBtnActive]}
//             >
//               <LucideIcon name={isMuted ? 'MicOff' : 'Mic'} size={22} color={isMuted ? '#ef4444' : '#ffffff'} />
//               <Text style={styles.actionLabel}>{isMuted ? 'Muted' : 'Mute'}</Text>
//             </TouchableOpacity>
// 
//             {/* End Call Button (Center Red) */}
//             <TouchableOpacity onPress={handleEndCall} style={styles.endCallBtn}>
//               <LucideIcon name="PhoneOff" size={26} color="#ffffff" />
//             </TouchableOpacity>
// 
//             {/* Speaker Button */}
//             <TouchableOpacity
//               onPress={toggleSpeaker}
//               style={[styles.actionBtn, isSpeaker && styles.actionBtnActive]}
//             >
//               <LucideIcon name={isSpeaker ? 'Volume2' : 'VolumeX'} size={22} color={isSpeaker ? '#3b82f6' : '#ffffff'} />
//               <Text style={styles.actionLabel}>{isSpeaker ? 'Speaker' : 'Earpiece'}</Text>
//             </TouchableOpacity>
//           </View>
// 
//           {/* Direct Cellular Phone Call Button */}
//           <TouchableOpacity onPress={handleDirectPhoneCall} style={styles.cellularBtn}>
//             <LucideIcon name="Phone" size={15} color="#94a3b8" />
//             <Text style={styles.cellularBtnText}>Cellular Phone Call</Text>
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
//   encryptedBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 2,
//   },
//   encryptedText: {
//     color: '#22c55e',
//     fontSize: 10,
//     fontWeight: '700',
//     marginLeft: 4,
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
//     borderColor: 'rgba(59, 130, 246, 0.15)',
//   },
//   avatarRingInner: {
//     position: 'absolute',
//     width: 114,
//     height: 114,
//     borderRadius: 57,
//     borderWidth: 1.5,
//     borderColor: 'rgba(59, 130, 246, 0.3)',
//   },
//   avatarCircle: {
//     width: 88,
//     height: 88,
//     borderRadius: 44,
//     backgroundColor: '#1e293b',
//     alignItems: 'center',
//     justifyContent: 'center',
//     borderWidth: 2,
//     borderColor: '#3b82f6',
//     shadowColor: '#3b82f6',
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
//     borderColor: '#3b82f6',
//   },
//   actionLabel: {
//     color: '#94a3b8',
//     fontSize: 10,
//     fontWeight: '700',
//     marginTop: 4,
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
