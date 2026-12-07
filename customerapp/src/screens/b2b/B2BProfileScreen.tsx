import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform,
  Alert, Linking, Share, useWindowDimensions, FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import apiClient, { resolveImageUrl, resolveThumbnailUrl } from '../../api/client';
import { b2bApi, B2BBusinessDetail, B2BItem, b2bErrorMessage, offersLabel, offersProducts, offersServices } from './b2bApi';
import { B, VerifiedBadge, Rating, ItemRow, PrimaryButton, Loading, Empty, hoursRange, shortDate, ui } from './b2bUi';
import { rememberBusiness } from './b2bRecent';

type Tab = 'overview' | 'items' | 'reviews' | 'photos';
const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'items', label: 'Products & Services' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'photos', label: 'Photos' },
];

// An icon for a highlight the owner typed, chosen from its wording.
const highlightIcon = (text: string) => {
  const t = text.toLowerCase();
  if (t.includes('verif') || t.includes('trust') || t.includes('certif')) return 'ShieldCheck';
  if (t.includes('bulk') || t.includes('wholesale')) return 'Boxes';
  if (t.includes('custom')) return 'Settings';
  if (t.includes('deliver') || t.includes('ship') || t.includes('supply')) return 'Truck';
  if (t.includes('pric') || t.includes('cost') || t.includes('afford')) return 'Tag';
  if (t.includes('quality') || t.includes('assur')) return 'Award';
  if (t.includes('support') || t.includes('24')) return 'Headphones';
  if (t.includes('experience') || t.includes('year')) return 'Briefcase';
  return 'Check';
};

const digitsOnly = (value: string) => value.replace(/[^0-9]/g, '');

// How often an open chat checks for new messages.
const CHAT_REFRESH_MS = 6000;

export default function B2BProfileScreen({ navigation, route }: any) {
  // Older callers pass the whole business; newer ones pass just its id.
  const id: string | undefined = route.params?.id ?? route.params?.business?.id;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [business, setBusiness] = useState<B2BBusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [photo, setPhoto] = useState<string | null>(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const chatListRef = useRef<FlatList<any>>(null);

  const load = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    try {
      const loaded = await b2bApi.business(String(id));
      setBusiness(loaded);
      setNotFound(false);
      // Feeds "Recent Businesses" on My B2B; an owner's own listing is not
      // something they "recently discovered".
      if (!loaded.isOwner) rememberBusiness(loaded);
    } catch (error: any) {
      if (error?.response?.status === 404) setNotFound(true);
      console.warn('Failed to load B2B business:', error?.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Reloaded on return (e.g. from the quote form or the owner's edit screen).
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Counted once per visit; the server ignores the owner's own views.
  useEffect(() => {
    if (id) b2bApi.recordView(String(id));
  }, [id]);

  // While the chat is open it is reloaded every few seconds, so the
  // business's reply shows up without closing and reopening it.
  useEffect(() => {
    if (!chatOpen || !id) return;
    let cancelled = false;
    const loadChat = () =>
      b2bApi.chatWithBusiness(String(id))
        .then((rows) => { if (!cancelled) { setChatMessages(rows); setChatError(false); } })
        .catch(() => { if (!cancelled) setChatError(true); });
    loadChat();
    const timer = setInterval(loadChat, CHAT_REFRESH_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [chatOpen, id]);

  if (loading) {
    return <View style={{ flex: 1, backgroundColor: B.page, paddingTop: insets.top + 40 }}><Loading /></View>;
  }
  if (notFound || !business) {
    return (
      <View style={{ flex: 1, backgroundColor: B.page, paddingTop: insets.top + 40 }}>
        <Empty icon="AlertCircle" title="Business not found" subtitle="It may have been removed, or is not approved yet." action={<PrimaryButton label="Go Back" onPress={() => navigation.goBack()} />} />
      </View>
    );
  }

  const b = business;
  const cover = b.coverImage || b.images?.[0];
  const logo = b.logo ? resolveThumbnailUrl(b.logo, 160) : null;
  const hours = hoursRange(b);
  const categoryLine = [b.mainCategory || b.category, b.subCategory && b.subCategory !== b.mainCategory ? b.subCategory : null].filter(Boolean).join(' · ');
  // What it offers (as worked out by the server for an older listing).
  const offers = b.offersResolved || b.offers || null;
  const productItems = b.items.filter((i) => i.type !== 'service');
  const serviceItems = b.items.filter((i) => i.type === 'service');
  const itemsTabLabel = offersLabel(offers) || 'Products & Services';
  const photos = (b.images || []).filter(Boolean);

  const toggleSave = async () => {
    const next = !b.isSaved;
    setBusiness({ ...b, isSaved: next });
    try {
      await b2bApi.toggleSave(b.id, next);
    } catch (error) {
      setBusiness({ ...b, isSaved: !next });
      Alert.alert('Could not update', b2bErrorMessage(error));
    }
  };

  const share = () => {
    const parts = [`${b.name} on Needs2U B2B`, b.location, b.phone ? `Phone: ${b.phone}` : null, b.locationLink || null].filter(Boolean);
    Share.share({ message: parts.join('\n') }).catch(() => undefined);
  };

  const call = () => {
    const numbers = [b.phone, b.altPhone].filter(Boolean) as string[];
    if (numbers.length === 0) {
      Alert.alert('No phone number', 'This business has not provided a phone number.');
      return;
    }
    const dial = (number: string) => Linking.openURL(`tel:${number}`).catch(() => Alert.alert('Could not start the call'));
    if (numbers.length === 1) dial(numbers[0]);
    else Alert.alert('Call', 'Choose a number', [...numbers.map((n) => ({ text: n, onPress: () => dial(n) })), { text: 'Cancel', style: 'cancel' as const }]);
  };

  const whatsApp = () => {
    const number = b.whatsapp || b.phone || b.altPhone;
    if (!number) {
      Alert.alert('No WhatsApp number', 'This business has not provided a number.');
      return;
    }
    const digits = digitsOnly(number);
    // A bare 10-digit number is an Indian mobile without its country code.
    const full = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(`Hi ${b.name}, I found your business on Needs2U and would like to connect.`);
    Linking.openURL(`whatsapp://send?phone=${full}&text=${text}`).catch(() =>
      Linking.openURL(`https://wa.me/${full}?text=${text}`).catch(() => Alert.alert('WhatsApp is not available on this device'))
    );
  };

  const directions = () => {
    const url = b.locationLink || (b.lat != null && b.lng != null
      ? `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.location}`)}`);
    Linking.openURL(url).catch(() => Alert.alert('Could not open maps'));
  };

  const requestQuote = (item?: B2BItem) =>
    navigation.navigate('B2BRequestQuote', { businessId: b.id, businessName: b.name, item });

  const sendChat = async () => {
    const text = chatInput.trim();
    // A second tap while the first is still on its way sent the message twice.
    if (!text || sendingChat) return;
    setSendingChat(true);
    try {
      const sent = await b2bApi.sendToBusiness(b.id, text);
      setChatMessages((rows) => (rows.some((row) => row.id === sent.id) ? rows : [...rows, sent]));
      setChatInput('');
    } catch (error) {
      Alert.alert('Message not sent', b2bErrorMessage(error));
    } finally {
      setSendingChat(false);
    }
  };

  const openReview = () => {
    setReviewRating(b.myReview?.rating || 5);
    setReviewComment(b.myReview?.comment || '');
    setReviewOpen(true);
  };

  const saveReview = async () => {
    setSavingReview(true);
    try {
      await b2bApi.saveReview(b.id, reviewRating, reviewComment.trim());
      setReviewOpen(false);
      await load();
    } catch (error) {
      Alert.alert('Could not save review', b2bErrorMessage(error));
    } finally {
      setSavingReview(false);
    }
  };

  const action = (icon: string, label: string, color: string, onPress: () => void) => (
    <TouchableOpacity key={label} onPress={onPress} activeOpacity={0.85} style={{ flex: 1, borderWidth: 1, borderColor: B.border, borderRadius: 12, paddingVertical: 10, alignItems: 'center', backgroundColor: '#fff' }}>
      <LucideIcon name={icon} size={19} color={color} />
      <Text style={{ color, fontWeight: '700', fontSize: 12.5, marginTop: 4 }}>{label}</Text>
    </TouchableOpacity>
  );

  const photoSize = Math.floor((width - 32 - 16) / 3);

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <ScrollView showsVerticalScrollIndicator={false} stickyHeaderIndices={[2]} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* 0: cover */}
        <View>
          {cover ? (
            <Image source={{ uri: resolveThumbnailUrl(cover, 900, 520) || undefined }} style={{ width: '100%', height: 200 }} contentFit="cover" transition={150} />
          ) : (
            <View style={{ width: '100%', height: 200, backgroundColor: B.headerTop, alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name="Building2" size={54} color="rgba(30,58,138,0.35)" />
            </View>
          )}
          <View style={{ position: 'absolute', top: insets.top + 8, left: 14, right: 14, flexDirection: 'row' }}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name="ArrowLeft" size={19} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={toggleSave} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
              <LucideIcon name="Heart" size={18} color={b.isSaved ? '#FB7185' : '#fff'} fill={b.isSaved ? '#FB7185' : 'none'} />
            </TouchableOpacity>
            <TouchableOpacity onPress={share} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name="Share2" size={17} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 1: identity + actions */}
        <View style={{ backgroundColor: '#fff', marginTop: -18, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={[ui.logo, { width: 64, height: 64, borderRadius: 14 }]}>
              {logo ? (
                <Image source={{ uri: logo }} style={{ width: 62, height: 62, borderRadius: 13 }} contentFit="cover" />
              ) : (
                <Text style={{ color: B.primary, fontWeight: '800', fontSize: 24 }}>{(b.name || '?').trim().charAt(0).toUpperCase()}</Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
              {b.isVerified ? <View style={{ alignSelf: 'flex-start', marginBottom: 4 }}><VerifiedBadge /></View> : null}
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 18 }}>{b.name}</Text>
              {categoryLine ? <Text style={{ color: B.muted, fontSize: 12.5, marginTop: 2 }}>{categoryLine}</Text> : null}
              {offers ? (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                  {offersProducts(offers) ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: B.primarySoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <LucideIcon name="Package" size={12} color={B.primary} />
                      <Text style={{ color: B.primary, fontWeight: '700', fontSize: 11.5, marginLeft: 4 }}>Products</Text>
                    </View>
                  ) : null}
                  {offersServices(offers) ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ECFDF5', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <LucideIcon name="Wrench" size={12} color={B.green} />
                      <Text style={{ color: B.green, fontWeight: '700', fontSize: 11.5, marginLeft: 4 }}>Services</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <View style={{ marginTop: 5 }}><Rating rating={b.rating} reviews={b.reviews} /></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
                <LucideIcon name="MapPin" size={12} color={B.faint} />
                <Text style={{ color: B.muted, fontSize: 12.5, marginLeft: 4, flex: 1 }} numberOfLines={2}>{b.location}</Text>
              </View>
              {b.isOpenNow != null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
                  <LucideIcon name="Clock" size={12} color={b.isOpenNow ? B.green : B.red} />
                  <Text style={{ color: b.isOpenNow ? B.green : B.red, fontWeight: '700', fontSize: 12.5, marginLeft: 4 }}>{b.isOpenNow ? 'Open Now' : 'Closed'}</Text>
                  {hours ? <Text style={{ color: B.muted, fontSize: 12.5, marginLeft: 6 }}>{hours}</Text> : null}
                </View>
              ) : null}
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {action('Phone', 'Call', B.primary, call)}
            {action('MessageCircle', 'WhatsApp', B.green, whatsApp)}
            {action('MessageSquare', 'Chat', B.primary, () => setChatOpen(true))}
          </View>

          {b.isOwner ? (
            <>
              <PrimaryButton label="Manage this business" icon="Settings" variant="outline" style={{ marginTop: 12 }} onPress={() => navigation.navigate('B2BDashboard')} />
              {b.listedForBuyers === false && b.isVerified ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Subscriptions', { businessId: b.id })}
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', borderRadius: 12, padding: 12, marginTop: 10 }}
                >
                  <LucideIcon name="EyeOff" size={16} color={B.amber} />
                  <Text style={{ color: B.text, fontSize: 13, marginLeft: 8, flex: 1 }}>Buyers cannot see this business until it has a package.</Text>
                  <LucideIcon name="ChevronRight" size={16} color={B.muted} />
                </TouchableOpacity>
              ) : null}
            </>
          ) : (
            <PrimaryButton label="Request Quote" style={{ marginTop: 12 }} onPress={() => requestQuote()} />
          )}
        </View>

        {/* 2: tabs (sticky) */}
        <View style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: B.border }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8 }}>
            {TABS.map((entry) => {
              const active = tab === entry.key;
              return (
                <TouchableOpacity key={entry.key} onPress={() => setTab(entry.key)} style={{ paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: active ? B.primary : 'transparent' }}>
                  <Text style={{ color: active ? B.primary : B.muted, fontWeight: '700', fontSize: 13.5 }}>{entry.key === 'items' ? itemsTabLabel : entry.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* 3: tab content */}
        <View style={{ padding: 16 }}>
          {tab === 'overview' ? (
            <>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15.5, marginBottom: 6 }}>About Business</Text>
              <Text style={{ color: B.muted, fontSize: 13.5, lineHeight: 20 }}>{b.description?.trim() || 'This business has not added a description yet.'}</Text>

              {b.highlights && b.highlights.length > 0 ? (
                <>
                  <Text style={{ color: B.text, fontWeight: '800', fontSize: 15.5, marginTop: 20, marginBottom: 12 }}>Key Highlights</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {b.highlights.map((text) => (
                      <View key={text} style={{ width: '25%', alignItems: 'center', marginBottom: 14, paddingHorizontal: 2 }}>
                        <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                          <LucideIcon name={highlightIcon(text)} size={20} color={B.primary} />
                        </View>
                        <Text style={{ color: B.text, fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 5 }} numberOfLines={2}>{text}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15.5, marginTop: 14, marginBottom: 8 }}>Details</Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, paddingHorizontal: 14 }}>
                {([
                  offers ? ['Layers', 'Offers', offersLabel(offers), undefined] : null,
                  b.businessType ? ['Briefcase', 'Business type', b.businessType, undefined] : null,
                  offersProducts(offers) && b.brands?.length ? ['Tag', 'Brands', b.brands.join(', '), undefined] : null,
                  offersProducts(offers) && b.supplyRange ? ['Truck', 'Supplies to', b.supplyRange, undefined] : null,
                  offersServices(offers) && b.serviceModes?.length ? ['MapPinned', 'Service at', b.serviceModes.join(', '), undefined] : null,
                  offersServices(offers) && b.serviceAreas ? ['Map', 'Areas served', b.serviceAreas, undefined] : null,
                  offersServices(offers) && b.experienceYears ? ['Award', 'Experience', `${b.experienceYears} year${b.experienceYears === 1 ? '' : 's'}`, undefined] : null,
                  hours ? ['Clock', 'Hours', hours, undefined] : null,
                  b.phone ? ['Phone', 'Phone', b.phone, call] : null,
                  b.email ? ['Mail', 'Email', b.email, () => Linking.openURL(`mailto:${b.email}`).catch(() => undefined)] : null,
                  ['MapPin', 'Address', b.location, directions],
                  b.brochure ? ['FileText', 'Brochure', 'View brochure', () => Linking.openURL(resolveImageUrl(b.brochure) || '').catch(() => Alert.alert('Could not open the brochure'))] : null,
                ].filter(Boolean) as [string, string, string, (() => void) | undefined][]).map(([icon, label, value, onPress], index) => (
                  <TouchableOpacity key={label} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: B.border }}>
                    <LucideIcon name={icon} size={16} color={B.muted} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ color: B.faint, fontSize: 11.5 }}>{label}</Text>
                      <Text style={{ color: onPress ? B.primary : B.text, fontSize: 13.5, fontWeight: '600', marginTop: 1 }}>{value}</Text>
                    </View>
                    {onPress ? <LucideIcon name="ChevronRight" size={16} color={B.faint} /> : null}
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          {tab === 'items' ? (
            b.items.length === 0 ? (
              <Empty icon="Package" title="Nothing listed yet" subtitle="You can still tell this business what you need." action={b.isOwner ? undefined : <PrimaryButton label="Request Quote" onPress={() => requestQuote()} />} />
            ) : (
              <>
                {productItems.length && serviceItems.length ? (
                  // Both kinds: products first, then services, each headed.
                  ([['Products', productItems], ['Services', serviceItems]] as [string, B2BItem[]][]).map(([title, list]) => (
                    <View key={title} style={{ marginBottom: 6 }}>
                      <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginBottom: 8 }}>{`${title} (${list.length})`}</Text>
                      {list.slice(0, 4).map((item) => (
                        <ItemRow key={item.id} item={item} onAdd={b.isOwner ? undefined : () => requestQuote(item)} />
                      ))}
                    </View>
                  ))
                ) : b.items.slice(0, 8).map((item) => (
                  <ItemRow key={item.id} item={item} onAdd={b.isOwner ? undefined : () => requestQuote(item)} />
                ))}
                {b.items.length > (productItems.length && serviceItems.length ? Math.min(4, productItems.length) + Math.min(4, serviceItems.length) : 8) ? (
                  <PrimaryButton label={`View all ${b.items.length}`} variant="outline" onPress={() => navigation.navigate('B2BItems', { businessId: b.id, businessName: b.name })} />
                ) : null}
              </>
            )
          ) : null}

          {tab === 'reviews' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 14, marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: B.text, fontWeight: '800', fontSize: 26 }}>{b.reviews > 0 ? Number(b.rating).toFixed(1) : '—'}</Text>
                  <Text style={{ color: B.muted, fontSize: 12.5 }}>{b.reviews} {b.reviews === 1 ? 'review' : 'reviews'}</Text>
                </View>
                {b.isOwner ? null : (
                  <PrimaryButton label={b.myReview ? 'Edit your review' : 'Write a review'} variant="outline" style={{ height: 40 }} onPress={openReview} />
                )}
              </View>
              {b.reviewList.length === 0 ? (
                <Empty icon="Star" title="No reviews yet" subtitle={b.isOwner ? 'Reviews from buyers will appear here.' : 'Be the first to review this business.'} />
              ) : (
                b.reviewList.map((review) => (
                  <View key={review.id} style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={{ flex: 1, color: B.text, fontWeight: '700', fontSize: 13.5 }} numberOfLines={1}>{review.user?.name || 'Buyer'}</Text>
                      <Text style={{ color: B.faint, fontSize: 11.5 }}>{shortDate(review.updatedAt || review.createdAt)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', marginTop: 4 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <LucideIcon key={star} name="Star" size={13} color={B.amber} fill={star <= review.rating ? B.amber : 'none'} />
                      ))}
                    </View>
                    {review.comment ? <Text style={{ color: B.muted, fontSize: 13, lineHeight: 19, marginTop: 6 }}>{review.comment}</Text> : null}
                  </View>
                ))
              )}
            </>
          ) : null}

          {tab === 'photos' ? (
            photos.length === 0 ? (
              <Empty icon="Images" title="No photos yet" />
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {photos.map((uri, index) => (
                  <TouchableOpacity key={`${uri}-${index}`} activeOpacity={0.9} onPress={() => setPhoto(uri)}>
                    <Image source={{ uri: resolveThumbnailUrl(uri, 300) || undefined }} style={{ width: photoSize, height: photoSize, borderRadius: 10 }} contentFit="cover" transition={150} />
                  </TouchableOpacity>
                ))}
              </View>
            )
          ) : null}
        </View>
      </ScrollView>

      {/* Full-size photo */}
      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setPhoto(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          {photo ? <Image source={{ uri: resolveImageUrl(photo) || undefined }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
          <View style={{ position: 'absolute', top: insets.top + 12, right: 16 }}>
            <LucideIcon name="X" size={26} color="#fff" />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Review */}
      <Modal visible={reviewOpen} transparent animationType="slide" onRequestClose={() => setReviewOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: insets.bottom + 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
              <Text style={{ flex: 1, color: B.text, fontWeight: '800', fontSize: 16 }}>Rate {b.name}</Text>
              <TouchableOpacity onPress={() => setReviewOpen(false)} hitSlop={10}><LucideIcon name="X" size={20} color={B.muted} /></TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 14 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)} hitSlop={6} style={{ paddingHorizontal: 5 }}>
                  <LucideIcon name="Star" size={34} color={B.amber} fill={star <= reviewRating ? B.amber : 'none'} />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share your experience (optional)"
              placeholderTextColor={B.faint}
              multiline
              textAlignVertical="top"
              style={[ui.input, { height: 100, paddingTop: 10, marginBottom: 14 }]}
            />
            <PrimaryButton label="Submit Review" onPress={saveReview} loading={savingReview} />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Chat with the business */}
      <Modal visible={chatOpen} animationType="slide" onRequestClose={() => setChatOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: B.page }}>
          <View style={{ backgroundColor: B.primary, paddingTop: insets.top + 10, paddingBottom: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setChatOpen(false)} hitSlop={12} style={{ marginRight: 12 }}>
              <LucideIcon name="ArrowLeft" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16, flex: 1 }} numberOfLines={1}>{b.name}</Text>
          </View>
          <FlatList
            ref={chatListRef}
            data={chatMessages}
            keyExtractor={(item, index) => String(item.id || index)}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <Empty
                icon="MessageSquare"
                title={chatError ? 'Could not load messages' : 'No messages yet'}
                subtitle={chatError ? 'Check your connection and try again.' : `Send ${b.name} a message to start the conversation.`}
              />
            }
            renderItem={({ item }) => (
              <View style={{ alignSelf: item.isUser ? 'flex-end' : 'flex-start', backgroundColor: item.isUser ? B.primary : '#fff', borderWidth: item.isUser ? 0 : 1, borderColor: B.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8, maxWidth: '82%' }}>
                <Text style={{ color: item.isUser ? '#fff' : B.text, fontSize: 14, lineHeight: 19 }}>{item.text}</Text>
              </View>
            )}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 10, paddingBottom: insets.bottom + 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: B.border }}>
            <TextInput value={chatInput} onChangeText={setChatInput} placeholder="Type a message..." placeholderTextColor={B.faint} style={[ui.input, { flex: 1 }]} />
            <TouchableOpacity onPress={sendChat} disabled={sendingChat} accessibilityLabel="Send message" style={{ opacity: sendingChat ? 0.6 : 1, width: 44, height: 44, borderRadius: 22, backgroundColor: B.primary, alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
              <LucideIcon name="Send" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
