import React from 'react';
import { View, Image, Text, StyleSheet, ImageSourcePropType } from 'react-native';

export interface MapWorkerMarkerProps {
  serviceName?: string;
  categoryName?: string;
  vehicleType?: string;
  workerName?: string;
  size?: number;
}

export const MAP_WORKER_ICONS = {
  ac_repair: require('../../assets/icons/ac_repair.png'),
  auto_delivery: require('../../assets/icons/auto_delivery.png'),
  bike_delivery: require('../../assets/icons/bike_delivery.png'),
  carpentry: require('../../assets/icons/carpentry.png'),
  cleaning: require('../../assets/icons/cleaning.png'),
  daily_worker: require('../../assets/icons/daily_worker.png'),
  delivery_logistics: require('../../assets/icons/delivery_logistics.png'),
  electrical: require('../../assets/icons/electrical.png'),
  gardening: require('../../assets/icons/gardening.png'),
  house_worker: require('../../assets/icons/house_worker.png'),
  mini_trolley_delivery: require('../../assets/icons/mini_trolley_delivery.png'),
  plumbing: require('../../assets/icons/plumbing.png'),
};

export function getWorkerMapIconSource(params: {
  serviceName?: string;
  categoryName?: string;
  vehicleType?: string;
}): ImageSourcePropType {
  const service = (params.serviceName || '').trim().toLowerCase();
  const category = (params.categoryName || '').trim().toLowerCase();
  const vehicle = (params.vehicleType || '').trim().toLowerCase();

  const combined = `${service} ${category} ${vehicle}`;

  // 1. Delivery & Logistics Specific Vehicles / Services
  if (service.includes('bike delivery') || vehicle.includes('bike') || vehicle.includes('2 wheeler') || combined.includes('motorcycle')) {
    return MAP_WORKER_ICONS.bike_delivery;
  }
  if (service.includes('auto delivery') || vehicle.includes('auto') || vehicle.includes('3 wheeler') || combined.includes('rickshaw')) {
    return MAP_WORKER_ICONS.auto_delivery;
  }
  if (
    service.includes('mini trolley') ||
    service.includes('mini truck') ||
    vehicle.includes('mini trolley') ||
    vehicle.includes('pickup') ||
    vehicle.includes('tata ace') ||
    vehicle.includes('bolero')
  ) {
    return MAP_WORKER_ICONS.mini_trolley_delivery;
  }
  if (category.includes('delivery') || service.includes('delivery')) {
    return MAP_WORKER_ICONS.delivery_logistics;
  }

  // 2. Specialized Trades
  if (service.includes('ac') || service.includes('cooling') || service.includes('air conditioner') || service.includes('hvac')) {
    return MAP_WORKER_ICONS.ac_repair;
  }
  if (service.includes('plumb') || service.includes('pipe') || service.includes('tap') || service.includes('leak') || service.includes('drainage') || service.includes('basin') || service.includes('borewell')) {
    return MAP_WORKER_ICONS.plumbing;
  }
  if (service.includes('electric') || service.includes('wiring') || service.includes('switch') || service.includes('inverter') || service.includes('mcb') || service.includes('fuse') || service.includes('fan installation') || service.includes('door bell')) {
    return MAP_WORKER_ICONS.electrical;
  }
  if (
    service.includes('carpent') ||
    service.includes('furniture') ||
    service.includes('door') ||
    service.includes('wood') ||
    service.includes('paint') ||
    service.includes('weld') ||
    service.includes('mason') ||
    service.includes('tile') ||
    service.includes('ceiling') ||
    service.includes('glass') ||
    service.includes('aluminium')
  ) {
    return MAP_WORKER_ICONS.carpentry;
  }
  if (service.includes('garden') || service.includes('plant') || service.includes('lawn') || service.includes('weeding') || service.includes('trimming')) {
    return MAP_WORKER_ICONS.gardening;
  }

  // 3. Cleaning & Appliance / House Workers
  if (
    service.includes('clean') ||
    service.includes('sanitization') ||
    service.includes('scrub') ||
    service.includes('wash') ||
    service.includes('appliance') ||
    service.includes('chimney') ||
    service.includes('ro') ||
    service.includes('geyser') ||
    service.includes('tv') ||
    service.includes('cctv') ||
    service.includes('automation') ||
    service.includes('mobile') ||
    service.includes('refrigerator') ||
    service.includes('fridge') ||
    service.includes('washing machine') ||
    service.includes('microwave') ||
    service.includes('purifier') ||
    service.includes('hob') ||
    service.includes('gas stove') ||
    service.includes('dishwasher') ||
    service.includes('fan') ||
    service.includes('cooler') ||
    service.includes('mixer') ||
    service.includes('induction') ||
    service.includes('coffee') ||
    service.includes('generator') ||
    service.includes('solar')
  ) {
    return MAP_WORKER_ICONS.cleaning;
  }

  if (category.includes('daily') || service.includes('labor') || service.includes('daily helper') || service.includes('warehouse') || service.includes('loading') || service.includes('event setup') || service.includes('construction')) {
    return MAP_WORKER_ICONS.daily_worker;
  }

  if (category.includes('house') || service.includes('house worker') || service.includes('maid') || service.includes('room') || service.includes('packing') || service.includes('move-in')) {
    return MAP_WORKER_ICONS.house_worker;
  }

  // Default fallback icon
  return MAP_WORKER_ICONS.daily_worker;
}

export const MapWorkerMarker: React.FC<MapWorkerMarkerProps> = ({
  serviceName,
  categoryName,
  vehicleType,
  workerName,
  size = 52,
}) => {
  const iconSource = getWorkerMapIconSource({ serviceName, categoryName, vehicleType });

  return (
    <View collapsable={false} style={[styles.outerContainer, { width: size, height: size }]}>
      <Image
        source={iconSource}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    overflow: 'visible',
  },
});

