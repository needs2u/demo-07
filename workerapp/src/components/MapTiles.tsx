import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { UrlTile } from 'react-native-maps';

// Our own builds carry a real Google Maps key (app.json), so Android draws
// Google's base map and iOS draws Apple Maps. Expo Go is a different app with
// its own key and ignores ours; when its Google base map comes out blank grey
// on Android, the maps here cannot be tested. So inside Expo Go on Android the
// base map is hidden and stand-in tiles are drawn instead (Esri's street map:
// OpenStreetMap's own tile server answers app requests with "403 access
// blocked" tiles). Development only; never used in our own builds.
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const USE_STAND_IN_TILES: boolean = Platform.OS === 'android' && IN_EXPO_GO;
const STAND_IN_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

// Pass to <MapView mapType={MAP_TYPE}>
export const MAP_TYPE = USE_STAND_IN_TILES ? ('none' as const) : ('standard' as const);

// First child of every <MapView>
export const MapTiles: React.FC = () =>
  USE_STAND_IN_TILES ? <UrlTile urlTemplate={STAND_IN_TILE_URL} maximumZ={19} tileSize={256} zIndex={-1} /> : null;

// The stand-in tiles need visible credit. Place right after </MapView>.
export const MapAttribution: React.FC = () =>
  USE_STAND_IN_TILES ? (
    <View style={styles.attribution} pointerEvents="none">
      <Text style={styles.attributionText}>Tiles © Esri</Text>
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
