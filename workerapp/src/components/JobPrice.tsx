import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { COLORS } from '../theme/colors';

interface JobPriceProps {
  // What the customer pays — the same price the customer app shows
  customerTotal: number;
  // What the partner receives after fees (getNetWorkerPayout)
  partnerEarns: number;
  align?: 'left' | 'right';
  // Style for the main (customer price) figure, so each card keeps its size
  priceStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}

const rupees = (n: number) => `₹${(Number.isFinite(n) ? n : 0).toFixed(2)}`;

// One job's money, shown the same way on every partner screen: the job's
// real price (matching the customer app), with what the partner receives
// right under it.
export const JobPrice: React.FC<JobPriceProps> = ({ customerTotal, partnerEarns, align = 'right', priceStyle, style }) => {
  const fullAmount = customerTotal > 0 && Math.abs(customerTotal - partnerEarns) < 0.01;
  return (
    <View style={[{ alignItems: align === 'right' ? 'flex-end' : 'flex-start' }, style]}>
      <Text style={[styles.price, priceStyle]}>{rupees(customerTotal)}</Text>
      <View style={styles.earnPill}>
        <Text style={styles.earnText} numberOfLines={1}>
          {fullAmount ? 'You earn full amount' : `You earn ${rupees(partnerEarns)}`}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  price: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  earnPill: {
    marginTop: 3,
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  earnText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.success,
  },
});

export default JobPrice;
