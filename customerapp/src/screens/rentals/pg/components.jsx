// Shared building blocks of the PG management screens: header, cards, fields,
// a calendar date picker and a choice sheet (plain JS, no native modules).
import React, { useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, ActivityIndicator, Pressable, Linking, Alert, PanResponder } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '../../../api/client';
import { pickImages } from '../../../lib/imagePicker';
import { authHeaders, dayLabel, monthLabel, shiftMonth, todayStr } from './pgApi';

// NativeWind v2 turns a className given to one of these components into a
// `style` prop (it does not pass className through). So every component here
// that is laid out by its caller takes `style` and puts it on its outer
// element; without that, margins and flex-1 from the caller were dropped and
// buttons and fields ran into each other.

export const NAVY = '#083281';
export const NAVY_LIGHT = '#EEF2FB';
// The screen header: a light blue bar with navy title and icons. Buttons put
// in a header (`right`) use HEADER_FG.
export const HEADER_BG = '#E3EAF8';
export const HEADER_FG = NAVY;
export const GREEN = '#16A34A';
export const RED = '#DC2626';
export const AMBER = '#D97706';

export const Screen = ({ title, onBack, right, children }) => (
  <SafeAreaView style={{ flex: 1, backgroundColor: HEADER_BG }} edges={['top']}>
    <StatusBar style="dark" />
    <View style={{ backgroundColor: HEADER_BG }} className="flex-row items-center px-4 py-3.5">
      {onBack ? (
        <TouchableOpacity onPress={onBack} hitSlop={10} className="mr-3" accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={22} color={HEADER_FG} />
        </TouchableOpacity>
      ) : null}
      <Text style={{ color: HEADER_FG }} className="text-lg font-bold flex-1" numberOfLines={1}>{title}</Text>
      {right}
    </View>
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>{children}</View>
  </SafeAreaView>
);

export const Loading = () => (
  <View className="flex-1 items-center justify-center"><ActivityIndicator color={NAVY} size="large" /></View>
);

export const Empty = ({ icon = 'file-tray-outline', title, body, action }) => (
  <View className="items-center justify-center px-8 py-12">
    <Ionicons name={icon} size={44} color="#94A3B8" />
    <Text className="text-base font-bold text-slate-700 mt-3 text-center">{title}</Text>
    {body ? <Text className="text-sm text-slate-500 mt-1 text-center">{body}</Text> : null}
    {action ? <View className="mt-4 w-full">{action}</View> : null}
  </View>
);

export const Card = ({ children, className = '', style, onPress, onLongPress }) => {
  const Box = onPress || onLongPress ? TouchableOpacity : View;
  return (
    <Box onPress={onPress} onLongPress={onLongPress} activeOpacity={0.75} style={style} className={`bg-white rounded-2xl border border-slate-200 p-4 ${className}`}>
      {children}
    </Box>
  );
};

// "98765 43210" from a stored mobile number.
export const phoneLabel = (phone) => {
  const d = String(phone || '').replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : String(phone || '');
};

// Round Call button for a mobile number, and a WhatsApp one with `whatsapp`.
// Works inside a tappable card: a tap here does not open the card.
export const CallButtons = ({ phone, whatsapp = false, size = 36, style }) => {
  const d = String(phone || '').replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return null;
  const open = (url, what) => Linking.openURL(url).catch(() => Alert.alert(`${what} is not available`, `Number: ${phoneLabel(d)}`));
  const round = { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' };
  return (
    <View style={[{ flexDirection: 'row', gap: 8 }, style]}>
      <TouchableOpacity onPress={() => open(`tel:+91${d}`, 'Calling')} hitSlop={6} style={[round, { backgroundColor: NAVY_LIGHT }]} accessibilityLabel={`Call ${phoneLabel(d)}`}>
        <Ionicons name="call" size={size * 0.44} color={NAVY} />
      </TouchableOpacity>
      {whatsapp ? (
        <TouchableOpacity onPress={() => open(`https://wa.me/91${d}`, 'WhatsApp')} hitSlop={6} style={[round, { backgroundColor: '#DCFCE7' }]} accessibilityLabel={`WhatsApp ${phoneLabel(d)}`}>
          <Ionicons name="logo-whatsapp" size={size * 0.48} color="#16A34A" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const SectionTitle = ({ children, right }) => (
  <View className="flex-row items-center justify-between mt-5 mb-2.5">
    <Text className="text-[15px] font-bold text-slate-800">{children}</Text>
    {right}
  </View>
);

export const Button = ({ title, onPress, loading, disabled, variant = 'primary', icon, className = '', style }) => {
  const styles = {
    primary: { box: { backgroundColor: NAVY }, text: '#FFFFFF' },
    outline: { box: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: NAVY }, text: NAVY },
    danger: { box: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: RED }, text: RED },
    red: { box: { backgroundColor: RED }, text: '#FFFFFF' },
    success: { box: { backgroundColor: GREEN }, text: '#FFFFFF' },
  }[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[{ minHeight: 50, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, styles.box, { opacity: disabled ? 0.5 : 1 }, style]}
      className={className}
    >
      {loading ? <ActivityIndicator color={styles.text} /> : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={styles.text} style={{ marginRight: 6, flexShrink: 0 }} /> : null}
          <Text style={{ color: styles.text, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

// Fixed at the bottom of a screen, above the home indicator.
export const BottomBar = ({ children }) => {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-white border-t border-slate-200 px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
      {children}
    </View>
  );
};

export const Label = ({ children, required }) => (
  <Text className="text-[13px] font-semibold text-slate-600 mb-1.5">
    {children}{required ? <Text style={{ color: RED }}> *</Text> : null}
  </Text>
);

// `style` places the field (from the caller's className); `inputStyle` is for
// the text box itself, e.g. a taller multi-line box.
export const Field = ({ label, required, hint, className = 'mb-4', style, inputStyle, ...input }) => (
  <View className={className} style={style}>
    {label ? <Label required={required}>{label}</Label> : null}
    <TextInput
      placeholderTextColor="#94A3B8"
      className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 text-[15px] text-slate-800"
      {...input}
      style={inputStyle}
    />
    {hint ? <Text className="text-xs text-slate-400 mt-1">{hint}</Text> : null}
  </View>
);

// Looks like a field; opens something when pressed.
export const PressField = ({ label, required, value, placeholder, icon = 'chevron-down', onPress, className = 'mb-4', style, disabled }) => (
  <View className={className} style={style}>
    {label ? <Label required={required}>{label}</Label> : null}
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 flex-row items-center"
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      <Text className={`flex-1 text-[15px] ${value ? 'text-slate-800' : 'text-slate-400'}`} numberOfLines={1}>{value || placeholder}</Text>
      <Ionicons name={icon} size={18} color="#64748B" />
    </TouchableOpacity>
  </View>
);

// Bottom sheet over the screen.
export const Sheet = ({ visible, onClose, title, children }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' }} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ maxHeight: '85%', paddingBottom: Math.max(insets.bottom, 16) }}>
        <View className="flex-row items-center px-5 pt-4 pb-3 border-b border-slate-100">
          <Text className="text-base font-bold text-slate-800 flex-1">{title}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={10}><Ionicons name="close" size={22} color="#64748B" /></TouchableOpacity>
        </View>
        {children}
      </View>
    </Modal>
  );
};

// A field that picks one of `options` ({ value, label, sub? }) from a sheet.
export const SelectField = ({ label, required, value, options, onChange, placeholder = 'Select', className, style, emptyText = 'Nothing to choose from.' }) => {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  return (
    <>
      <PressField label={label} required={required} value={chosen?.label} placeholder={placeholder} onPress={() => setOpen(true)} className={className} style={style} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label || placeholder}>
        <ScrollView contentContainerStyle={{ padding: 12 }}>
          {options.length ? options.map((o) => (
            <TouchableOpacity
              key={String(o.value)}
              onPress={() => { onChange(o.value); setOpen(false); }}
              className="flex-row items-center px-3 py-3.5 rounded-xl"
              style={{ backgroundColor: o.value === value ? NAVY_LIGHT : 'transparent' }}
            >
              <View className="flex-1">
                <Text className="text-[15px] font-semibold text-slate-800">{o.label}</Text>
                {o.sub ? <Text className="text-xs text-slate-500 mt-0.5">{o.sub}</Text> : null}
              </View>
              {o.value === value ? <Ionicons name="checkmark-circle" size={20} color={NAVY} /> : null}
            </TouchableOpacity>
          )) : <Text className="text-sm text-slate-500 text-center py-6">{emptyText}</Text>}
        </ScrollView>
      </Sheet>
    </>
  );
};

// Month calendar in a sheet. Values are YYYY-MM-DD.
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const pad = (n) => String(n).padStart(2, '0');
export const DateField = ({ label, required, value, onChange, maxDate, minDate, placeholder = 'Choose a date', className, style }) => {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || todayStr()).slice(0, 7));
  const cells = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`)];
  }, [month]);
  const allowed = (d) => (!maxDate || d <= maxDate) && (!minDate || d >= minDate);
  return (
    <>
      <PressField label={label} required={required} value={value ? dayLabel(value) : ''} placeholder={placeholder} icon="calendar-outline" onPress={() => { setMonth((value || todayStr()).slice(0, 7)); setOpen(true); }} className={className} style={style} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label || 'Choose a date'}>
        <View className="px-5 pt-3">
          <View className="flex-row items-center justify-between mb-3">
            <TouchableOpacity onPress={() => setMonth(shiftMonth(month, -1))} hitSlop={10} className="p-1"><Ionicons name="chevron-back" size={22} color={NAVY} /></TouchableOpacity>
            <Text className="text-base font-bold text-slate-800">{monthLabel(month)}</Text>
            <TouchableOpacity onPress={() => setMonth(shiftMonth(month, 1))} hitSlop={10} className="p-1"><Ionicons name="chevron-forward" size={22} color={NAVY} /></TouchableOpacity>
          </View>
          <View className="flex-row">
            {WEEK.map((w, i) => <Text key={i} className="text-xs font-semibold text-slate-400 text-center" style={{ width: `${100 / 7}%` }}>{w}</Text>)}
          </View>
          <View className="flex-row flex-wrap mt-1">
            {cells.map((d, i) => {
              const on = d && d === value;
              const ok = d && allowed(d);
              return (
                <View key={i} style={{ width: `${100 / 7}%`, padding: 3 }}>
                  {d ? (
                    <TouchableOpacity
                      disabled={!ok}
                      onPress={() => { onChange(d); setOpen(false); }}
                      className="items-center justify-center rounded-full"
                      style={{ aspectRatio: 1, backgroundColor: on ? NAVY : d === todayStr() ? NAVY_LIGHT : 'transparent' }}
                    >
                      <Text style={{ color: on ? '#FFFFFF' : ok ? '#1E293B' : '#CBD5E1' }} className="text-[15px] font-semibold">{Number(d.slice(8))}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </View>
          {allowed(todayStr()) ? (
            <TouchableOpacity onPress={() => { onChange(todayStr()); setOpen(false); }} className="self-center mt-2 mb-1 px-4 py-2">
              <Text style={{ color: NAVY }} className="font-bold">Today</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </Sheet>
    </>
  );
};

// Row of choices, one selected.
export const Segments = ({ options, value, onChange, className = '', style }) => (
  <View className={`flex-row bg-slate-100 rounded-xl p-1 ${className}`} style={style}>
    {options.map((o) => {
      const on = o.value === value;
      return (
        <TouchableOpacity key={o.value} onPress={() => onChange(o.value)} activeOpacity={0.8} className="flex-1 py-2.5 rounded-lg items-center" style={{ backgroundColor: on ? '#FFFFFF' : 'transparent' }}>
          <Text style={{ color: on ? NAVY : '#64748B' }} className="text-[13px] font-bold" numberOfLines={1}>{o.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

// Pick-one chips (payment method, category …).
export const Chips = ({ options, value, onChange, className = '', style }) => (
  <View className={`flex-row flex-wrap ${className}`} style={[{ gap: 8 }, style]}>
    {options.map((o) => {
      const on = o.value === value;
      return (
        <TouchableOpacity
          key={o.value}
          onPress={() => onChange(o.value)}
          activeOpacity={0.8}
          className="flex-row items-center px-3.5 py-2 rounded-full"
          style={{ backgroundColor: on ? NAVY : '#FFFFFF', borderWidth: 1, borderColor: on ? NAVY : '#E2E8F0' }}
        >
          {o.icon ? <Ionicons name={on ? 'checkmark-circle' : o.icon} size={16} color={on ? '#FFFFFF' : '#64748B'} style={{ marginRight: 5 }} /> : null}
          <Text style={{ color: on ? '#FFFFFF' : '#334155' }} className="text-[13px] font-semibold">{o.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const PILL = {
  paid: { bg: '#DCFCE7', fg: '#15803D', label: 'Paid' },
  pending: { bg: '#FEF3C7', fg: '#B45309', label: 'Pending' },
  partial: { bg: '#E0F2FE', fg: '#0369A1', label: 'Part paid' },
  overdue: { bg: '#FEE2E2', fg: '#B91C1C', label: 'Overdue' },
  waived: { bg: '#F1F5F9', fg: '#475569', label: 'Waived' },
  active: { bg: '#DCFCE7', fg: '#15803D', label: 'Active' },
  notice: { bg: '#FEF3C7', fg: '#B45309', label: 'On notice' },
  exited: { bg: '#F1F5F9', fg: '#475569', label: 'Left' },
  open: { bg: '#FEE2E2', fg: '#B91C1C', label: 'Open' },
  in_progress: { bg: '#FEF3C7', fg: '#B45309', label: 'In progress' },
  resolved: { bg: '#DCFCE7', fg: '#15803D', label: 'Resolved' },
  present: { bg: '#DCFCE7', fg: '#15803D', label: 'Present' },
  absent: { bg: '#FEE2E2', fg: '#B91C1C', label: 'Absent' },
  leave: { bg: '#FEF3C7', fg: '#B45309', label: 'On leave' },
};
export const StatusPill = ({ status, label }) => {
  const s = PILL[status] || PILL.waived;
  return (
    <View style={{ backgroundColor: s.bg }} className="px-2.5 py-1 rounded-full self-start">
      <Text style={{ color: s.fg }} className="text-[11px] font-bold">{label || s.label}</Text>
    </View>
  );
};
export const dueStatus = (due) => (due.overdue ? 'overdue' : due.status);

export const Avatar = ({ name, photo, size = 44 }) => {
  const url = resolveImageUrl(photo);
  const initials = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return url ? (
    <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E2E8F0' }} contentFit="cover" />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: NAVY_LIGHT }} className="items-center justify-center">
      <Text style={{ color: NAVY, fontSize: size * 0.36 }} className="font-bold">{initials}</Text>
    </View>
  );
};

// ‹ January 2026 › — used by the month-based screens.
export const MonthSwitcher = ({ month, onChange, max }) => (
  <View className="flex-row items-center justify-between bg-white rounded-xl border border-slate-200 px-2 py-2">
    <TouchableOpacity onPress={() => onChange(shiftMonth(month, -1))} hitSlop={10} className="p-1"><Ionicons name="chevron-back" size={20} color={NAVY} /></TouchableOpacity>
    <Text className="text-[15px] font-bold text-slate-800">{monthLabel(month)}</Text>
    <TouchableOpacity onPress={() => onChange(shiftMonth(month, 1))} disabled={!!max && month >= max} hitSlop={10} className="p-1">
      <Ionicons name="chevron-forward" size={20} color={max && month >= max ? '#CBD5E1' : NAVY} />
    </TouchableOpacity>
  </View>
);

export const Stat = ({ icon, value, label, color = NAVY, onPress }) => (
  <Card onPress={onPress} className="flex-1 items-center py-4 px-2">
    <Ionicons name={icon} size={24} color={color} />
    <Text className="text-xl font-extrabold text-slate-800 mt-1.5" numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text className="text-xs text-slate-500 mt-0.5 text-center" numberOfLines={1}>{label}</Text>
  </Card>
);

export const InfoRow = ({ label, value, valueColor }) => (
  <View className="flex-row items-center justify-between py-2">
    <Text className="text-[13px] text-slate-500">{label}</Text>
    <Text className="text-[14px] font-bold" style={{ color: valueColor || '#1E293B' }}>{value}</Text>
  </View>
);

// ---------------------------------------------------------------------------
// Private photos (ID proofs, signed agreements): loaded with the sign-in
// header, never from a public link.
// ---------------------------------------------------------------------------

export const PrivateImage = ({ uri, style, contentFit = 'cover' }) => (
  <Image
    source={/^https?:\/\//.test(uri) ? { uri, headers: authHeaders() } : { uri }}
    style={[{ backgroundColor: '#E2E8F0' }, style]}
    contentFit={contentFit}
    cachePolicy="memory"
  />
);

// Full-screen view of one photo.
export const PhotoViewer = ({ uri, onClose }) => (
  <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' }}>
      <SafeAreaView style={{ flex: 1 }}>
        <TouchableOpacity onPress={onClose} hitSlop={12} className="self-end p-4" accessibilityLabel="Close">
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        {uri ? <PrivateImage uri={uri} style={{ flex: 1, backgroundColor: 'transparent' }} contentFit="contain" /> : null}
      </SafeAreaView>
    </View>
  </Modal>
);

// A row of photos, each either a saved private file (key) or a new local
// photo (file:// uri). `urlOf(key)` builds a saved one's address. With
// onChange, photos can be added (camera or gallery) and removed.
export const PhotoStrip = ({ items, urlOf, onChange, max = 6, addLabel = 'Add photo', size = 92 }) => {
  const [viewing, setViewing] = useState(null);
  const src = (item) => (/^(file|content|ph|data):/.test(item) ? item : urlOf(item));
  const add = async () => {
    const uris = await pickImages({ multiple: true });
    if (uris?.length) onChange([...items, ...uris].slice(0, max));
  };
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
        {items.map((item) => (
          <TouchableOpacity key={item} onPress={() => setViewing(src(item))} activeOpacity={0.85}>
            <PrivateImage uri={src(item)} style={{ width: size, height: size, borderRadius: 12 }} />
            {onChange ? (
              <TouchableOpacity
                onPress={() => onChange(items.filter((i) => i !== item))}
                hitSlop={8}
                className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full items-center justify-center"
                style={{ backgroundColor: RED }}
                accessibilityLabel="Remove photo"
              >
                <Ionicons name="close" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}
          </TouchableOpacity>
        ))}
        {onChange && items.length < max ? (
          <TouchableOpacity
            onPress={add}
            activeOpacity={0.8}
            style={{ width: size, height: size, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#94A3B8' }}
            className="items-center justify-center bg-white"
          >
            <Ionicons name="camera-outline" size={24} color={NAVY} />
            <Text style={{ color: NAVY }} className="text-[11px] font-bold mt-1 text-center px-1">{addLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
      <PhotoViewer uri={viewing} onClose={() => setViewing(null)} />
    </>
  );
};

// ---------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------

const ENTRY_STYLE = {
  rent: { icon: 'home-outline', color: NAVY },
  charge: { icon: 'flash-outline', color: AMBER },
  payment: { icon: 'checkmark-circle-outline', color: GREEN },
  deposit: { icon: 'shield-checkmark-outline', color: '#7C3AED' },
  waiver: { icon: 'gift-outline', color: '#64748B' },
  rent_in: { icon: 'arrow-down-circle-outline', color: GREEN },
  charge_in: { icon: 'arrow-down-circle-outline', color: GREEN },
  deposit_in: { icon: 'shield-checkmark-outline', color: '#7C3AED' },
  expense: { icon: 'arrow-up-circle-outline', color: RED },
  deposit_out: { icon: 'return-up-back-outline', color: RED },
};

// Ledger rows with the running balance. `cash`: a cash book (credit is money
// in, balance is cash in hand); otherwise a tenant's account (debit is owed,
// balance is what is still to pay).
export const LedgerRows = ({ entries, cash, inr: money }) => (
  <Card className="py-1 px-0">
    <View className="flex-row px-4 py-2 border-b border-slate-100">
      <Text className="flex-1 text-[11px] font-bold text-slate-400 uppercase">Entry</Text>
      <Text className="w-[78px] text-right text-[11px] font-bold text-slate-400 uppercase">{cash ? 'In / Out' : 'Debit / Credit'}</Text>
      <Text className="w-[78px] text-right text-[11px] font-bold text-slate-400 uppercase">Balance</Text>
    </View>
    {entries.map((e, i) => {
      const st = ENTRY_STYLE[e.type] || ENTRY_STYLE.rent;
      const plus = cash ? e.credit : e.debit;
      const minus = cash ? e.debit : e.credit;
      return (
        <View key={i} className={`flex-row items-center px-4 py-2.5 ${i ? 'border-t border-slate-50' : ''}`}>
          <Ionicons name={st.icon} size={18} color={st.color} style={{ marginRight: 8 }} />
          <View className="flex-1 mr-1.5">
            <Text className="text-[13px] font-semibold text-slate-800" numberOfLines={2}>{e.title}</Text>
            <Text className="text-[11px] text-slate-400 mt-0.5" numberOfLines={1}>{[dayLabel(e.date), e.ref].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text className="w-[78px] text-right text-[13px] font-bold" style={{ color: plus ? (cash ? GREEN : '#1E293B') : cash ? RED : GREEN }}>
            {plus ? `${cash ? '+' : ''}${money(plus)}` : minus ? `-${money(minus)}` : ''}
          </Text>
          <Text className="w-[78px] text-right text-[13px] font-bold text-slate-600">{money(e.balance)}</Text>
        </View>
      );
    })}
  </Card>
);

// ---------------------------------------------------------------------------
// Signatures drawn with a finger. Saved as SVG path data in a fixed 600 x 240
// box ("M12 40 L13 42 … M…"), so they look the same on any screen and in the
// PDF, and need no image upload.
// ---------------------------------------------------------------------------
export const SIGN_W = 600;
export const SIGN_H = 240;
const INK = '#0F172A';

// `onChange(path)` after every stroke ('' when cleared). `onDrawing(true |
// false)` lets a scrolling parent stop scrolling while the finger is down.
export const SignaturePad = ({ onChange, onDrawing, style, hint = 'Sign here with your finger' }) => {
  const [strokes, setStrokes] = useState([]);
  const [current, setCurrent] = useState('');
  const box = useRef({ w: 1, h: 1 });
  const done = useRef([]);
  const live = useRef('');
  const last = useRef(null);
  const cb = useRef({ onChange, onDrawing });
  cb.current = { onChange, onDrawing };

  const point = (e) => {
    const { locationX, locationY } = e.nativeEvent;
    const x = Math.max(0, Math.min(SIGN_W, (locationX / box.current.w) * SIGN_W));
    const y = Math.max(0, Math.min(SIGN_H, (locationY / box.current.h) * SIGN_H));
    return [x, y];
  };
  const fmt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

  const responder = useMemo(() => {
    const end = () => {
      if (live.current) {
        // A tap still leaves a dot.
        if (!live.current.includes('L') && last.current) live.current += ` L${fmt([last.current[0] + 1, last.current[1]])}`;
        done.current = [...done.current, live.current];
        live.current = '';
        setStrokes(done.current);
        setCurrent('');
        cb.current.onChange?.(done.current.join(' '));
      }
      cb.current.onDrawing?.(false);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        cb.current.onDrawing?.(true);
        last.current = point(e);
        live.current = `M${fmt(last.current)}`;
        setCurrent(live.current);
      },
      onPanResponderMove: (e) => {
        const p = point(e);
        // Skip points closer than 2 units: smaller, smoother paths.
        if (last.current && Math.abs(p[0] - last.current[0]) + Math.abs(p[1] - last.current[1]) < 2) return;
        last.current = p;
        live.current += ` L${fmt(p)}`;
        setCurrent(live.current);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, []);

  const clear = () => {
    done.current = [];
    live.current = '';
    setStrokes([]);
    setCurrent('');
    cb.current.onChange?.('');
  };
  const empty = !strokes.length && !current;

  return (
    <View style={style}>
      <View
        {...responder.panHandlers}
        onLayout={(e) => { box.current = { w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 }; }}
        style={{ width: '100%', aspectRatio: SIGN_W / SIGN_H, borderWidth: 1.5, borderColor: '#CBD5E1', borderStyle: 'dashed', borderRadius: 14, backgroundColor: '#FFFFFF', overflow: 'hidden' }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', left: 18, right: 18, bottom: '24%', borderBottomWidth: 1, borderColor: '#E2E8F0' }} />
        {empty ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="create-outline" size={22} color="#CBD5E1" />
            <Text style={{ color: '#94A3B8', fontSize: 13, marginTop: 4 }}>{hint}</Text>
          </View>
        ) : null}
        <Svg pointerEvents="none" width="100%" height="100%" viewBox={`0 0 ${SIGN_W} ${SIGN_H}`}>
          {[...strokes, current].filter(Boolean).map((d, i) => (
            <Path key={i} d={d} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      </View>
      <View className="flex-row items-center justify-between mt-1.5">
        <Text className="text-[11px] text-slate-400">Drawn signatures are saved with the date and time.</Text>
        <TouchableOpacity onPress={clear} disabled={empty} hitSlop={8}>
          <Text style={{ color: empty ? '#CBD5E1' : RED }} className="text-xs font-bold">Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// A saved signature.
export const SignatureView = ({ value, style }) => (
  <View style={[{ width: '100%', aspectRatio: SIGN_W / SIGN_H, backgroundColor: '#FFFFFF' }, style]}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${SIGN_W} ${SIGN_H}`}>
      <Path d={value} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>
);
