import Constants from 'expo-constants';

// Key for Google's Places web service (address search). Same key as the map,
// taken from app.json through app.config.js; an EXPO_PUBLIC_ variable overrides it.
export const GOOGLE_PLACES_API_KEY: string =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
  process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ||
  Constants.expoConfig?.extra?.googleMapsApiKey ||
  '';

// The key is restricted to our Android apps in Google Cloud. Plain HTTP calls
// are refused ("not authorized to use this API key") unless they name an app
// registered on the key: package name + SHA-1 of its signing certificate
// (no colons). This is the upload-key SHA-1 of com.needs2u.customer.
export const GOOGLE_PLACES_HEADERS = {
  'X-Android-Package': 'com.needs2u.customer',
  'X-Android-Cert': 'D8338E0F5A41D5924022D8FFD38F3E8878CD68E8',
};
