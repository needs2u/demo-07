import React from 'react';
import { View, Text, StyleProp, TextStyle, ViewStyle } from 'react-native';

export interface FeeLine {
  label: string;
  amount: number | null | undefined;
}

// The charges added on top of a service's price, in the order they are
// listed in a breakup. Only the ones actually charged are shown.
export const taxAndFeeLines = (fees: {
  gst?: number | null;
  convenience?: number | null;
  platform?: number | null;
  insurance?: number | null;
}): FeeLine[] => [
  { label: 'GST (Govt tax)', amount: fees.gst },
  { label: 'Convenience Fee', amount: fees.convenience },
  { label: 'Platform Fee', amount: fees.platform },
  { label: 'Insurance Fee', amount: fees.insurance },
];

export const sumFeeLines = (lines: FeeLine[]): number =>
  lines.reduce((total, line) => total + (Number(line.amount) || 0), 0);

// One "Govt Taxes & Fees" line on a bill: GST plus the convenience and
// insurance fees, added together. Every payment page uses this, so the
// wording and the arithmetic are the same everywhere.
//
// The platform fee is not part of that line: it has its own row right
// below, shown even when it is ₹0 so the customer can see none was charged.
export const TaxesAndFees: React.FC<{
  lines: FeeLine[];
  // The page's own styles for a bill row, so this line looks like its neighbours.
  style?: StyleProp<ViewStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  valueStyle?: StyleProp<TextStyle>;
  // "+" in front of the amounts, for pages that write every add-on that way.
  sign?: string;
}> = ({ lines, style, rowStyle, labelStyle, valueStyle, sign = '' }) => {
  const isPlatformFee = (line: FeeLine) => line.label.startsWith('Platform Fee');
  const platformLine = lines.find(isPlatformFee);
  const charged = lines.filter((line) => !isPlatformFee(line) && (Number(line.amount) || 0) > 0);
  const total = sumFeeLines(charged);
  if (total <= 0 && !platformLine) return null;

  const row: StyleProp<ViewStyle> = [{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, rowStyle];
  const label: StyleProp<TextStyle> = [{ fontSize: 12, fontWeight: '600', color: '#64748b' }, labelStyle];
  const value: StyleProp<TextStyle> = [{ fontSize: 12, fontWeight: '700', color: '#334155' }, valueStyle];

  return (
    <View style={style}>
      {total > 0 ? (
      <>
      <View style={row}>
        <Text style={label}>Govt Taxes & Fees</Text>
        <Text style={value}>{sign}₹{total.toFixed(2)}</Text>
      </View>
      </>
      ) : null}

      {platformLine ? (
        <View style={[row, total > 0 ? { marginTop: 6 } : null]}>
          <Text style={label}>{platformLine.label}</Text>
          <Text style={value}>{sign}₹{(Number(platformLine.amount) || 0).toFixed(2)}</Text>
        </View>
      ) : null}
    </View>
  );
};

export default TaxesAndFees;
