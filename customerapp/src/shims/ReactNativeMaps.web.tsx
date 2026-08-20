/**
 * Web shim for react-native-maps.
 * Metro resolves this file on web builds via the resolver alias in metro.config.js.
 * All components render null/empty View on web — use PlatformMap for real map display.
 */
import React from 'react';
import { View } from 'react-native';

// Stub MapView — renders an empty View on web
const MapView = React.forwardRef((_props: any, _ref: any) => <View />);
MapView.displayName = 'MapView';

const Marker = (_props: any) => null;
const Polyline = (_props: any) => null;
const Circle = (_props: any) => null;
const Polygon = (_props: any) => null;
const Callout = (_props: any) => null;
const UrlTile = (_props: any) => null;

export const PROVIDER_DEFAULT = null;
export const PROVIDER_GOOGLE = 'google';

export { Marker, Polyline, Circle, Polygon, Callout, UrlTile };
export default MapView;
