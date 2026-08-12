import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Circle, Rect, G, Polygon, Line } from 'react-native-svg';

export interface MapWorkerMarkerProps {
  serviceName?: string;
  categoryName?: string;
  vehicleType?: string;
  workerName?: string;
  size?: number;
}

export type SubServiceType =
  | 'electrician'
  | 'plumber'
  | 'cook'
  | 'cleaner'
  | 'carpenter'
  | 'painter'
  | 'gardener'
  | 'driver'
  | 'security'
  | 'ac'
  | 'babysitter'
  | 'mason'
  | 'pest'
  | 'appliance'
  | 'bike'
  | 'auto'
  | 'pickup'
  | 'truck'
  | 'bicycle'
  | 'default';

/**
 * Detect service sub-type or vehicle type from name/category string
 */
export function detectMarkerType(
  serviceName?: string,
  categoryName?: string,
  vehicleType?: string
): SubServiceType {
  const combined = `${serviceName || ''} ${categoryName || ''} ${vehicleType || ''}`.toLowerCase().trim();

  // 1. Delivery Vehicles
  if (combined.includes('bike') || combined.includes('2 wheeler') || combined.includes('scooter') || combined.includes('motorcycle')) {
    return 'bike';
  }
  if (combined.includes('auto') || combined.includes('3 wheeler') || combined.includes('rickshaw') || combined.includes('ape')) {
    return 'auto';
  }
  if (combined.includes('pickup') || combined.includes('tata ace') || combined.includes('bolero') || combined.includes('mini truck') || combined.includes('van')) {
    return 'pickup';
  }
  if (combined.includes('truck') || combined.includes('heavy') || combined.includes('freight') || combined.includes('lorry') || combined.includes('packers')) {
    return 'truck';
  }
  if (combined.includes('cycle') || combined.includes('bicycle') || combined.includes('foot')) {
    return 'bicycle';
  }

  // 2. Specific Sub-Services
  if (combined.includes('electrician') || combined.includes('electric') || combined.includes('wiring') || combined.includes('socket')) {
    return 'electrician';
  }
  if (combined.includes('plumber') || combined.includes('plumbing') || combined.includes('pipe') || combined.includes('tap') || combined.includes('leak')) {
    return 'plumber';
  }
  if (combined.includes('cook') || combined.includes('chef') || combined.includes('cooking') || combined.includes('maid & cook') || combined.includes('food')) {
    return 'cook';
  }
  if (combined.includes('clean') || combined.includes('house worker') || combined.includes('maid') || combined.includes('mop') || combined.includes('wash') || combined.includes('deep clean')) {
    return 'cleaner';
  }
  if (combined.includes('carpenter') || combined.includes('wood') || combined.includes('furniture') || combined.includes('door repair')) {
    return 'carpenter';
  }
  if (combined.includes('paint') || combined.includes('whitewash') || combined.includes('wall paint')) {
    return 'painter';
  }
  if (combined.includes('garden') || combined.includes('lawn') || combined.includes('plant')) {
    return 'gardener';
  }
  if (combined.includes('driver') || combined.includes('chauffeur') || combined.includes('car driver')) {
    return 'driver';
  }
  if (combined.includes('security') || combined.includes('guard') || combined.includes('apartment') || combined.includes('community')) {
    return 'security';
  }
  if (combined.includes('ac') || combined.includes('air conditioner') || combined.includes('cooling') || combined.includes('hvac')) {
    return 'ac';
  }
  if (combined.includes('baby') || combined.includes('nanny') || combined.includes('childcare')) {
    return 'babysitter';
  }
  if (combined.includes('mason') || combined.includes('daily worker') || combined.includes('labor') || combined.includes('brick') || combined.includes('civil')) {
    return 'mason';
  }
  if (combined.includes('pest') || combined.includes('insect') || combined.includes('termite')) {
    return 'pest';
  }
  if (combined.includes('appliance') || combined.includes('fridge') || combined.includes('washing machine') || combined.includes('tv')) {
    return 'appliance';
  }

  return 'default';
}

export const MapWorkerMarker: React.FC<MapWorkerMarkerProps> = ({
  serviceName,
  categoryName,
  vehicleType,
  workerName,
  size = 52,
}) => {
  const markerType = detectMarkerType(serviceName, categoryName, vehicleType);

  // Render Tool Prop SVG Overlay for Blue T-Shirt Worker
  const renderToolProp = (type: SubServiceType) => {
    switch (type) {
      case 'electrician':
        return (
          /* Lightning Volt ⚡ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#F59E0B">
            <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </Svg>
        );
      case 'plumber':
        return (
          /* Pipe Wrench 🔧 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth={2.5}>
            <Path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </Svg>
        );
      case 'cook':
        return (
          /* Chef Hat 👨‍🍳 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#FFFFFF" stroke="#083281" strokeWidth={1.5}>
            <Path d="M6 13.87A6 6 0 0 1 7.41 2a6 6 0 0 1 9.18 0A6 6 0 0 1 18 13.87V21H6v-7.13z" />
            <Line x1="6" y1="17" x2="18" y2="17" stroke="#083281" strokeWidth={1.5} />
          </Svg>
        );
      case 'cleaner':
        return (
          /* Spray Bottle 🧹 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#10B981">
            <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </Svg>
        );
      case 'carpenter':
        return (
          /* Saw / Hammer 🔨 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth={2.5}>
            <Path d="m15 12-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9" />
            <Path d="M17.64 15 22 10.64" />
          </Svg>
        );
      case 'painter':
        return (
          /* Paint Roller 🖌️ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#EC4899" strokeWidth={2.5}>
            <Path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08" />
            <Path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z" />
          </Svg>
        );
      case 'gardener':
        return (
          /* Leaf / Shears 🌿 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#2EA01C">
            <Path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <Path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" stroke="#FFFFFF" strokeWidth={2} />
          </Svg>
        );
      case 'driver':
        return (
          /* Steering Wheel 🚗 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth={2.5}>
            <Circle cx="12" cy="12" r="10" />
            <Circle cx="12" cy="12" r="3" />
            <Line x1="12" y1="2" x2="12" y2="9" stroke="#2563EB" strokeWidth={2} />
            <Line x1="4" y1="18" x2="9.5" y2="14" stroke="#2563EB" strokeWidth={2} />
            <Line x1="20" y1="18" x2="14.5" y2="14" stroke="#2563EB" strokeWidth={2} />
          </Svg>
        );
      case 'security':
        return (
          /* Shield 🛡️ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#083281">
            <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </Svg>
        );
      case 'ac':
        return (
          /* Snowflake ❄️ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#06B6D4" strokeWidth={2.5}>
            <Line x1="12" y1="2" x2="12" y2="22" />
            <Line x1="17" y1="5" x2="7" y2="19" />
            <Line x1="5" y1="12" x2="22" y2="12" />
            <Line x1="7" y1="5" x2="17" y2="19" />
          </Svg>
        );
      case 'babysitter':
        return (
          /* Heart / Baby 👶 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#F43F5E">
            <Path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </Svg>
        );
      case 'mason':
        return (
          /* Brick / Hardhat 👷‍♂️ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#F97316">
            <Rect x="2" y="4" width="20" height="7" rx="1" />
            <Rect x="2" y="13" width="9" height="7" rx="1" />
            <Rect x="13" y="13" width="9" height="7" rx="1" />
          </Svg>
        );
      case 'pest':
        return (
          /* Pest Control Spray 🪲 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#8B5CF6">
            <Circle cx="12" cy="12" r="8" />
          </Svg>
        );
      case 'appliance':
        return (
          /* Screwdriver & Gear ⚙️ */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth={2.5}>
            <Circle cx="12" cy="12" r="3" />
            <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </Svg>
        );
      default:
        return (
          /* Star Badge 🌟 */
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="#2EA01C">
            <Polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </Svg>
        );
    }
  };

  // Render Delivery Vehicle Icons
  const renderDeliveryVehicleIcon = (type: SubServiceType) => {
    switch (type) {
      case 'bike':
        return (
          /* 🏍️ Delivery Motorbike with Cargo Box */
          <Svg width={40} height={40} viewBox="0 0 40 40">
            {/* Cargo Box */}
            <Rect x="4" y="10" width="14" height="12" rx="2" fill="#2EA01C" />
            <Path d="M8 14h6" stroke="#FFFFFF" strokeWidth={1.5} />
            {/* Scooter Body */}
            <Path d="M16 18h12l3 5h-15z" fill="#083281" />
            <Path d="M25 12l3 6" stroke="#083281" strokeWidth={2.5} strokeLinecap="round" />
            {/* Rider in Blue Shirt */}
            <Circle cx="21" cy="10" r="3.5" fill="#FFDBAC" />
            <Path d="M17 14c1-2 4-2 7 0l3 4h-9z" fill="#083281" />
            {/* Wheels */}
            <Circle cx="11" cy="27" r="4.5" fill="#1E293B" stroke="#64748B" strokeWidth={2} />
            <Circle cx="29" cy="27" r="4.5" fill="#1E293B" stroke="#64748B" strokeWidth={2} />
          </Svg>
        );
      case 'auto':
        return (
          /* 🛺 3-Wheeler Auto Loader */
          <Svg width={40} height={40} viewBox="0 0 40 40">
            {/* Auto Cabin Yellow/Black */}
            <Path d="M12 10h16a3 3 0 0 1 3 3v9H9v-9a3 3 0 0 1 3-3z" fill="#F59E0B" />
            <Rect x="8" y="14" width="22" height="8" fill="#083281" />
            {/* Windshield */}
            <Rect x="21" y="12" width="6" height="5" rx="1" fill="#93C5FD" />
            {/* Driver */}
            <Circle cx="17" cy="14" r="2.5" fill="#FFDBAC" />
            <Path d="M15 17.5h4v3.5h-4z" fill="#083281" />
            {/* Wheels */}
            <Circle cx="11" cy="26" r="4" fill="#1E293B" />
            <Circle cx="27" cy="26" r="4" fill="#1E293B" />
          </Svg>
        );
      case 'pickup':
        return (
          /* 🚚 Pickup Truck / Tata Ace */
          <Svg width={42} height={42} viewBox="0 0 40 40">
            {/* Freight Box / Bed */}
            <Rect x="3" y="10" width="19" height="13" rx="2" fill="#083281" />
            <Rect x="5" y="12" width="15" height="9" fill="#1E40AF" />
            {/* Driver Cab */}
            <Path d="M22 13h10a3 3 0 0 1 3 3v7h-13v-10z" fill="#2EA01C" />
            <Rect x="26" y="15" width="5" height="4" rx="1" fill="#E0F2FE" />
            {/* Wheels */}
            <Circle cx="9" cy="27" r="4" fill="#1E293B" stroke="#94A3B8" strokeWidth={1.5} />
            <Circle cx="29" cy="27" r="4" fill="#1E293B" stroke="#94A3B8" strokeWidth={1.5} />
          </Svg>
        );
      case 'truck':
        return (
          /* 🚛 Heavy Freight Lorry Truck */
          <Svg width={44} height={44} viewBox="0 0 40 40">
            <Rect x="2" y="8" width="22" height="15" rx="2" fill="#083281" />
            <Path d="M24 11h11a3 3 0 0 1 3 3v9h-14v-12z" fill="#DC2626" />
            <Rect x="28" y="13" width="6" height="5" rx="1" fill="#93C5FD" />
            {/* Wheels */}
            <Circle cx="7" cy="27" r="3.5" fill="#1E293B" />
            <Circle cx="16" cy="27" r="3.5" fill="#1E293B" />
            <Circle cx="31" cy="27" r="3.5" fill="#1E293B" />
          </Svg>
        );
      case 'bicycle':
        return (
          /* 🚲 Bicycle Courier */
          <Svg width={40} height={40} viewBox="0 0 40 40">
            <Circle cx="10" cy="26" r="5" fill="none" stroke="#083281" strokeWidth={2} />
            <Circle cx="28" cy="26" r="5" fill="none" stroke="#083281" strokeWidth={2} />
            <Path d="M10 26l7-10h6l5 10" stroke="#083281" strokeWidth={2} fill="none" />
            {/* Rider */}
            <Circle cx="19" cy="10" r="3" fill="#FFDBAC" />
            <Path d="M16 13c1-1 4-1 6 0l2 4h-6z" fill="#083281" />
          </Svg>
        );
      default:
        return null;
    }
  };

  const isDelivery = ['bike', 'auto', 'pickup', 'truck', 'bicycle'].includes(markerType);

  return (
    <View style={styles.container}>
      {/* Outer Glow Ring */}
      <View style={styles.glowRing}>

        {/* Marker Card */}
        <View style={styles.markerCard}>
          {isDelivery ? (
            /* Vehicle Delivery Marker */
            <View style={styles.vehicleWrap}>
              {renderDeliveryVehicleIcon(markerType)}
            </View>
          ) : (
            /* Person in Blue T-Shirt Worker Marker */
            <View style={styles.personWrap}>
              {/* Blue T-Shirt Person Avatar SVG */}
              <Svg width={34} height={34} viewBox="0 0 36 36">
                {/* Hair / Head */}
                <Circle cx="18" cy="10" r="6" fill="#FFDBAC" />
                <Path d="M12 9c0-4 12-4 12 0-1-3-11-3-12 0z" fill="#1E293B" />
                {/* Blue Polo T-Shirt with Collar */}
                <Path d="M8 28c0-7 4.5-11 10-11s10 4 10 11H8z" fill="#083281" />
                {/* T-Shirt V-Collar */}
                <Polygon points="18,17 15,22 21,22" fill="#1E40AF" />
                {/* Needs2U Green Badge on Chest */}
                <Circle cx="14" cy="23" r="2" fill="#2EA01C" />
              </Svg>

              {/* Specific Sub-Service Tool Prop Overlay Badge */}
              <View style={styles.toolBadge}>
                {renderToolProp(markerType)}
              </View>
            </View>
          )}

          {/* Online Active Indicator Dot */}
          <View style={styles.onlineDot} />
        </View>

        {/* Pointer Stem Arrow */}
        <View style={styles.pointerStem} />
      </View>

      {/* Worker Label Tag */}
      {workerName && (
        <View style={styles.labelTag}>
          <Text style={styles.labelText} numberOfLines={1}>{workerName}</Text>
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
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  markerCard: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: '#083281',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  personWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  vehicleWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#083281',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2EA01C',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pointerStem: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#083281',
    marginTop: -1,
  },
  labelTag: {
    backgroundColor: '#083281',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  labelText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
