import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { UrlTile } from 'react-native-maps';

// On Android react-native-maps draws Google Maps, which needs a real (billed)
// Google Maps API key in the build; app.json only has a placeholder, so the
// base map came out blank grey in our own builds (Expo Go has its own key,
// which is why it looked fine in development). Until a real key is added,
// Android hides Google's base map and draws OpenStreetMap tiles instead.
// iOS uses Apple Maps and needs none of this.
const USE_OSM_TILES = Platform.OS === 'android';
const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

// Pass to <MapView mapType={MAP_TYPE}>
export const MAP_TYPE = USE_OSM_TILES ? ('none' as const) : ('standard' as const);

// First child of every <MapView>
export const MapTiles: React.FC = () =>
  USE_OSM_TILES ? <UrlTile urlTemplate={OSM_TILE_URL} maximumZ={19} tileSize={256} zIndex={-1} /> : null;

// OpenStreetMap's licence requires visible credit. Place right after </MapView>.
export const MapAttribution: React.FC = () =>
  USE_OSM_TILES ? (
    <View style={styles.attribution} pointerEvents="none">
      <Text style={styles.attributionText}>© OpenStreetMap contributors</Text>
    </View>
  ) : null;

const styles = StyleSheet.create({
  attribution: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  attributionText: {
    fontSize: 9,
    color: '#475569',
  },
});
