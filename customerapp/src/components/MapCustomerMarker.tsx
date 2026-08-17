import React from 'react';
import { View, StyleSheet, Image } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Ellipse } from 'react-native-svg';

const PICKUP_PIN_ICON = require('../../assets/icons/pickup_pin.png');

export interface MapCustomerMarkerProps {
  label?: string;
  type?: 'customer' | 'pickup' | 'dropoff';
  size?: number;
  use3dImage?: boolean;
}

export const MapCustomerMarker: React.FC<MapCustomerMarkerProps> = ({
  type = 'pickup',
  size = 24,
  use3dImage = false,
}) => {
  const isDropoff = type === 'dropoff';

  const pinHeight = size * 1.22;

  if (!isDropoff) {
    if (use3dImage) {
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
            fill="url(#green_pickup_gradient)"
          />
          <Circle cx="18" cy="17" r="6" fill="#FFFFFF" />
          <Defs>
            <LinearGradient id="green_pickup_gradient" x1="0" y1="0" x2="36" y2="44" gradientUnits="userSpaceOnUse">
              <Stop stopColor="#2CA01C" />
              <Stop offset="1" stopColor="#15803D" />
            </LinearGradient>
          </Defs>
        </Svg>
      </View>
    );
  }

  return (
    <View collapsable={false} style={[styles.container, { width: size, height: pinHeight }]}>
      <Svg width={size} height={pinHeight} viewBox="0 0 36 44" fill="none">
        <Path
          d="M18 0C8.05887 0 0 8.05887 0 18C0 27.5 13.5 40.5 17.1 43.88C17.6182 44.3455 18.3818 44.3455 18.9 43.88C22.5 40.5 36 27.5 36 18C36 8.05887 27.9411 0 18 0Z"
          fill="url(#red_dropoff_gradient)"
        />
        <Circle cx="18" cy="17" r="6" fill="#FFFFFF" />
        <Defs>
          <LinearGradient id="red_dropoff_gradient" x1="0" y1="0" x2="36" y2="44" gradientUnits="userSpaceOnUse">
            <Stop stopColor="#EF4444" />
            <Stop offset="1" stopColor="#B91C1C" />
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
