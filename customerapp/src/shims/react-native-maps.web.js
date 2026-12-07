// Web stand-in for react-native-maps, which has no web version (it imports
// native-only React Native internals and crashes the web bundle on load).
// metro.config.js points 'react-native-maps' here for web builds only; the
// Android and iOS builds use the real library.
//
// The map area shows a plain placeholder; markers, lines and shapes draw
// nothing, and the map methods screens call through a ref do nothing.
import React, { forwardRef, useImperativeHandle } from 'react';
import { Text, View } from 'react-native';

const noop = () => {};
const resolved = () => Promise.resolve(undefined);

const MapView = forwardRef(function MapView({ style, children }, ref) {
  useImperativeHandle(ref, () => ({
    animateToRegion: noop,
    animateCamera: noop,
    setCamera: noop,
    fitToCoordinates: noop,
    fitToElements: noop,
    fitToSuppliedMarkers: noop,
    getCamera: resolved,
    getMapBoundaries: resolved,
    addressForCoordinate: resolved,
    pointForCoordinate: resolved,
    coordinateForPoint: resolved,
  }));
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', backgroundColor: '#e2e8f0' }, style]}>
      <Text style={{ color: '#64748b', fontSize: 13, fontWeight: '600' }}>Map is available in the mobile app</Text>
      {children ? <View style={{ display: 'none' }}>{children}</View> : null}
    </View>
  );
});

const Nothing = () => null;

export const Marker = Nothing;
export const Callout = Nothing;
export const CalloutSubview = Nothing;
export const Polyline = Nothing;
export const Polygon = Nothing;
export const Circle = Nothing;
export const Overlay = Nothing;
export const Heatmap = Nothing;
export const Geojson = Nothing;
export const UrlTile = Nothing;
export const WMSTile = Nothing;
export const LocalTile = Nothing;
export const AnimatedRegion = class AnimatedRegion {
  constructor(region) { Object.assign(this, region); }
  timing() { return { start: noop }; }
  spring() { return { start: noop }; }
};
export const PROVIDER_DEFAULT = undefined;
export const PROVIDER_GOOGLE = 'google';
export const MAP_TYPES = { STANDARD: 'standard', SATELLITE: 'satellite', HYBRID: 'hybrid', TERRAIN: 'terrain', NONE: 'none', MUTEDSTANDARD: 'mutedStandard' };

MapView.Animated = MapView;
export { MapView };
export default MapView;
