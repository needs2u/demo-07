import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { resolveThumbnailUrl, uploadImage } from '../../api/client';
import { b2bApi, B2BBusinessDetail, B2BItem, b2bErrorMessage } from './b2bApi';
import { B, B2BHeader, PrimaryButton, Rating, ui } from './b2bUi';
import { B2BSelect, FieldLabel } from './B2BSelect';
import { B2BDatePicker, formatPickedDate } from './B2BDatePicker';

type RequestType = 'Product' | 'Service' | 'Bulk Requirement';
const REQUEST_TYPES: RequestType[] = ['Product', 'Service', 'Bulk Requirement'];

const UNITS = ['Pieces', 'Boxes', 'Kg', 'Meters', 'Litres', 'Units', 'Sets', 'Hours', 'Days', 'Months'];
const BUDGETS = ['Below ₹10,000', '₹10,000 - ₹50,000', '₹50,000 - ₹1,00,000', '₹1,00,000 - ₹5,00,000', 'Above ₹5,00,000', 'Not sure yet'];
const OTHER = 'Other (type below)';

// 10 MB, the limit the form states.
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

// The quote request form. It is sent to the business's owner, who replies
// with a price; nothing is bought or paid for here.
export default function B2BRequestQuoteScreen({ navigation, route }: any) {
  const { businessId, businessName } = route.params || {};
  const presetItem: B2BItem | undefined = route.params?.item;
  const insets = useSafeAreaInsets();

  const [business, setBusiness] = useState<B2BBusinessDetail | null>(null);
  const [requestType, setRequestType] = useState<RequestType>(presetItem?.type === 'service' ? 'Service' : 'Product');
  const [itemChoice, setItemChoice] = useState<string>(presetItem?.name || '');
  const [customItem, setCustomItem] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState(UNITS[0]);
  const [deliveryDate, setDeliveryDate] = useState<Date | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<{ uri: string; name: string } | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!businessId) return;
    b2bApi.business(businessId).then(setBusiness).catch((error) => console.warn('Failed to load business:', error));
  }, [businessId]);

  const isBulk = requestType === 'Bulk Requirement';
  // What this business lists under the chosen type, plus a way to ask for
  // something it has not listed.
  const itemOptions = useMemo(() => {
    const wanted = requestType === 'Service' ? 'service' : 'product';
    const names = (business?.items || []).filter((item) => item.type === wanted).map((item) => item.name);
    // The item the buyer tapped "+" on is offered straight away, before the
    // business's full list has loaded.
    if (presetItem && presetItem.type === wanted && !names.includes(presetItem.name)) names.unshift(presetItem.name);
    return [...names, OTHER];
  }, [business, requestType, presetItem]);

  const chooseType = (type: RequestType) => {
    setRequestType(type);
    // The picked item belongs to the previous type's list.
    if (type !== requestType) setItemChoice('');
  };

  // A business with nothing listed has no list to pick from, so the buyer
  // types what they need.
  const typingItem = isBulk || itemChoice === OTHER || itemOptions.length === 1;
  const itemName = (typingItem ? customItem : itemChoice).trim();
  const pickedItem = !typingItem
    ? (business?.items || []).find((item) => item.name === itemChoice) || (presetItem?.name === itemChoice ? presetItem : undefined)
    : undefined;

  // Start the quantity in the unit the business sells the picked item in
  // ("bag", "trip"), so asking for 50 is not sent as 50 pieces.
  const listedUnit = (pickedItem?.moqUnit || pickedItem?.unit || '').trim();
  const itemUnit = UNITS.find((u) => u.toLowerCase() === listedUnit.toLowerCase()) || listedUnit;
  useEffect(() => {
    if (itemUnit) setUnit(itemUnit);
  }, [itemUnit]);
  const unitOptions = itemUnit && !UNITS.includes(itemUnit) ? [itemUnit, ...UNITS] : UNITS;

  const pickAttachment = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size != null && file.size > MAX_ATTACHMENT_BYTES) {
        Alert.alert('File too large', 'Please choose a file under 10 MB.');
        return;
      }
      setAttachment({ uri: file.uri, name: file.name });
    } catch (error) {
      console.warn('Error picking attachment:', error);
    }
  };

  const submit = async () => {
    if (!itemName) {
      Alert.alert('Missing details', isBulk ? 'Please describe what you need.' : `Please choose or enter a ${requestType.toLowerCase()}.`);
      return;
    }
    const qty = Number(quantity);
    if (!quantity.trim() || !Number.isFinite(qty) || qty <= 0) {
      Alert.alert('Missing details', 'Please enter the quantity you need.');
      return;
    }
    if (!deliveryDate) {
      Alert.alert('Missing details', 'Please choose an expected delivery date.');
      return;
    }
    setSending(true);
    try {
      // A failed upload stops the request rather than sending it without
      // the file the buyer meant to include.
      const attachmentUrl = attachment ? await uploadImage(attachment.uri) : undefined;
      await b2bApi.requestQuote(businessId, {
        requestType,
        itemId: pickedItem?.id,
        itemName,
        quantity: qty,
        unit,
        deliveryDate: formatPickedDate(deliveryDate),
        // The same day as a date the server can sort and compare.
        deliveryDateIso: deliveryDate.toISOString(),
        budgetRange: budget,
        message: notes.trim(),
        attachment: attachmentUrl,
      });
      Alert.alert(
        'Request sent',
        `${business?.name || businessName || 'The business'} has been notified. You will see their quote under My B2B.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert('Could not send request', b2bErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const logo = business?.logo ? resolveThumbnailUrl(business.logo, 120) : null;

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="Request Quote" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 12 }}>
            <View style={ui.logo}>
              {logo ? (
                <Image source={{ uri: logo }} style={{ width: 46, height: 46, borderRadius: 10 }} contentFit="cover" />
              ) : (
                <LucideIcon name="Building2" size={22} color={B.primary} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{business?.name || businessName || 'Business'}</Text>
              {business ? (
                <>
                  <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{business.location}</Text>
                  <View style={{ marginTop: 3 }}><Rating rating={business.rating} reviews={business.reviews} /></View>
                </>
              ) : null}
            </View>
          </View>

          <Text style={{ color: B.text, fontWeight: '800', fontSize: 15.5, marginTop: 18, marginBottom: 10 }}>What are you looking for?</Text>
          <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3 }}>
            {REQUEST_TYPES.map((type) => {
              const active = requestType === type;
              return (
                <TouchableOpacity key={type} onPress={() => chooseType(type)} activeOpacity={0.85} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: active ? B.primary : 'transparent' }}>
                  <Text style={{ color: active ? '#fff' : B.muted, fontWeight: '700', fontSize: 12.5 }} numberOfLines={1}>{type}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <FieldLabel label={isBulk ? 'Requirement' : `${requestType}`} required />
          {!isBulk && itemOptions.length > 1 ? (
            <B2BSelect value={itemChoice} options={itemOptions} onChange={setItemChoice} placeholder={`Select a ${requestType.toLowerCase()}`} title={`${business?.name || ''} ${requestType.toLowerCase()}s`.trim()} />
          ) : null}
          {typingItem ? (
            <TextInput
              value={customItem}
              onChangeText={setCustomItem}
              placeholder={isBulk ? 'e.g. 500 office chairs for a new branch' : `Which ${requestType.toLowerCase()} do you need?`}
              placeholderTextColor={B.faint}
              style={[ui.input, !isBulk && itemOptions.length > 1 ? { marginTop: 8 } : null]}
            />
          ) : null}

          <FieldLabel label="Quantity" required />
          <View style={{ flexDirection: 'row' }}>
            <TextInput
              value={quantity}
              onChangeText={(text) => setQuantity(text.replace(/[^0-9.]/g, ''))}
              placeholder="100"
              placeholderTextColor={B.faint}
              keyboardType="numeric"
              style={[ui.input, { flex: 1 }]}
            />
            <B2BSelect value={unit} options={unitOptions} onChange={setUnit} title="Unit" style={{ width: 130, marginLeft: 8 }} />
          </View>

          <FieldLabel label="Expected Delivery Date" required />
          <TouchableOpacity activeOpacity={0.85} onPress={() => setDateOpen(true)} style={[ui.input, { flexDirection: 'row', alignItems: 'center' }]}>
            <LucideIcon name="Calendar" size={15} color={B.muted} />
            <Text style={{ flex: 1, marginLeft: 8, color: deliveryDate ? B.text : B.faint, fontSize: 14 }}>
              {deliveryDate ? formatPickedDate(deliveryDate) : 'Select a date'}
            </Text>
          </TouchableOpacity>

          <FieldLabel label="Budget Range" optional />
          <B2BSelect value={budget} options={BUDGETS} onChange={setBudget} placeholder="Select a budget range" title="Budget range" />

          <FieldLabel label="Additional Requirements" optional />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Need high quality stainless steel valves."
            placeholderTextColor={B.faint}
            multiline
            textAlignVertical="top"
            style={[ui.input, { height: 90, paddingTop: 10 }]}
          />

          <FieldLabel label="Attach File" optional />
          {attachment ? (
            <View style={[ui.input, { flexDirection: 'row', alignItems: 'center' }]}>
              <LucideIcon name="Paperclip" size={15} color={B.primary} />
              <Text style={{ flex: 1, marginLeft: 8, color: B.text, fontSize: 13.5 }} numberOfLines={1}>{attachment.name}</Text>
              <TouchableOpacity onPress={() => setAttachment(null)} hitSlop={10}>
                <LucideIcon name="X" size={16} color={B.muted} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity activeOpacity={0.85} onPress={pickAttachment} style={{ borderWidth: 1, borderColor: B.border, borderStyle: 'dashed', borderRadius: 10, backgroundColor: '#fff', paddingVertical: 14, alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <LucideIcon name="Upload" size={15} color={B.primary} />
                <Text style={{ color: B.primary, fontWeight: '700', fontSize: 13.5, marginLeft: 7 }}>Tap to upload file</Text>
              </View>
              <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 3 }}>Images, PDF, DOC (Max 10MB)</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: B.border }}>
          <PrimaryButton label="Send Request" onPress={submit} loading={sending} />
        </View>
      </KeyboardAvoidingView>

      <B2BDatePicker visible={dateOpen} onClose={() => setDateOpen(false)} onPick={setDeliveryDate} />
    </View>
  );
}
