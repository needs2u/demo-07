// Shared "Take Photo / Choose from Gallery" picker — several screens
// (RentalsPostScreen, RentalsEditPropertyScreen, B2BHomeScreen,
// EditB2BBusinessScreen) each had their own gallery-only image picker with
// no way to actually take a photo with the camera; this is the one place
// that logic now lives so every upload field behaves the same way and gets
// camera support at once.
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export interface PickImagesOptions {
  // Camera capture always returns exactly one photo — `multiple` only
  // affects the "Choose from Gallery" branch.
  multiple?: boolean;
  allowsEditing?: boolean;
  aspect?: [number, number];
  quality?: number;
}

const captureFromCamera = async (options: PickImagesOptions): Promise<string[]> => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Camera Access Needed', 'Please allow camera access to take a photo.');
    return [];
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: options.allowsEditing,
    aspect: options.aspect,
    quality: options.quality ?? 0.7,
  });
  return result.canceled ? [] : result.assets.map((a) => a.uri);
};

const pickFromGallery = async (options: PickImagesOptions): Promise<string[]> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Photo Access Needed', 'Please allow photo library access to choose a photo.');
    return [];
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: !!options.multiple,
    // expo-image-picker doesn't support allowsEditing alongside multi-select.
    allowsEditing: options.multiple ? false : options.allowsEditing,
    aspect: options.aspect,
    quality: options.quality ?? 0.7,
  });
  return result.canceled ? [] : result.assets.map((a) => a.uri);
};

// Resolves to an array of local file URIs — empty if the user cancels at
// any point (the action sheet itself, the camera, or the gallery picker).
export function pickImages(options: PickImagesOptions = {}): Promise<string[]> {
  return new Promise((resolve) => {
    Alert.alert(
      'Add Photo',
      'Take a new photo or choose from your gallery',
      [
        { text: 'Take Photo', onPress: () => captureFromCamera(options).then(resolve) },
        { text: 'Choose from Gallery', onPress: () => pickFromGallery(options).then(resolve) },
        { text: 'Cancel', style: 'cancel', onPress: () => resolve([]) },
      ],
      { cancelable: true, onDismiss: () => resolve([]) }
    );
  });
}
