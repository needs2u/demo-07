import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleProp, TextStyle, ViewStyle } from 'react-native';
import { LucideIcon } from './LucideIcon';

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

// One "Govt Taxes & Fees" line on a bill, with a link under it that opens
// the breakup: how much of it is GST and how much is each fee. Every payment
// page uses this, so the wording and the arithmetic are the same everywhere.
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
  // Accent for the "View breakup" link.
  linkColor?: string;
  // "+" in front of the amounts, for pages that write every add-on that way.
  sign?: string;
}> = ({ lines, style, rowStyle, labelStyle, valueStyle, linkColor = '#083281', sign = '' }) => {
  const [open, setOpen] = useState(false);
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

      <TouchableOpacity
        onPress={() => setOpen((isOpen) => !isOpen)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Hide the breakup of taxes and fees' : 'View the breakup of taxes and fees'}
        style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 2, marginBottom: 2 }}
      >
        <Text style={{ fontSize: 11, fontWeight: '700', color: linkColor }}>{open ? 'Hide breakup' : 'View breakup'}</Text>
        <LucideIcon name={open ? 'ChevronUp' : 'ChevronDown'} size={13} color={linkColor} style={{ marginLeft: 2 }} />
      </TouchableOpacity>

      {open ? (
        <View style={{ borderLeftWidth: 2, borderLeftColor: '#e2e8f0', paddingLeft: 10, marginTop: 2, marginBottom: 6 }}>
          {charged.map((line) => (
            <View key={line.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '500', color: '#64748b' }}>{line.label}</Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569' }}>₹{(Number(line.amount) || 0).toFixed(2)}</Text>
            </View>
          ))}
        </View>
      ) : null}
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
