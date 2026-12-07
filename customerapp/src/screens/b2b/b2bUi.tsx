import React from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator, StyleProp, ViewStyle, TextProps } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { ICON_MAP } from '../../constants/lucideIconMap';
import { resolveImageUrl, resolveThumbnailUrl } from '../../api/client';
import type { B2BBusiness, B2BItem, B2BQuoteStatus } from './b2bApi';
import { useDynamicText } from '../../lib/useDynamicTranslation';
import { useStore } from '../../store/useStore';

// Shared look and building blocks for the B2B marketplace screens.

export const B = {
  primary: '#1D4ED8',
  primaryDark: '#1E3A8A',
  primarySoft: '#EFF6FF',
  bg: '#F8FAFC',
  // Behind every B2B page. (bg above stays for small grey surfaces: tags,
  // switches.)
  page: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#94A3B8',
  green: '#16A34A',
  greenSoft: '#DCFCE7',
  amber: '#F59E0B',
  amberSoft: '#FEF3C7',
  red: '#EF4444',
  redSoft: '#FEE2E2',
  // Screen headers: a light blue band with navy title and icons (was a
  // dark blue gradient with white text).
  headerTop: '#DCE6FA',
  headerBottom: '#EEF3FD',
  headerText: '#1E3A8A',
  headerSub: '#475569',
};

// Soft tile colours cycled through category grids, so neighbouring tiles
// are told apart at a glance.
const TILE_COLORS = [
  { bg: '#FCE7F3', fg: '#DB2777' },
  { bg: '#DCFCE7', fg: '#16A34A' },
  { bg: '#FFEDD5', fg: '#EA580C' },
  { bg: '#EDE9FE', fg: '#7C3AED' },
  { bg: '#DBEAFE', fg: '#2563EB' },
  { bg: '#FEF3C7', fg: '#D97706' },
  { bg: '#CCFBF1', fg: '#0D9488' },
  { bg: '#FEE2E2', fg: '#DC2626' },
];
export const tileColor = (index: number) => TILE_COLORS[index % TILE_COLORS.length];

// Admin types an icon name by hand; anything the app has no icon for falls
// back to a neutral grid instead of a question mark.
export const safeIcon = (name: string | null | undefined, fallback = 'LayoutGrid') => (name && ICON_MAP[name] ? name : fallback);

export const inr = (value: number | null | undefined) =>
  value == null ? '' : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// "18:30" -> "6:30 PM"
export const clock = (hhmm: string | null | undefined) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) return '';
  const hours = Number(match[1]);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 === 0 ? 12 : hours % 12}:${match[2]} ${suffix}`;
};

export const hoursRange = (business: Pick<B2BBusiness, 'openingTime' | 'closingTime'>) =>
  business.openingTime && business.closingTime ? `${clock(business.openingTime)} - ${clock(business.closingTime)}` : '';

// The picture that stands for a business in a list: cover, else first photo.
export const businessCover = (business: Partial<B2BBusiness>, width = 600) => {
  const source = business.coverImage || business.images?.[0];
  return source ? resolveThumbnailUrl(source, width, Math.round(width * 0.5)) : null;
};

export const shortDate = (iso: string | null | undefined) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Wording in the app's language
// ---------------------------------------------------------------------------

// The B2B screens were written in English only. Rather than a hand-made
// dictionary for every label, the shared pieces below (headers, buttons,
// chips, section titles, empty states, field labels, dropdowns) pass their
// text through the app's on-demand translation, the same service that
// translates catalogue names. English is shown as written, with no request.
export const useTr = (text: string | null | undefined): string => {
  const language = useStore((state) => state.language);
  const translated = useDynamicText(language === 'en' ? '' : text);
  return language === 'en' ? text || '' : translated || text || '';
};

// <Text> whose (plain text) content follows the app's language.
export const Tx: React.FC<TextProps & { children?: string | null }> = ({ children, ...props }) => (
  <Text {...props}>{useTr(children)}</Text>
);

export const B2BHeader: React.FC<{
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, onBack, right, children }) => {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[B.headerTop, B.headerBottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ui.header, { paddingTop: insets.top + 10 }]}>
      <StatusBar style="dark" />
      <View style={ui.headerRow}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} hitSlop={12} style={{ marginRight: 12 }}>
            <LucideIcon name="ArrowLeft" size={22} color={B.headerText} />
          </TouchableOpacity>
        ) : null}
        <Tx style={ui.headerTitle} numberOfLines={1}>{title}</Tx>
        {right}
      </View>
      {children}
    </LinearGradient>
  );
};

export const HeaderAction: React.FC<{ icon: string; label?: string; onPress: () => void }> = ({ icon, label, onPress }) => (
  <TouchableOpacity onPress={onPress} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 14 }}>
    <LucideIcon name={icon} size={18} color={B.headerText} />
    {label ? <Tx style={{ color: B.headerText, fontWeight: '700', fontSize: 13, marginLeft: 5 }}>{label}</Tx> : null}
  </TouchableOpacity>
);

// ---------------------------------------------------------------------------
// Search field
// ---------------------------------------------------------------------------

export const SearchField: React.FC<{
  value?: string;
  onChangeText?: (text: string) => void;
  onSubmit?: () => void;
  // When set, the field is a button that opens the search screen.
  onPress?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ value, onChangeText, onSubmit, onPress, placeholder: placeholderText = 'Search businesses, products or services...', autoFocus, right, style }) => {
  const placeholder = useTr(placeholderText);
  const body = (
    <View style={[ui.search, style]}>
      <LucideIcon name="Search" size={17} color={B.faint} />
      {onPress ? (
        <Text style={[ui.searchInput, { color: B.faint, paddingVertical: 2 }]} numberOfLines={1}>{placeholder}</Text>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          placeholder={placeholder}
          placeholderTextColor={B.faint}
          returnKeyType="search"
          autoFocus={autoFocus}
          style={ui.searchInput}
        />
      )}
      {!onPress && value ? (
        <TouchableOpacity onPress={() => onChangeText?.('')} hitSlop={10}>
          <LucideIcon name="X" size={15} color={B.faint} />
        </TouchableOpacity>
      ) : null}
      {right}
    </View>
  );
  return onPress ? <TouchableOpacity activeOpacity={0.85} onPress={onPress}>{body}</TouchableOpacity> : body;
};

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

export const Chip: React.FC<{ label: string; active?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }> = ({ label, active, onPress, style }) => (
  <TouchableOpacity
    disabled={!onPress}
    onPress={onPress}
    activeOpacity={0.8}
    style={[ui.chip, active ? ui.chipActive : null, style]}
  >
    <Tx style={[ui.chipText, active ? { color: '#fff' } : null]} numberOfLines={1}>{label}</Tx>
  </TouchableOpacity>
);

export const VerifiedBadge: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <View style={ui.verified}>
    <LucideIcon name="BadgeCheck" size={compact ? 11 : 12} color={B.green} />
    <Tx style={ui.verifiedText}>Verified</Tx>
  </View>
);

export const Rating: React.FC<{ rating: number; reviews: number }> = ({ rating, reviews }) =>
  // A business nobody has reviewed shows no stars at all, rather than "0.0".
  reviews > 0 ? (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <LucideIcon name="Star" size={12} color={B.amber} fill={B.amber} />
      <Text style={{ color: B.text, fontWeight: '700', fontSize: 12, marginLeft: 3 }}>{Number(rating || 0).toFixed(1)}</Text>
      <Text style={{ color: B.muted, fontSize: 12, marginLeft: 3 }}>({reviews} {reviews === 1 ? 'review' : 'reviews'})</Text>
    </View>
  ) : (
    <Text style={{ color: B.faint, fontSize: 12 }}>No reviews yet</Text>
  );

const STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  Pending: { bg: B.amberSoft, fg: '#B45309', label: 'Pending' },
  'Quote Received': { bg: B.greenSoft, fg: '#15803D', label: 'Quote Received' },
  Replied: { bg: B.greenSoft, fg: '#15803D', label: 'Quote Received' },
  Confirmed: { bg: B.primarySoft, fg: B.primary, label: 'Confirmed' },
  Rejected: { bg: B.redSoft, fg: '#B91C1C', label: 'Declined' },
};

export const StatusPill: React.FC<{ status: B2BQuoteStatus | string }> = ({ status }) => {
  const look = STATUS_STYLE[status] || { bg: B.border, fg: B.muted, label: status };
  return (
    <View style={{ backgroundColor: look.bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' }}>
      <Text style={{ color: look.fg, fontWeight: '700', fontSize: 11 }}>{look.label}</Text>
    </View>
  );
};

export const Empty: React.FC<{ icon?: string; title: string; subtitle?: string; action?: React.ReactNode }> = ({ icon = 'Inbox', title, subtitle, action }) => (
  <View style={{ alignItems: 'center', paddingVertical: 56, paddingHorizontal: 32 }}>
    <LucideIcon name={icon} size={38} color="#CBD5E1" />
    <Tx style={{ color: B.text, fontWeight: '700', fontSize: 15, marginTop: 12, textAlign: 'center' }}>{title}</Tx>
    {subtitle ? <Tx style={{ color: B.muted, fontSize: 13, marginTop: 4, textAlign: 'center', lineHeight: 19 }}>{subtitle}</Tx> : null}
    {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
  </View>
);

export const Loading: React.FC = () => (
  <View style={{ paddingVertical: 56, alignItems: 'center' }}>
    <ActivityIndicator color={B.primary} />
  </View>
);

export const PrimaryButton: React.FC<{ label: string; onPress: () => void; loading?: boolean; disabled?: boolean; icon?: string; style?: StyleProp<ViewStyle>; variant?: 'solid' | 'outline' | 'danger' }> = ({ label, onPress, loading, disabled, icon, style, variant = 'solid' }) => {
  const isSolid = variant === 'solid';
  const color = variant === 'danger' ? B.red : B.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        ui.button,
        isSolid ? { backgroundColor: color } : { backgroundColor: '#fff', borderWidth: 1, borderColor: color },
        disabled || loading ? { opacity: 0.6 } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isSolid ? '#fff' : color} />
      ) : (
        <>
          {icon ? <LucideIcon name={icon} size={16} color={isSolid ? '#fff' : color} style={{ marginRight: 7 }} /> : null}
          <Tx style={{ color: isSolid ? '#fff' : color, fontWeight: '700', fontSize: 15 }}>{label}</Tx>
        </>
      )}
    </TouchableOpacity>
  );
};

export const SectionHeader: React.FC<{ title: string; actionLabel?: string; onAction?: () => void }> = ({ title, actionLabel, onAction }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
    <Tx style={{ color: B.text, fontWeight: '800', fontSize: 16 }}>{title}</Tx>
    {actionLabel && onAction ? (
      <TouchableOpacity onPress={onAction} hitSlop={10}>
        <Tx style={{ color: B.primary, fontWeight: '700', fontSize: 13 }}>{actionLabel}</Tx>
      </TouchableOpacity>
    ) : null}
  </View>
);

// ---------------------------------------------------------------------------
// Category tile
// ---------------------------------------------------------------------------

// `image`: the icon admin uploaded for the category or sub-category (admin:
// B2B → Categories / Sub-categories). The whole image is shown, never cropped,
// as large as fits the tile and with no coloured box around it; without one
// the built-in icon sits on a coloured tile of the same size.
const TILE = 64;
export const CategoryTile: React.FC<{ name: string; icon?: string | null; image?: string | null; index: number; width: number | `${number}%`; onPress: () => void }> = ({ name, icon, image, index, width, onPress }) => {
  const color = tileColor(index);
  // 'contain': the image server scales the picture down whole instead of
  // cutting a square out of it.
  const uploaded = image ? resolveThumbnailUrl(image, 256, 256, 'contain') : null;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={{ width, alignItems: 'center', marginBottom: 16 }}>
      {uploaded ? (
        <Image source={{ uri: uploaded }} style={{ width: TILE, height: TILE, borderRadius: 14 }} contentFit="contain" transition={120} recyclingKey={uploaded} />
      ) : (
        <View style={{ width: TILE, height: TILE, borderRadius: 18, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' }}>
          <LucideIcon name={safeIcon(icon)} size={28} color={color.fg} />
        </View>
      )}
      <Tx style={{ color: B.text, fontSize: 11.5, fontWeight: '600', textAlign: 'center', marginTop: 6, paddingHorizontal: 2 }} numberOfLines={2}>{name}</Tx>
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------------------
// Business card (result lists)
// ---------------------------------------------------------------------------

export const BusinessCard: React.FC<{
  business: B2BBusiness;
  onPress: () => void;
  onToggleSave?: () => void;
}> = ({ business, onPress, onToggleSave }) => {
  const cover = businessCover(business);
  const logo = business.logo ? resolveThumbnailUrl(business.logo, 120) : null;
  const hours = hoursRange(business);
  const line = [business.mainCategory || business.category, business.subCategory && business.subCategory !== business.mainCategory ? business.subCategory : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={ui.card}>
      <View>
        {cover ? (
          <Image source={{ uri: cover }} style={ui.cardCover} contentFit="cover" recyclingKey={business.id} transition={150} />
        ) : (
          <View style={[ui.cardCover, { backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
            <LucideIcon name="Building2" size={30} color="#93C5FD" />
          </View>
        )}
        {business.isSponsored ? (
          <View style={ui.featured}><Text style={ui.featuredText}>Featured</Text></View>
        ) : null}
        {onToggleSave ? (
          <TouchableOpacity onPress={onToggleSave} hitSlop={10} style={ui.heart}>
            <LucideIcon name="Heart" size={16} color={business.isSaved ? B.red : B.muted} fill={business.isSaved ? B.red : 'none'} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', padding: 12 }}>
        <View style={ui.logo}>
          {logo ? (
            <Image source={{ uri: logo }} style={{ width: 46, height: 46, borderRadius: 10 }} contentFit="cover" />
          ) : (
            <Text style={{ color: B.primary, fontWeight: '800', fontSize: 18 }}>{(business.name || '?').trim().charAt(0).toUpperCase()}</Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, flexShrink: 1 }} numberOfLines={1}>{business.name}</Text>
            {business.isVerified ? <View style={{ marginLeft: 6 }}><VerifiedBadge compact /></View> : null}
            <View style={{ flex: 1 }} />
            <LucideIcon name="ChevronRight" size={16} color={B.faint} />
          </View>
          {line ? <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{line}</Text> : null}
          <View style={{ marginTop: 4 }}><Rating rating={business.rating} reviews={business.reviews} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <LucideIcon name="MapPin" size={12} color={B.faint} />
            <Text style={{ color: B.muted, fontSize: 12, marginLeft: 4, flex: 1 }} numberOfLines={1}>
              {business.location}{business.distanceKm != null ? ` · ${business.distanceKm} km` : ''}
            </Text>
          </View>
          {business.isOpenNow != null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <LucideIcon name="Clock" size={12} color={business.isOpenNow ? B.green : B.red} />
              <Text style={{ color: business.isOpenNow ? B.green : B.red, fontWeight: '700', fontSize: 12, marginLeft: 4 }}>
                {business.isOpenNow ? 'Open Now' : 'Closed'}
              </Text>
              {hours ? <Text style={{ color: B.muted, fontSize: 12, marginLeft: 6 }}>{hours}</Text> : null}
            </View>
          ) : null}
        </View>
      </View>

      {business.tags && business.tags.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12 }}>
          {business.tags.slice(0, 3).map((tag) => (
            <View key={tag} style={ui.tag}><Text style={ui.tagText} numberOfLines={1}>{tag}</Text></View>
          ))}
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------------------
// Product / service cards
// ---------------------------------------------------------------------------

const itemPrice = (item: B2BItem) => (item.price != null ? inr(item.price) : 'Price on request');
const itemMoq = (item: B2BItem) => (item.moq != null ? `MOQ: ${item.moq}${item.moqUnit ? ` ${item.moqUnit}` : ''}` : '');
const itemImage = (item: B2BItem, width: number) => (item.images?.[0] ? resolveThumbnailUrl(item.images[0], width) : null);

const ItemPhoto: React.FC<{ item: B2BItem; size: number; style?: any }> = ({ item, size, style }) => {
  const uri = itemImage(item, size * 2);
  return uri ? (
    <Image source={{ uri }} style={style} contentFit="cover" recyclingKey={item.id} transition={150} />
  ) : (
    <View style={[style, { backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
      <LucideIcon name={item.type === 'service' ? 'Wrench' : 'Package'} size={Math.round(size * 0.32)} color="#93C5FD" />
    </View>
  );
};

// The "+" never adds to a cart — there is none. It starts a quote request
// for this item with the business that lists it.
const AddButton: React.FC<{ onPress: () => void; size?: number }> = ({ onPress, size = 30 }) => (
  <TouchableOpacity onPress={onPress} hitSlop={8} accessibilityLabel="Request a quote" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: B.primary, alignItems: 'center', justifyContent: 'center' }}>
    <LucideIcon name="Plus" size={Math.round(size * 0.55)} color="#fff" />
  </TouchableOpacity>
);

export const ItemRow: React.FC<{ item: B2BItem; onPress?: () => void; onAdd?: () => void; showBusiness?: boolean; trailing?: React.ReactNode }> = ({ item, onPress, onAdd, showBusiness, trailing }) => (
  <TouchableOpacity activeOpacity={onPress ? 0.9 : 1} disabled={!onPress} onPress={onPress} style={[ui.card, { flexDirection: 'row', padding: 10, alignItems: 'center' }]}>
    <ItemPhoto item={item} size={84} style={{ width: 84, height: 84, borderRadius: 12 }} />
    <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
      <Text style={{ color: B.text, fontWeight: '700', fontSize: 14.5 }} numberOfLines={1}>{item.name}</Text>
      {item.description ? <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{item.description}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 5 }}>
        <Text style={{ color: B.text, fontWeight: '800', fontSize: 15 }}>{itemPrice(item)}</Text>
        {item.price != null && item.unit ? <Text style={{ color: B.muted, fontSize: 12 }}> / {item.unit}</Text> : null}
      </View>
      {itemMoq(item) ? <Text style={{ color: B.muted, fontSize: 11.5, marginTop: 2 }}>{itemMoq(item)}</Text> : null}
      {item.tag ? <View style={[ui.itemTag, { marginTop: 5 }]}><Text style={ui.itemTagText} numberOfLines={1}>{item.tag}</Text></View> : null}
      {showBusiness && item.business ? <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }} numberOfLines={1}>{item.business.name}</Text> : null}
    </View>
    {trailing ?? (onAdd ? <View style={{ marginLeft: 8 }}><AddButton onPress={onAdd} /></View> : null)}
  </TouchableOpacity>
);

export const ItemGridCard: React.FC<{ item: B2BItem; width: number; onPress?: () => void; onAdd?: () => void }> = ({ item, width, onPress, onAdd }) => (
  <TouchableOpacity activeOpacity={onPress ? 0.9 : 1} disabled={!onPress} onPress={onPress} style={[ui.card, { width, padding: 0, overflow: 'hidden' }]}>
    <ItemPhoto item={item} size={width} style={{ width, height: Math.round(width * 0.72) }} />
    <View style={{ padding: 10 }}>
      <Text style={{ color: B.text, fontWeight: '700', fontSize: 13.5 }} numberOfLines={1}>{item.name}</Text>
      <Text style={{ color: B.muted, fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>{item.description || item.business?.name || ' '}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1}>
            <Text style={{ color: B.text, fontWeight: '800', fontSize: 14 }}>{itemPrice(item)}</Text>
            {item.price != null && item.unit ? <Text style={{ color: B.muted, fontSize: 11.5 }}> / {item.unit}</Text> : null}
          </Text>
          {itemMoq(item) ? <Text style={{ color: B.muted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>{itemMoq(item)}</Text> : null}
          {item.tag ? <View style={[ui.itemTag, { marginTop: 4 }]}><Text style={ui.itemTagText} numberOfLines={1}>{item.tag}</Text></View> : null}
        </View>
        {onAdd ? <AddButton onPress={onAdd} size={28} /> : null}
      </View>
    </View>
  </TouchableOpacity>
);

// A full-size remote image (profile cover, photo grid).
export const fullImage = (url: string | null | undefined) => resolveImageUrl(url) || undefined;

export const ui = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  headerTitle: { color: B.headerText, fontWeight: '800', fontSize: 18, flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: B.border,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 13.5, color: B.text, padding: 0 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: B.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: B.primary, borderColor: B.primary },
  chipText: { color: B.text, fontWeight: '600', fontSize: 12.5 },
  verified: { flexDirection: 'row', alignItems: 'center', backgroundColor: B.greenSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  verifiedText: { color: '#15803D', fontWeight: '700', fontSize: 10.5, marginLeft: 3 },
  button: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', paddingHorizontal: 18 },
  card: {
    backgroundColor: B.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: B.border,
    marginBottom: 12,
    overflow: 'hidden',
  },
  cardCover: { width: '100%', height: 120 },
  featured: { position: 'absolute', top: 8, left: 8, backgroundColor: B.amber, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  featuredText: { color: '#fff', fontWeight: '800', fontSize: 10.5 },
  heart: {
    position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },
  logo: {
    width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: B.border,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  tag: { backgroundColor: B.bg, borderWidth: 1, borderColor: B.border, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, marginRight: 6, marginTop: 4 },
  tagText: { color: B.muted, fontSize: 11.5, fontWeight: '600' },
  itemTag: { backgroundColor: B.greenSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, alignSelf: 'flex-start' },
  itemTagText: { color: '#15803D', fontSize: 10.5, fontWeight: '700' },
  label: { color: B.muted, fontSize: 12.5, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: B.border, borderRadius: 10, backgroundColor: '#fff',
    paddingHorizontal: 12, height: 44, color: B.text, fontSize: 14,
  },
});
