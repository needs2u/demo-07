/**
 * PlatformMap — Platform-aware map component.
 *
 * Native (Android/iOS): Full react-native-maps MapView with Markers and Polylines.
 * Web: Google Maps embed iframe (Option A). Falls back to address display with
 *      "Open in Google Maps" link (Option B) if no coordinates are available.
 *
 * Usage:
 *   <PlatformMap
 *     latitude={12.9716}
 *     longitude={77.5946}
 *     markers={[{ latitude: 12.9716, longitude: 77.5946, title: 'Pickup' }]}
 *     style={{ flex: 1 }}
 *   />
 */
import React from 'react';
import { Platform, View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';

export interface MapMarker {
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
  color?: string; // 'red' | 'green' | 'blue' etc.
}

export interface MapRoute {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  color?: string;
}

interface PlatformMapProps {
  latitude?: number;
  longitude?: number;
  latitudeDelta?: number;
  longitudeDelta?: number;
  markers?: MapMarker[];
  route?: MapRoute;
  style?: any;
  onMapReady?: () => void;
  zoom?: number; // 1-20 for web embed
  addressText?: string; // Fallback address text (Option B)
}

// ─── Native Implementation ────────────────────────────────────────────────────
// Only import react-native-maps on native; on web the shim is used instead
// but we still gate with Platform.OS to avoid any runtime issues.

let NativeMapView: any = null;
let NativeMarker: any = null;
let NativePolyline: any = null;

if (Platform.OS !== 'web') {
  try {
    const RNMaps = require('react-native-maps');
    NativeMapView = RNMaps.default;
    NativeMarker = RNMaps.Marker;
    NativePolyline = RNMaps.Polyline;
  } catch (_) {
    // Maps not available
  }
}

// ─── Web Map Component ────────────────────────────────────────────────────────
const WebMap: React.FC<PlatformMapProps> = ({
  latitude,
  longitude,
  markers = [],
  route,
  style,
  zoom = 14,
  addressText,
}) => {
  const hasCoords = typeof latitude === 'number' && typeof longitude === 'number';

  // Build Google Maps embed URL (Option A)
  const buildEmbedUrl = () => {
    // Use the first marker if available, otherwise use provided lat/lng
    const centerLat = latitude ?? markers[0]?.latitude;
    const centerLng = longitude ?? markers[0]?.longitude;

    if (!centerLat || !centerLng) return null;

    // If there's a route, use Directions embed mode
    if (route) {
      const originStr = `${route.origin.latitude},${route.origin.longitude}`;
      const destStr = `${route.destination.latitude},${route.destination.longitude}`;
      return `https://maps.google.com/maps?saddr=${originStr}&daddr=${destStr}&output=embed`;
    }

    // Standard place embed
    return `https://maps.google.com/maps?q=${centerLat},${centerLng}&z=${zoom}&output=embed`;
  };

  const buildMapsLink = () => {
    if (hasCoords) {
      if (route) {
        return `https://www.google.com/maps/dir/${route.origin.latitude},${route.origin.longitude}/${route.destination.latitude},${route.destination.longitude}`;
      }
      return `https://www.google.com/maps?q=${latitude},${longitude}`;
    }
    if (addressText) {
      return `https://www.google.com/maps/search/${encodeURIComponent(addressText)}`;
    }
    return 'https://maps.google.com';
  };

  const embedUrl = buildEmbedUrl();

  return (
    <View style={[webStyles.container, style]}>
      {embedUrl ? (
        // Option A: Google Maps iframe embed
        <>
          {/* @ts-ignore - iframe is valid HTML element on web */}
          <iframe
            src={embedUrl}
            style={webStyles.iframe}
            loading="lazy"
            allow="geolocation"
            referrerPolicy="no-referrer-when-downgrade"
            title="Map"
          />
          {/* Overlay open-in-maps link */}
          <TouchableOpacity
            style={webStyles.openMapBtn}
            onPress={() => Linking.openURL(buildMapsLink())}
            activeOpacity={0.85}
          >
            <Text style={webStyles.openMapBtnText}>🗺 Open in Google Maps</Text>
          </TouchableOpacity>
        </>
      ) : (
        // Option B: Text address with Open in Maps link
        <View style={webStyles.fallback}>
          <Text style={webStyles.fallbackIcon}>📍</Text>
          {addressText ? (
            <Text style={webStyles.fallbackAddress}>{addressText}</Text>
          ) : (
            <Text style={webStyles.fallbackEmpty}>Location not available</Text>
          )}
          <TouchableOpacity
            style={webStyles.openMapBtnFull}
            onPress={() => Linking.openURL(buildMapsLink())}
            activeOpacity={0.85}
          >
            <Text style={webStyles.openMapBtnText}>Open in Google Maps →</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// ─── Native Map Component ─────────────────────────────────────────────────────
const NativeMap: React.FC<PlatformMapProps> = ({
  latitude,
  longitude,
  latitudeDelta = 0.01,
  longitudeDelta = 0.01,
  markers = [],
  route,
  style,
  onMapReady,
}) => {
  if (!NativeMapView) return null;

  const region = (latitude && longitude)
    ? { latitude, longitude, latitudeDelta, longitudeDelta }
    : undefined;

  return (
    <NativeMapView
      style={[{ flex: 1 }, style]}
      initialRegion={region}
      onMapReady={onMapReady}
      showsUserLocation
      showsMyLocationButton
    >
      {markers.map((m, i) => (
        <NativeMarker
          key={i}
          coordinate={{ latitude: m.latitude, longitude: m.longitude }}
          title={m.title}
          description={m.description}
          pinColor={m.color}
        />
      ))}
      {route && NativePolyline && (
        <NativePolyline
          coordinates={[route.origin, route.destination]}
          strokeColor={route.color ?? '#063970'}
          strokeWidth={4}
        />
      )}
    </NativeMapView>
  );
};

// ─── Exported PlatformMap ─────────────────────────────────────────────────────
export const PlatformMap: React.FC<PlatformMapProps> = (props) => {
  if (Platform.OS === 'web') {
    return <WebMap {...props} />;
  }
  return <NativeMap {...props} />;
};

export default PlatformMap;

// ─── Styles ───────────────────────────────────────────────────────────────────
const webStyles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    position: 'relative',
  } as any,
  iframe: {
    width: '100%',
    height: '100%',
    border: 'none',
    display: 'block',
  } as any,
  openMapBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: '#063970',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  openMapBtnFull: {
    backgroundColor: '#063970',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 16,
  },
  openMapBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  fallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f8fafc',
  },
  fallbackIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  fallbackAddress: {
    fontSize: 15,
    color: '#334155',
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
  fallbackEmpty: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '500',
  },
});
