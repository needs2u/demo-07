import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from '../../components/LucideIcon';
import { resolveThumbnailUrl } from '../../api/client';
import type { B2BQuote } from './b2bApi';
import { B, StatusPill, inr, shortDate, ui } from './b2bUi';

// "Industrial Valves - 100 Pieces", or the buyer's own words for a request
// sent from the older free-text form.
export const enquirySummary = (quote: B2BQuote) => {
  if (!quote.itemName) return quote.message;
  const amount = quote.quantity != null ? ` - ${quote.quantity}${quote.unit ? ` ${quote.unit}` : ''}` : '';
  return `${quote.itemName}${amount}`;
};

// One quote request in a list. A buyer sees which business it went to; an
// owner sees who sent it.
export const B2BEnquiryRow: React.FC<{ quote: B2BQuote; mode: 'buyer' | 'owner'; onPress: () => void }> = ({ quote, mode, onPress }) => {
  const logo = mode === 'buyer' && quote.business?.logo ? resolveThumbnailUrl(quote.business.logo, 120) : null;
  const title = mode === 'buyer' ? quote.business?.name || 'Business' : quote.customer?.name || 'Buyer';
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={[ui.card, { flexDirection: 'row', alignItems: 'center', padding: 12 }]}>
      <View style={[ui.logo, { width: 44, height: 44 }]}>
        {logo ? (
          <Image source={{ uri: logo }} style={{ width: 42, height: 42, borderRadius: 10 }} contentFit="cover" />
        ) : (
          <LucideIcon name={mode === 'buyer' ? 'Building2' : 'User'} size={20} color={B.primary} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
        <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{title}</Text>
        <Text style={{ color: B.muted, fontSize: 12.5, marginTop: 2 }} numberOfLines={1}>{enquirySummary(quote)}</Text>
        {mode === 'owner' && quote.business?.name ? (
          <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>For {quote.business.name}</Text>
        ) : null}
        {quote.quotedPrice != null ? (
          <Text style={{ color: B.text, fontWeight: '700', fontSize: 12.5, marginTop: 3 }}>Quoted {inr(quote.quotedPrice)}</Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
        <StatusPill status={quote.status} />
        <Text style={{ color: B.faint, fontSize: 11, marginTop: 6 }}>{shortDate(quote.createdAt)}</Text>
      </View>
    </TouchableOpacity>
  );
};
