import React from 'react';
import { View, Image, StyleSheet, ImageSourcePropType } from 'react-native';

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

// Short words are matched whole: "ac" was found inside "Replacement", "Packing"
// and "Tata Ace", and "ro" inside "Ironing", which gave a partner another
// trade's icon on the map.
export function getWorkerMapIconSource(params: {
  serviceName?: string;
  categoryName?: string;
  vehicleType?: string;
}): ImageSourcePropType {
  const service = (params.serviceName || '').trim().toLowerCase();
  const category = (params.categoryName || '').trim().toLowerCase();
  const vehicle = (params.vehicleType || '').trim().toLowerCase();

  // 1. Delivery vehicles, by the services' own names ("2 Wheeler (Bike)",
  // "Mini Truck", "14ft Truck (Pro)", "20ft Container (Max)").
  if (/^(2|two)[ -]?wheeler|bike delivery|motorcycle/.test(service) || /bike|(2|two)[ -]?wheeler|motorcycle/.test(vehicle)) {
    return MAP_WORKER_ICONS.bike_delivery;
  }
  if (/^(3|three)[ -]?wheeler|auto delivery|rickshaw/.test(service) || /\bauto\b|(3|three)[ -]?wheeler|rickshaw/.test(vehicle)) {
    return MAP_WORKER_ICONS.auto_delivery;
  }
  if (/trolley|mini truck|tata[ -]?ace|bolero|^truck\b|^\d+ ?ft\b/.test(service) || /trolley|truck|pickup|tata|bolero|eicher/.test(vehicle)) {
    return MAP_WORKER_ICONS.mini_trolley_delivery;
  }
  if (category.includes('delivery') || service.includes('delivery')) {
    return MAP_WORKER_ICONS.delivery_logistics;
  }

  // 2. Specialized Trades
  if (/\b(ac|a\/c|hvac)\b|cooling|air condition/.test(service)) {
    return MAP_WORKER_ICONS.ac_repair;
  }
  if (/plumb|pipe|\btaps?\b|leak|drainage|basin|borewell/.test(service)) {
    return MAP_WORKER_ICONS.plumbing;
  }
  if (/electric|wiring|switch|inverter|\bmcb\b|\bfuses?\b|ceiling fan|fan installation|door ?bell/.test(service)) {
    return MAP_WORKER_ICONS.electrical;
  }
  if (/carpent|furniture|\bdoors?\b|\bwood|\bpaint|\bweld|\bmason|\btiles?\b|ceiling|\bglass|alumini?um/.test(service)) {
    return MAP_WORKER_ICONS.carpentry;
  }
  if (/garden|\bplants?\b|\blawn|weeding|trimming/.test(service)) {
    return MAP_WORKER_ICONS.gardening;
  }

  // 3. Cleaning & Appliance / House Workers
  if (/clean|sanitization|pest control|scrub|wash|appliance|chimney|\bro\b|geyser|\btv\b|cctv|automation|mobile|refrigerator|fridge|microwave|purifier|\bhob\b|gas stove|dishwasher|\bfans?\b|cooler|mixer|induction|coffee|generator|solar/.test(service)) {
    return MAP_WORKER_ICONS.cleaning;
  }

  if (category.includes('daily') || /labou?r|daily helper|warehouse|loading|event setup|construction/.test(service)) {
    return MAP_WORKER_ICONS.daily_worker;
  }

  if (category.includes('house') || /house worker|\bmaid\b|\broom\b|packing|move-in/.test(service)) {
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

