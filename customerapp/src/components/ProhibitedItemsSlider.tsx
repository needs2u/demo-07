import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { LucideIcon } from './LucideIcon';

// What may not be sent with a delivery partner. Shown as a small slider on
// the delivery booking form, above the declaration the customer ticks.
export const PROHIBITED_ITEMS: { title: string; note: string; icon: string; color: string; tint: string }[] = [
  { title: 'Illegal Goods', note: 'Anything banned by law', icon: 'Ban', color: '#DC2626', tint: '#FEE2E2' },
  { title: 'Narcotics', note: 'Drugs & banned substances', icon: 'Pill', color: '#7C3AED', tint: '#EDE9FE' },
  { title: 'Explosives', note: 'Crackers, ammunition', icon: 'Bomb', color: '#B91C1C', tint: '#FEE2E2' },
  { title: 'Flammables', note: 'Fuel, gas cylinders', icon: 'Flame', color: '#EA580C', tint: '#FFEDD5' },
  { title: 'Hazardous Goods', note: 'Acids, toxic chemicals', icon: 'Skull', color: '#475569', tint: '#E2E8F0' },
  { title: 'Pets & Animals', note: 'No live animals', icon: 'PawPrint', color: '#B45309', tint: '#FEF3C7' },
  { title: 'Cash & Coins', note: 'Currency of any kind', icon: 'Coins', color: '#CA8A04', tint: '#FEF9C3' },
  { title: 'Jewellery', note: 'Gold, precious stones', icon: 'Gem', color: '#0891B2', tint: '#CFFAFE' },
  { title: 'Dry Ice', note: 'Not accepted', icon: 'Snowflake', color: '#2563EB', tint: '#DBEAFE' },
];

const CARD_WIDTH = 118;
const CARD_GAP = 10;
const STEP = CARD_WIDTH + CARD_GAP;
const SLIDE_EVERY_MS = 2600;

export const ProhibitedItemsSlider: React.FC = () => {
  const scroller = useRef<ScrollView>(null);
  const position = useRef(0);
  // Sliding stops for good once the customer moves it themselves.
  const touched = useRef(false);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(0);

  // How far it can scroll: the last cards are already in view before the
  // last index, so sliding wraps round from there.
  const lastStop = width > 0 ? Math.max(0, Math.ceil((PROHIBITED_ITEMS.length * STEP - CARD_GAP - width) / STEP)) : 0;

  useEffect(() => {
    if (lastStop <= 0) return;
    const timer = setInterval(() => {
      if (touched.current) return;
      position.current = position.current >= lastStop ? 0 : position.current + 1;
      scroller.current?.scrollTo({ x: position.current * STEP, animated: true });
      setActive(position.current);
    }, SLIDE_EVERY_MS);
    return () => clearInterval(timer);
  }, [lastStop]);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    position.current = Math.min(lastStop, Math.round(event.nativeEvent.contentOffset.x / STEP));
    setActive(position.current);
  };

  return (
    <View
      style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 20, paddingVertical: 14, marginBottom: 20 }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width - 28)}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 4 }}>
        <LucideIcon name="ShieldAlert" size={16} color="#D97706" />
        <Text style={{ color: '#1e293b', fontWeight: '800', fontSize: 13, marginLeft: 8 }}>Items we cannot deliver</Text>
      </View>
      <Text style={{ color: '#78716c', fontSize: 10.5, lineHeight: 15, paddingHorizontal: 14, marginBottom: 10 }}>
        For everyone's safety, these must not be part of your consignment.
      </Text>

      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={STEP}
        decelerationRate="fast"
        onScrollBeginDrag={() => { touched.current = true; }}
        onMomentumScrollEnd={onScrollEnd}
        contentContainerStyle={{ paddingHorizontal: 14 }}
      >
        {PROHIBITED_ITEMS.map((item, index) => (
          <View
            key={item.title}
            accessible
            accessibilityLabel={`Not allowed: ${item.title}. ${item.note}`}
            style={{
              width: CARD_WIDTH,
              marginRight: index === PROHIBITED_ITEMS.length - 1 ? 0 : CARD_GAP,
              backgroundColor: '#ffffff',
              borderColor: '#f1f5f9',
              borderWidth: 1,
              borderRadius: 16,
              paddingVertical: 12,
              paddingHorizontal: 8,
              alignItems: 'center',
            }}
          >
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: item.tint, alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name={item.icon} size={22} color={item.color} />
              {/* The "not allowed" mark over every picture. */}
              <View style={{ position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: 9, backgroundColor: '#DC2626', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
                <LucideIcon name="X" size={10} color="#ffffff" />
              </View>
            </View>
            <Text style={{ color: '#1e293b', fontWeight: '800', fontSize: 11, marginTop: 8, textAlign: 'center' }} numberOfLines={1}>{item.title}</Text>
            <Text style={{ color: '#94a3b8', fontWeight: '600', fontSize: 9, marginTop: 2, textAlign: 'center' }} numberOfLines={2}>{item.note}</Text>
          </View>
        ))}
      </ScrollView>

      {lastStop > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
          {Array.from({ length: lastStop + 1 }).map((_, index) => (
            <View
              key={index}
              style={{ width: index === active ? 14 : 5, height: 5, borderRadius: 3, marginHorizontal: 2, backgroundColor: index === active ? '#D97706' : '#FCD34D' }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default ProhibitedItemsSlider;
