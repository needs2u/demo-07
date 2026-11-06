import React from 'react';
import { View, StyleSheet, Image } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

const PICKUP_PIN_ICON = require('../../assets/icons/pickup_pin.png');

export interface MapCustomerMarkerProps {
  label?: string;
  type?: 'customer' | 'pickup' | 'dropoff';
  size?: number;
  use3dImage?: boolean;
}

// One look per role, the same on every map in both apps: blue with a person
// for the customer's service address, green for where a delivery is
// collected, red for where it goes. The partner is never one of these: that
// is MapWorkerMarker, at the partner's real position. (The customer's address
// and a pickup used to look the same.)
const PINS = {
  customer: { gradient: 'blue_customer_gradient', from: '#1D4ED8', to: '#083281' },
  pickup: { gradient: 'green_pickup_gradient', from: '#2CA01C', to: '#15803D' },
  dropoff: { gradient: 'red_dropoff_gradient', from: '#EF4444', to: '#B91C1C' },
};

export const MapCustomerMarker: React.FC<MapCustomerMarkerProps> = ({
  type = 'pickup',
  size = 24,
  use3dImage = false,
}) => {
  const pin = PINS[type];
  const pinHeight = size * 1.22;

  if (use3dImage && type !== 'dropoff') {
    return (
      <View collapsable={false} style={[styles.container, { width: size, height: size }]}>
        <Image
          source={PICKUP_PIN_ICON}
          style={{ width: size, height: size }}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <View collapsable={false} style={[styles.container, { width: size, height: pinHeight }]}>
      <Svg width={size} height={pinHeight} viewBox="0 0 36 44" fill="none">
        <Path
          d="M18 0C8.05887 0 0 8.05887 0 18C0 27.5 13.5 40.5 17.1 43.88C17.6182 44.3455 18.3818 44.3455 18.9 43.88C22.5 40.5 36 27.5 36 18C36 8.05887 27.9411 0 18 0Z"
          fill={`url(#${pin.gradient})`}
        />
        {type === 'customer' ? (
          <>
            <Circle cx="18" cy="17" r="10.5" fill="#FFFFFF" />
            <Circle cx="18" cy="13.5" r="3.5" fill={pin.to} />
            <Path d="M11.5 24C11.5 20.1 14.4 17.8 18 17.8C21.6 17.8 24.5 20.1 24.5 24Z" fill={pin.to} />
          </>
        ) : (
          <Circle cx="18" cy="17" r="6" fill="#FFFFFF" />
        )}
        <Defs>
          <LinearGradient id={pin.gradient} x1="0" y1="0" x2="36" y2="44" gradientUnits="userSpaceOnUse">
            <Stop stopColor={pin.from} />
            <Stop offset="1" stopColor={pin.to} />
          </LinearGradient>
        </Defs>
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    overflow: 'visible',
  },
});
