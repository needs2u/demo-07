import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';

export interface MapCustomerMarkerProps {
  label?: string;
  type?: 'customer' | 'pickup' | 'dropoff';
}

export const MapCustomerMarker: React.FC<MapCustomerMarkerProps> = ({
  label = 'Customer Location',
  type = 'customer'
}) => {
  const isPickup = type === 'pickup';
  const isDropoff = type === 'dropoff';
  const pinColor = isPickup ? '#2EA01C' : (isDropoff ? '#EF4444' : '#083281');

  return (
    <View collapsable={false} style={styles.container}>
      <View style={[styles.glowRing, { shadowColor: pinColor }]}>
        <View style={[styles.markerCard, { borderColor: pinColor }]}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"
              fill={pinColor}
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
            <Circle cx="12" cy="10" r="3" fill="#FFFFFF" />
          </Svg>
        </View>
        <View style={[styles.pointerStem, { borderTopColor: pinColor }]} />
      </View>
      {label && (
        <View style={[styles.labelTag, { backgroundColor: pinColor }]}>
          <Text style={styles.labelText} numberOfLines={1}>{label}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  markerCard: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointerStem: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  labelTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  labelText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
