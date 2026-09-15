import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput
} from 'react-native';
import { Card, Badge, Button, Input } from '../components/UI';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { api, getWorkerNotifications, markAllWorkerNotificationsRead, createWorkerTicket, getWorkerTickets } from '../lib/api';
import { Linking, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { PhoneIcon, MessageSquareIcon, CheckCircleIcon, ArrowLeftIcon, SendIcon } from '../components/CustomIcons';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../lib/useResponsive';

const FAQS = [
  { q: 'How do I withdraw earnings?', a: 'Go to the Wallet section and tap Withdraw.' },
  { q: 'What happens if a customer cancels?', a: 'You will receive a small cancellation fee if you have already started traveling.' },
];

interface UtilityScreensProps {
  activeModule: 'notifications' | 'support';
}

export const UtilityScreens: React.FC<UtilityScreensProps> = ({ activeModule }) => {
  const { worker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
    }))
  );
  // Notifications State
  const [notifications, setNotifications] = useState<any[]>([]);
  const { isTablet, gridColumns } = useResponsive();
  const contactColumns = isTablet ? gridColumns : 2;
  const contactBtnWidthPercent = 100 / contactColumns - 2;

  React.useEffect(() => {
    if (activeModule === 'notifications' && worker?._id) {
      getWorkerNotifications(worker._id).then(setNotifications).catch(err => console.log('Error fetching notifications:', err));
    }
  }, [activeModule, worker]);

  // FAQ State (tracking expanded indices)
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  
  // Live Chat State
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  
  // Ref for socket to avoid dependency issues if needed, but we can import global socket
  const { socket } = require('../lib/socket'); // We can import the global socket
  
  React.useEffect(() => {
    if (showChat && worker?._id) {
      // Fetch chat history
      api.get(`/api/chat/history/${worker._id}?type=worker`)
        .then(res => {
          const data = res.data;
          if (Array.isArray(data)) {
            setChatMessages(data.map((msg: any) => ({
              id: msg.id,
              text: msg.text,
              isUser: msg.isUser,
              timestamp: new Date(msg.createdAt)
            })));
          }
        })
        .catch(console.error);

      // Join support room
      socket.emit('join_support_room', { workerId: worker._id });

      const handleReceive = (newMessage: any) => {
        if (newMessage.workerId === worker._id) {
          setChatMessages(prev => [...prev, {
            id: newMessage.id,
            text: newMessage.text,
            isUser: newMessage.isUser,
            timestamp: new Date(newMessage.createdAt)
          }]);
        }
      };

      socket.on('receive_support_message', handleReceive);

      return () => {
        socket.off('receive_support_message', handleReceive);
      };
    }
  }, [showChat, worker]);

  // Support Ticket Form State
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [myTickets, setMyTickets] = useState<any[]>([]);

  React.useEffect(() => {
    if (activeModule === 'support' && worker?._id) {
      getWorkerTickets(worker._id).then(setMyTickets).catch(err => console.log('Error fetching tickets:', err));
    }
  }, [activeModule, worker]);

  const handleMarkAllRead = async () => {
    // Was local-only — reopening this screen (or the badge count elsewhere,
    // if one is ever added) would show every notification as unread again
    // since nothing was ever persisted.
    setNotifications(notifications.map(n => ({ ...n, isRead: true })));
    if (worker?._id) {
      try {
        await markAllWorkerNotificationsRead(worker._id);
      } catch (err) {
        console.log('Error marking notifications as read:', err);
      }
    }
  };

  const handleToggleFaq = (idx: number) => {
    setExpandedFaq(expandedFaq === idx ? null : idx);
  };

  const handleRaiseTicket = async () => {
    if (!ticketSubject || !ticketDesc) {
      alert("Please fill out both the Subject and Description!");
      return;
    }
    if (!worker?._id) return;
    
    setIsSubmittingTicket(true);
    try {
      const ticket = await createWorkerTicket({
        subject: ticketSubject,
        description: ticketDesc,
        workerId: worker._id,
        issueType: 'Other'
      });
      setTicketSuccess(true);
      setTicketSubject('');
      setTicketDesc('');
      setMyTickets(prev => [ticket, ...prev]);
      setTimeout(() => setTicketSuccess(false), 3000);
    } catch (err) {
      alert("Failed to submit ticket.");
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleCall = () => {
    const url = `tel:+918074471028`;
    Linking.openURL(url).catch(err => console.error('Error opening dialer:', err));
  };

  const handleSendChatMessage = () => {
    if (!chatInput.trim() || !worker?._id) return;
    const text = chatInput.trim();
    setChatInput('');
    
    socket.emit('send_support_message', {
      workerId: worker._id,
      text,
      isUser: true // Worker acts as the user in this context
    });
  };

  return (
    <View style={styles.container}>
      
      {/* ==========================================
          NOTIFICATION CENTER SCREEN
          ========================================== */}
      {activeModule === 'notifications' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.screenHeading}>Notifications</Text>
              <Text style={styles.screenSub}>Stay updated with recent alerts and promotions</Text>
            </View>
            <TouchableOpacity onPress={handleMarkAllRead}>
              <Text style={styles.clearAllText}>Mark all read</Text>
            </TouchableOpacity>
          </View>

          {notifications.length === 0 && (
            <Text style={{ textAlign: 'center', color: COLORS.textMuted, marginTop: 30 }}>No notifications yet.</Text>
          )}
          {notifications.map((n) => {
            // Real rows from GET /api/notifications/worker/:id are
            // {title, message, type, isRead, createdAt} — this was reading
            // n.body/n.time/n.read (all undefined) and comparing n.type
            // against display strings ("New Job", "Payment Received") that
            // never match the actual stored values ('system'/'booking'/
            // 'promo'), so every notification rendered with an empty body,
            // no time, and always looked unread regardless of real state.
            const badgeInfo = n.type === 'booking'
              ? { label: 'Booking', type: 'info' as const }
              : n.type === 'promo'
              ? { label: 'Promotion', type: 'warning' as const }
              : { label: 'Update', type: 'neutral' as const };
            return (
              <Card key={n.id} style={[styles.notiCard, !n.isRead ? styles.notiCardUnread : null]}>
                <View style={styles.notiHeader}>
                  <Badge label={badgeInfo.label} type={badgeInfo.type} />
                  <Text style={styles.notiTime}>{n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                </View>
                <Text style={[styles.notiTitle, !n.isRead ? styles.notiTitleUnread : null]}>{n.title}</Text>
                <Text style={styles.notiBody}>{n.message}</Text>
                {!n.isRead && <View style={styles.unreadDot} />}
              </Card>
            );
          })}
        </ScrollView>
      )}

      {/* ==========================================
          HELP & SUPPORT DESK SCREEN
          ========================================== */}
      {activeModule === 'support' && (
        showChat ? (
          <KeyboardAvoidingView 
            style={{ flex: 1 }} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 80}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderColor: COLORS.borderLight }}>
              <TouchableOpacity onPress={() => setShowChat(false)} style={{ marginRight: 16 }}>
                <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
              </TouchableOpacity>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.textPrimary }}>Live Partner Support</Text>
                <Text style={{ fontSize: 11, color: COLORS.success, fontWeight: '700' }}>Agent typically replies in 2 mins</Text>
              </View>
            </View>
            
            <FlatList
              data={chatMessages}
              keyExtractor={item => item.id}
              contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
              renderItem={({ item }) => (
                <View style={{ alignSelf: item.isUser ? 'flex-end' : 'flex-start', marginBottom: 12, maxWidth: '80%' }}>
                  <View style={{ backgroundColor: item.isUser ? COLORS.primary : '#fff', padding: 12, borderRadius: 16, borderBottomRightRadius: item.isUser ? 4 : 16, borderBottomLeftRadius: item.isUser ? 16 : 4, borderWidth: item.isUser ? 0 : 1, borderColor: COLORS.borderLight }}>
                    <Text style={{ color: item.isUser ? '#fff' : COLORS.textPrimary, fontSize: 13 }}>{item.text}</Text>
                  </View>
                  <Text style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 4, textAlign: item.isUser ? 'right' : 'left' }}>
                    {item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              )}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', marginTop: 40 }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>Send a message to start the chat.</Text>
                </View>
              }
            />

            <View style={{ flexDirection: 'row', padding: 12, backgroundColor: COLORS.surface, borderTopWidth: 1, borderColor: COLORS.borderLight, alignItems: 'center' }}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Type your message..."
                placeholderTextColor={COLORS.textMuted}
                style={{ flex: 1, backgroundColor: COLORS.background, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 13, marginRight: 12 }}
                multiline
              />
              <TouchableOpacity onPress={handleSendChatMessage} style={{ backgroundColor: chatInput.trim() ? COLORS.primary : COLORS.border, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }} disabled={!chatInput.trim()}>
                <Text style={{ color: COLORS.textOnPrimary, fontSize: 16, fontWeight: '800' }}>{'>'}</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        ) : (
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          <Text style={styles.screenHeading}>Help & Support Desk</Text>
          <Text style={styles.screenSub}>Collapsible FAQs, ticket raising, and live agent helpline</Text>

          {/* Quick Contact Panel */}
          <Card style={styles.contactCard}>
            <Text style={styles.contactCardHeading}>Connect with an Agent</Text>
            <Text style={styles.contactCardSub}>Get immediate assistance for active booking issues</Text>
            
            <View style={styles.contactRow}>
              <TouchableOpacity style={[styles.contactBtn, { width: `${contactBtnWidthPercent}%` }]} onPress={handleCall}>
                <PhoneIcon color={COLORS.primary} size={18} />
                <View style={styles.contactBtnDetails}>
                  <Text style={styles.contactBtnLabel}>Call Partner Support</Text>
                  <Text style={styles.contactBtnMeta}>Toll-free • Available 24/7</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.contactBtn, { width: `${contactBtnWidthPercent}%` }]} onPress={() => setShowChat(true)}>
                <MessageSquareIcon color="#083281" size={18} />
                <View style={styles.contactBtnDetails}>
                  <Text style={[styles.contactBtnLabel, { color: '#083281' }]}>Chat in App</Text>
                  <Text style={styles.contactBtnMeta}>Immediate responses</Text>
                </View>
              </TouchableOpacity>
            </View>
          </Card>

          {/* Collapsible FAQ Section */}
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
          <Card style={styles.faqCardContainer}>
            {FAQS.map((faq, idx) => {
              const isExpanded = expandedFaq === idx;
              return (
                <View key={idx} style={[styles.faqWrapper, idx < FAQS.length - 1 ? styles.faqDivider : null]}>
                  <TouchableOpacity 
                    style={styles.faqHeader} 
                    onPress={() => handleToggleFaq(idx)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.faqQuestion, isExpanded ? styles.faqQuestionActive : null]}>{faq.q}</Text>
                    <Text style={styles.faqArrow}>{isExpanded ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {isExpanded && (
                    <View style={styles.faqBody}>
                      <Text style={styles.faqAnswer}>{faq.a}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </Card>

          {/* Raise a support ticket form */}
          <Text style={styles.sectionTitle}>Submit a Support Ticket</Text>
          <Card style={styles.ticketCard}>
            <Text style={styles.ticketHeading}>Report an Issue / Ask a Question</Text>
            <Text style={styles.ticketSub}>Our backend support team will respond within 30 minutes.</Text>

            <Input 
              label="Subject of your query" 
              placeholder="e.g. Wallet payout delay, document issues" 
              value={ticketSubject}
              onChangeText={setTicketSubject}
            />

            <Text style={styles.fieldLabel}>Detailed Description</Text>
            <TextInput
              style={styles.ticketTextBox}
              placeholder="Describe your issue with booking ID, date, or document rejection details..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={4}
              value={ticketDesc}
              onChangeText={setTicketDesc}
            />

            {ticketSuccess ? (
              <View style={styles.ticketSuccessBanner}>
                <CheckCircleIcon color={COLORS.primaryDark} size={20} />
                <View style={{ width: 8 }} />
                <Text style={styles.ticketSuccessText}>
                  Ticket raised successfully! Reference: #TK-89028
                </Text>
              </View>
            ) : null}

            <Button 
              title={isSubmittingTicket ? "Submitting..." : "Submit Support Ticket"} 
              onPress={handleRaiseTicket} 
              variant="primary" 
              size="lg" 
              loading={isSubmittingTicket}
              style={{ width: '100%', marginTop: 14 }}
            />
          </Card>

          {/* My Tickets List */}
          {myTickets.length > 0 && (
            <View>
              <Text style={styles.sectionTitle}>My Tickets</Text>
              {myTickets.map(ticket => (
                <Card key={ticket.id || Math.random().toString()} style={{ padding: 16, marginBottom: 10, borderRadius: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontWeight: '700', fontSize: 14, color: COLORS.textPrimary }}>{ticket.subject}</Text>
                    <Badge label={ticket.status} type={ticket.status === 'Resolved' ? 'success' : 'warning'} />
                  </View>
                  <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 }}>{ticket.description}</Text>
                  <Text style={{ fontSize: 10, color: COLORS.textMuted }}>{new Date(ticket.createdAt).toLocaleDateString()}</Text>
                </Card>
              ))}
            </View>
          )}

        </KeyboardAwareScrollView>
        )
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  screenHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  screenSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  clearAllText: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 18,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginVertical: 6,
  },

  // Notifications Styles
  notiCard: {
    padding: 14,
    borderRadius: 14,
    marginVertical: 6,
    position: 'relative',
  },
  notiCardUnread: {
    borderColor: COLORS.primary,
    borderWidth: 1,
    backgroundColor: COLORS.primaryLight,
  },
  notiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notiTime: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  notiTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  notiTitleUnread: {
    color: COLORS.primaryDark,
  },
  notiBody: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginTop: 4,
  },
  unreadDot: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },

  // Help & Support Styles
  contactCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
  },
  contactCardHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  contactCardSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  contactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  contactBtn: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contactBtnDetails: {
    marginLeft: 8,
    flex: 1,
  },
  contactBtnLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  contactBtnMeta: {
    fontSize: 8,
    color: COLORS.textMuted,
    marginTop: 1,
  },

  // FAQ Drawers
  faqCardContainer: {
    padding: 6,
    borderRadius: 16,
    marginBottom: 14,
  },
  faqWrapper: {
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  faqDivider: {
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    flex: 1,
    paddingRight: 8,
  },
  faqQuestionActive: {
    color: COLORS.primaryDark,
  },
  faqArrow: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  faqBody: {
    marginTop: 8,
  },
  faqAnswer: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  // Support Ticket Form
  ticketCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  ticketHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  ticketSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  ticketTextBox: {
    width: '100%',
    height: 100,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlignVertical: 'top',
    marginVertical: 4,
  },
  ticketSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: 8,
    marginVertical: 10,
    width: '100%',
  },
  ticketSuccessText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
