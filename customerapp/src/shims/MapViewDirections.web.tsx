/**
 * Web shim for react-native-maps-directions.
 * Returns null on web — directions overlay is not shown.
 * Navigation/routing info is handled via Google Maps embed link instead.
 */
const MapViewDirections = (_props: any) => null;
MapViewDirections.displayName = 'MapViewDirections';

export default MapViewDirections;
