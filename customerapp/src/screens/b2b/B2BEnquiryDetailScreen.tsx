import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { resolveImageUrl } from '../../api/client';
import { b2bApi, B2BQuote, b2bErrorMessage } from './b2bApi';
import { B, B2BHeader, PrimaryButton, StatusPill, inr, shortDate, ui, Empty, Loading } from './b2bUi';
import { FieldLabel } from './B2BSelect';
import { useFocusEffect } from '@react-navigation/native';

const Line: React.FC<{ label: string; value?: string | null; last?: boolean }> = ({ label, value, last }) =>
  value ? (
    <View style={{ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: B.border }}>
      <Text style={{ width: 130, color: B.muted, fontSize: 13 }}>{label}</Text>
      <Text style={{ flex: 1, color: B.text, fontSize: 13.5, fontWeight: '600' }}>{value}</Text>
    </View>
  ) : null;

// One quote request, for the buyer who sent it or the owner who received it.
//   Owner: reply with a price and/or note, or decline.
//   Buyer: once a quote has arrived, confirm it (it becomes an order) or
//          decline it.
// An order's progress, in order.
const ORDER_STEPS = ['Processing', 'Dispatched', 'Completed'] as const;

export default function B2BEnquiryDetailScreen({ navigation, route }: any) {
  const mode: 'buyer' | 'owner' = route.params?.mode === 'owner' ? 'owner' : 'buyer';
  const insets = useSafeAreaInsets();
  const [quote, setQuote] = useState<B2BQuote | undefined>(route.params?.quote);
  const quoteId: string | undefined = route.params?.quote?.id || route.params?.quoteId;
  const [price, setPrice] = useState(quote?.quotedPrice != null ? String(quote.quotedPrice) : '');
  const [reply, setReply] = useState(quote?.ownerReply || '');
  const [busy, setBusy] = useState<'' | 'reply' | 'confirm' | 'reject' | 'order'>('');
  const [missing, setMissing] = useState(false);

  // The page opens with the row it was tapped from (or, from a
  // notification, with nothing but an id) and then asks the server for the
  // request as it is now — and again each time the page comes back to the
  // front, so a change made by the other side is not missed.
  useFocusEffect(
    useCallback(() => {
      if (!quoteId) return;
      let cancelled = false;
      b2bApi.quote(quoteId)
        .then((fresh) => {
          if (cancelled || !fresh) return;
          setQuote((current) => {
            // What the owner is in the middle of typing is not overwritten.
            if (!current) {
              setPrice(fresh.quotedPrice != null ? String(fresh.quotedPrice) : '');
              setReply(fresh.ownerReply || '');
            }
            return { ...current, ...fresh };
          });
        })
        .catch((error: any) => {
          if (!cancelled && error?.response?.status === 404) setMissing(true);
        });
      return () => { cancelled = true; };
    }, [quoteId])
  );

  if (!quote) {
    return (
      <View style={{ flex: 1, backgroundColor: B.page }}>
        <B2BHeader title="Request" onBack={() => navigation.goBack()} />
        {missing ? <Empty icon="AlertCircle" title="Request not found" subtitle="It may have been removed." /> : <Loading />}
      </View>
    );
  }

  const hasQuote = quote.status === 'Quote Received' || quote.status === 'Replied';
  const closed = quote.status === 'Confirmed' || quote.status === 'Rejected';
  // The list rows this detail was opened from carry the related business /
  // buyer; an update's response does too, so the header stays filled in.
  const merge = (updated: B2BQuote) => setQuote({ ...quote, ...updated });

  const sendReply = async () => {
    if (!price.trim() && !reply.trim()) {
      Alert.alert('Add a quote', 'Enter a price, a note, or both.');
      return;
    }
    setBusy('reply');
    try {
      merge(await b2bApi.replyToQuote(quote.id, price.trim(), reply.trim()));
      Alert.alert('Quote sent', 'The buyer has been notified.');
    } catch (error) {
      Alert.alert('Could not send quote', b2bErrorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const setStatus = (status: 'Confirmed' | 'Rejected') => {
    const confirming = status === 'Confirmed';
    const withdrawing = !confirming && mode === 'buyer' && quote.status === 'Pending';
    Alert.alert(
      confirming ? 'Confirm this quote?' : withdrawing ? 'Withdraw this request?' : 'Decline this request?',
      confirming
        ? 'The business will be told you accepted. This cannot be changed afterwards.'
        : withdrawing ? 'The business will be told you no longer need this. This cannot be undone.'
        : mode === 'owner' ? 'The buyer will be told you cannot fulfil this request. This cannot be undone.' : 'The business will be told you declined its quote. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: confirming ? 'Confirm' : withdrawing ? 'Withdraw' : 'Decline',
          style: confirming ? 'default' : 'destructive',
          onPress: async () => {
            setBusy(confirming ? 'confirm' : 'reject');
            try {
              merge(await b2bApi.setQuoteStatus(quote.id, status));
            } catch (error) {
              Alert.alert('Could not update', b2bErrorMessage(error));
            } finally {
              setBusy('');
            }
          },
        },
      ]
    );
  };

  // The order that follows a confirmed quote.
  const orderStatus = quote.status === 'Confirmed' ? quote.orderStatus || 'Processing' : null;
  const orderOpen = orderStatus === 'Processing' || orderStatus === 'Dispatched';
  const moveOrder = (next: 'Dispatched' | 'Completed' | 'Cancelled') => {
    const prompts = {
      Dispatched: ['Mark as dispatched?', 'The buyer will be told the order is on its way.'],
      Completed: ['Mark as completed?', 'The buyer will be told the order is complete. This cannot be changed afterwards.'],
      Cancelled: ['Cancel this order?', mode === 'owner' ? 'The buyer will be told. This cannot be undone.' : 'The business will be told. This cannot be undone.'],
    } as const;
    Alert.alert(prompts[next][0], prompts[next][1], [
      { text: 'Back', style: 'cancel' },
      {
        text: next === 'Cancelled' ? 'Cancel order' : 'Yes',
        style: next === 'Cancelled' ? 'destructive' : 'default',
        onPress: async () => {
          setBusy('order');
          try {
            merge(await b2bApi.setOrderStatus(quote.id, next));
          } catch (error) {
            Alert.alert('Could not update the order', b2bErrorMessage(error));
          } finally {
            setBusy('');
          }
        },
      },
    ]);
  };

  const counterpartName = mode === 'buyer' ? quote.business?.name : quote.customer?.name;
  const buyerPhone = quote.customer?.phone;
  const quantity = quote.quantity != null ? `${quote.quantity}${quote.unit ? ` ${quote.unit}` : ''}` : null;

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={mode === 'owner' ? 'Enquiry' : 'Request Details'} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
          <View style={[ui.card, { padding: 14 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: B.faint, fontSize: 11.5 }}>{mode === 'buyer' ? 'Sent to' : 'From'}</Text>
                <Text style={{ color: B.text, fontWeight: '800', fontSize: 16, marginTop: 2 }} numberOfLines={2}>{counterpartName || (mode === 'buyer' ? 'Business' : 'Buyer')}</Text>
                {mode === 'owner' && quote.business?.name ? (
                  <Text style={{ color: B.muted, fontSize: 12.5, marginTop: 2 }} numberOfLines={1}>For {quote.business.name}</Text>
                ) : null}
              </View>
              <StatusPill status={quote.status} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              {mode === 'buyer' && quote.b2bBusinessId ? (
                <PrimaryButton label="View business" icon="Building2" variant="outline" style={{ flex: 1, height: 40 }} onPress={() => navigation.navigate('B2BProfile', { id: quote.b2bBusinessId })} />
              ) : null}
              {mode === 'owner' && quote.customerId && quote.b2bBusinessId ? (
                <PrimaryButton
                  label="Message buyer"
                  icon="MessageSquare"
                  variant="outline"
                  style={{ flex: 1, height: 40 }}
                  onPress={() => navigation.navigate('B2BChatRoom', { businessId: quote.b2bBusinessId, businessName: quote.business?.name, customerId: quote.customerId, customerName: quote.customer?.name })}
                />
              ) : null}
              {mode === 'owner' && buyerPhone ? (
                <PrimaryButton label="Call buyer" icon="Phone" variant="outline" style={{ flex: 1, height: 40 }} onPress={() => Linking.openURL(`tel:${buyerPhone}`).catch(() => undefined)} />
              ) : null}
            </View>
          </View>

          <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginTop: 6, marginBottom: 6 }}>Request</Text>
          <View style={[ui.card, { paddingHorizontal: 14 }]}>
            <Line label="Type" value={quote.requestType ? quote.requestType.charAt(0).toUpperCase() + quote.requestType.slice(1) : quote.requestType} />
            <Line label="Item" value={quote.itemName} />
            <Line label="Quantity" value={quantity} />
            <Line label="Expected delivery" value={quote.deliveryDate} />
            <Line label="Budget" value={quote.budgetRange} />
            <Line label="Requirements" value={quote.message} />
            <Line label="Requested on" value={shortDate(quote.createdAt)} last={!quote.attachment} />
            {quote.attachment ? (
              <TouchableOpacity
                onPress={() => Linking.openURL(resolveImageUrl(quote.attachment) || '').catch(() => Alert.alert('Could not open the file'))}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}
              >
                <LucideIcon name="Paperclip" size={15} color={B.primary} />
                <Text style={{ color: B.primary, fontWeight: '700', fontSize: 13.5, marginLeft: 8 }}>Open attached file</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* The quote itself, once there is one */}
          {quote.quotedPrice != null || quote.ownerReply ? (
            <>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginTop: 6, marginBottom: 6 }}>
                {mode === 'owner' ? 'Your quote' : `Quote from ${quote.business?.name || 'the business'}`}
              </Text>
              <View style={[ui.card, { padding: 14, backgroundColor: B.primarySoft, borderColor: '#BFDBFE' }]}>
                {quote.quotedPrice != null ? <Text style={{ color: B.text, fontWeight: '800', fontSize: 22 }}>{inr(quote.quotedPrice)}</Text> : null}
                {quote.ownerReply ? <Text style={{ color: B.text, fontSize: 13.5, lineHeight: 20, marginTop: quote.quotedPrice != null ? 6 : 0 }}>{quote.ownerReply}</Text> : null}
                {quote.repliedAt ? <Text style={{ color: B.muted, fontSize: 11.5, marginTop: 8 }}>Sent {shortDate(quote.repliedAt)}</Text> : null}
              </View>
            </>
          ) : null}

          {/* The order, once the buyer has confirmed */}
          {orderStatus ? (
            <>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginTop: 6, marginBottom: 6 }}>Order</Text>
              <View style={[ui.card, { padding: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {ORDER_STEPS.map((step, index) => {
                    const reached = orderStatus !== 'Cancelled' && ORDER_STEPS.indexOf(orderStatus as any) >= index;
                    return (
                      <React.Fragment key={step}>
                        {index > 0 ? <View style={{ flex: 1, height: 2, backgroundColor: reached ? B.green : B.border, marginHorizontal: 6 }} /> : null}
                        <View style={{ alignItems: 'center' }}>
                          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: reached ? B.green : '#fff', borderWidth: 2, borderColor: reached ? B.green : B.border, alignItems: 'center', justifyContent: 'center' }}>
                            {reached ? <LucideIcon name="Check" size={12} color="#fff" /> : null}
                          </View>
                          <Text style={{ color: reached ? B.text : B.faint, fontSize: 11, fontWeight: '700', marginTop: 4 }}>{step}</Text>
                        </View>
                      </React.Fragment>
                    );
                  })}
                </View>
                {orderStatus === 'Cancelled' ? (
                  <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 13.5, marginTop: 12 }}>This order was cancelled.</Text>
                ) : null}
                {quote.orderUpdatedAt ? <Text style={{ color: B.muted, fontSize: 11.5, marginTop: 10 }}>Updated {shortDate(quote.orderUpdatedAt)}</Text> : null}
                <Text style={{ color: B.muted, fontSize: 11.5, marginTop: 6, lineHeight: 16 }}>Payment and delivery are arranged directly between you and the {mode === 'owner' ? 'buyer' : 'business'}.</Text>
              </View>
              {mode === 'owner' && orderStatus === 'Processing' ? (
                <PrimaryButton label="Mark as Dispatched" icon="Truck" onPress={() => moveOrder('Dispatched')} loading={busy === 'order'} disabled={!!busy} style={{ marginTop: 10 }} />
              ) : null}
              {mode === 'owner' && orderStatus === 'Dispatched' ? (
                <PrimaryButton label="Mark as Completed" icon="Check" onPress={() => moveOrder('Completed')} loading={busy === 'order'} disabled={!!busy} style={{ marginTop: 10 }} />
              ) : null}
              {(mode === 'owner' && orderOpen) || (mode === 'buyer' && orderStatus === 'Processing') ? (
                <PrimaryButton label="Cancel Order" variant="outline" onPress={() => moveOrder('Cancelled')} disabled={!!busy} style={{ marginTop: 10 }} />
              ) : null}
            </>
          ) : null}

          {/* Owner: write or revise the quote while the request is open */}
          {mode === 'owner' && !closed ? (
            <>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginTop: 6 }}>{hasQuote ? 'Revise your quote' : 'Send a quote'}</Text>
              <FieldLabel label="Your price (₹)" />
              <TextInput value={price} onChangeText={(t) => setPrice(t.replace(/[^0-9.]/g, ''))} placeholder="e.g. 7500" placeholderTextColor={B.faint} keyboardType="numeric" style={ui.input} />
              <FieldLabel label="Note to the buyer" />
              <TextInput
                value={reply}
                onChangeText={setReply}
                placeholder="Delivery time, terms, what is included..."
                placeholderTextColor={B.faint}
                multiline
                textAlignVertical="top"
                style={[ui.input, { height: 90, paddingTop: 10 }]}
              />
              <PrimaryButton label={hasQuote ? 'Update Quote' : 'Send Quote'} onPress={sendReply} loading={busy === 'reply'} disabled={!!busy} style={{ marginTop: 14 }} />
              <PrimaryButton label="Decline Request" variant="danger" onPress={() => setStatus('Rejected')} loading={busy === 'reject'} disabled={!!busy} style={{ marginTop: 10 }} />
            </>
          ) : null}

          {/* Buyer: act on a received quote */}
          {mode === 'buyer' && hasQuote ? (
            <View style={{ marginTop: 8 }}>
              <PrimaryButton label="Confirm Quote" icon="Check" onPress={() => setStatus('Confirmed')} loading={busy === 'confirm'} disabled={!!busy} />
              <PrimaryButton label="Decline" variant="outline" onPress={() => setStatus('Rejected')} loading={busy === 'reject'} disabled={!!busy} style={{ marginTop: 10 }} />
            </View>
          ) : null}

          {mode === 'buyer' && quote.status === 'Pending' ? (
            <PrimaryButton label="Withdraw Request" variant="outline" onPress={() => setStatus('Rejected')} loading={busy === 'reject'} disabled={!!busy} style={{ marginTop: 8 }} />
          ) : null}

          {mode === 'buyer' && quote.status === 'Pending' ? (
            <Text style={{ color: B.muted, fontSize: 13, textAlign: 'center', marginTop: 12, lineHeight: 19 }}>
              Waiting for the business to reply. You will be notified when a quote arrives.
            </Text>
          ) : null}

          {quote.status === 'Confirmed' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: B.greenSoft, borderRadius: 12, padding: 12, marginTop: 8 }}>
              <LucideIcon name="CheckCircle" size={18} color={B.green} />
              <Text style={{ flex: 1, color: '#15803D', fontWeight: '700', fontSize: 13, marginLeft: 8 }}>
                {mode === 'owner' ? 'The buyer confirmed this quote. Contact them to arrange delivery.' : 'You confirmed this quote. The business will contact you to arrange delivery.'}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
