// Shared "Take Photo / Choose from Gallery" picker — several screens
// (RentalsPostScreen, RentalsEditPropertyScreen, B2BHomeScreen,
// EditB2BBusinessScreen) each had their own gallery-only image picker with
// no way to actually take a photo with the camera; this is the one place
// that logic now lives so every upload field behaves the same way and gets
// camera support at once.
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Platform } from 'react-native';

export interface PickImagesOptions {
  multiple?: boolean;
  allowsEditing?: boolean;
  aspect?: [number, number];
  quality?: number;
}

// 1280px is crisp for any modern phone or tablet display, but requires only
// ~6MB uncompressed memory instead of 400MB+ for 50MP/108MP camera sensors.
const MAX_DIMENSION = 1280;

export const downscaleImage = async (
  uri: string,
  compress: number = 0.75,
  size?: { width?: number; height?: number }
): Promise<string> => {
  const width = size?.width || 0;
  const height = size?.height || 0;
  if (width > 0 && height > 0 && Math.max(width, height) <= MAX_DIMENSION) return uri;
  try {
    const context = ImageManipulator.manipulate(uri);
    const resize = (height > 0 && width > 0)
      ? (height > width ? { height: MAX_DIMENSION } : { width: MAX_DIMENSION })
      : { width: MAX_DIMENSION };
    const image = await context.resize(resize).renderAsync();
    const result = await image.saveAsync({ compress, format: SaveFormat.JPEG });
    return result.uri;
  } catch (e) {
    console.warn('Image downscale failed, using original:', e);
    return uri;
  }
};

const downscaleAll = async (assets: ImagePicker.ImagePickerAsset[], compress: number): Promise<string[]> => {
  const results: string[] = [];
  for (const asset of assets) {
    results.push(await downscaleImage(asset.uri, compress, asset));
  }
  return results;
};

const captureFromCamera = async (options: PickImagesOptions): Promise<string[]> => {
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Camera Access Needed', 'Please allow camera access to take a photo.');
      return [];
    }

    // On high-pixel cameras (50MP/108MP/200MP):
    // 1. Never enable allowsEditing on Android: UCrop tries to load the raw
    //    12000x9000 bitmap into an OpenGL texture, which instantly crashes if
    //    dimensions exceed GL_MAX_TEXTURE_SIZE (4096 or 8192).
    // 2. Set quality to 0.65 max to prevent the camera intent from returning
    //    uncompressed 100MB sensor dumps that trigger Low Memory Killer (LMK).
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: Platform.OS === 'ios' ? !!options.allowsEditing : false,
      aspect: options.aspect,
      quality: options.quality ? Math.min(options.quality, 0.65) : 0.65,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return await downscaleAll(result.assets, options.quality ?? 0.7);
    }

    // Check if Android killed and restored the activity while the camera was active
    if (Platform.OS === 'android') {
      const pending = await ImagePicker.getPendingResultAsync();
      if (pending && 'canceled' in pending && !pending.canceled && pending.assets && pending.assets.length > 0) {
        return await downscaleAll(pending.assets, options.quality ?? 0.7);
      }
    }

    return [];
  } catch (error) {
    console.warn('Error launching camera:', error);
    Alert.alert('Camera Error', 'Could not open camera. Please try again or select from gallery.');
    return [];
  }
};

const pickFromGallery = async (options: PickImagesOptions): Promise<string[]> => {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: !!options.multiple,
      allowsEditing: (options.multiple || Platform.OS === 'android') ? false : options.allowsEditing,
      aspect: options.aspect,
      quality: options.quality ? Math.min(options.quality, 0.75) : 0.75,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) return [];
    return await downscaleAll(result.assets, options.quality ?? 0.7);
  } catch (error) {
    console.warn('Error picking from gallery:', error);
    return [];
  }
};

// A live photo from the camera only (front camera first), e.g. a tenant's
// photo when they sign an agreement. null when cancelled.
export const takeLivePhoto = async (): Promise<string | null> => {
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Camera Access Needed', 'Please allow camera access to take the photo.');
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: false,
      quality: 0.6,
    });
    let assets = !result.canceled ? result.assets : null;
    if (!assets?.length && Platform.OS === 'android') {
      const pending = await ImagePicker.getPendingResultAsync();
      if (pending && 'canceled' in pending && !pending.canceled) assets = pending.assets;
    }
    if (!assets?.length) return null;
    return await downscaleImage(assets[0].uri, 0.7, assets[0]);
  } catch (error) {
    console.warn('Error taking live photo:', error);
    Alert.alert('Camera Error', 'Could not open the camera. Please try again.');
    return null;
  }
};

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
