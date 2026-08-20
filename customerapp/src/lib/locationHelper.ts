import * as Location from 'expo-location';

export interface ReverseGeocodeResult {
  city: string;
  fullAddress: string;
  postalCode?: string;
}

export const reverseGeocodeCoords = async (latitude: number, longitude: number): Promise<ReverseGeocodeResult> => {
  // 1. Try Google Maps Geocoding API first (Official & highly accurate)
  try {
    const googleKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || 'AIzaSyCVgyRUsxWOLeaGWqncA4n4X2iLFCPdQyc';
    if (googleKey) {
      const gRes = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${googleKey}`);
      const gData = await gRes.json();
      if (gData.status === 'OK' && gData.results && gData.results.length > 0) {
        const result = gData.results[0];
        const formatted = result.formatted_address || '';
        let city = '';
        let sublocality = '';
        let postalCode = '';
        
        for (const comp of result.address_components || []) {
          if (comp.types.includes('sublocality') || comp.types.includes('sublocality_level_1')) {
            sublocality = comp.long_name;
          }
          if (comp.types.includes('locality')) {
            city = comp.long_name;
          } else if (!city && comp.types.includes('administrative_area_level_2')) {
            city = comp.long_name;
          }
          if (comp.types.includes('postal_code')) {
            postalCode = comp.long_name;
          }
        }
        const displayCity = sublocality || city || formatted.split(',')[0] || 'Madhapur, Hyderabad';
        return { 
          city: displayCity, 
          fullAddress: formatted || `${displayCity}, Hyderabad`,
          postalCode
        };
      }
    }
  } catch (e) {
    console.warn('Google reverse geocode error:', e);
  }

  // 2. Try LocationIQ API
  try {
    const locIqKey = process.env.EXPO_PUBLIC_LOCATIONIQ_API_KEY || 'pk.0722a4505f013d5a176fb9741005a767';
    if (locIqKey) {
      const liqRes = await fetch(`https://us1.locationiq.com/v1/reverse?key=${locIqKey}&lat=${latitude}&lon=${longitude}&format=json`);
      const liqData = await liqRes.json();
      if (liqData && liqData.display_name) {
        const addr = liqData.address || {};
        const city = addr.suburb || addr.neighbourhood || addr.city || addr.town || addr.county || 'Madhapur, Hyderabad';
        return { 
          city, 
          fullAddress: liqData.display_name,
          postalCode: addr.postcode 
        };
      }
    }
  } catch (e) {
    console.warn('LocationIQ reverse geocode error:', e);
  }

  // 3. Try BigDataCloud reverse geocode
  try {
    const bdcRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
    const bdcData = await bdcRes.json();
    if (bdcData && (bdcData.locality || bdcData.city)) {
      const city = bdcData.locality || bdcData.city || bdcData.principalSubdivision || 'Madhapur, Hyderabad';
      const fullAddress = [bdcData.locality, bdcData.city, bdcData.principalSubdivision, bdcData.postcode].filter(Boolean).join(', ');
      return { 
        city, 
        fullAddress: fullAddress || `${city}, Hyderabad`,
        postalCode: bdcData.postcode
      };
    }
  } catch (e) {
    console.warn('BigDataCloud reverse geocode error:', e);
  }

  // 4. Try Expo Location native reverseGeocodeAsync
  try {
    const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (geocode && geocode.length > 0) {
      const g = geocode[0];
      const city = g.district || g.subregion || g.city || g.region || 'Madhapur, Hyderabad';
      const parts = [g.name, g.street, g.subregion, g.district, g.city, g.region, g.postalCode].filter(Boolean);
      const fullAddress = parts.length > 0 ? parts.join(', ') : `${city}, Hyderabad`;
      return { city, fullAddress, postalCode: g.postalCode || undefined };
    }
  } catch (e) {
    console.warn('Expo reverse geocode error:', e);
  }

  // 5. Ultimate Fallback
  return { 
    city: 'Madhapur, Hyderabad', 
    fullAddress: 'Madhapur, Hitech City, Hyderabad, 500081',
    postalCode: '500081'
  };
};
