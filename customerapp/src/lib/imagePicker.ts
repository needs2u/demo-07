// Shared "Take Photo / Choose from Gallery" picker — several screens
// (RentalsPostScreen, RentalsEditPropertyScreen, B2BHomeScreen,
// EditB2BBusinessScreen) each had their own gallery-only image picker with
// no way to actually take a photo with the camera; this is the one place
// that logic now lives so every upload field behaves the same way and gets
// camera support at once.
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert } from 'react-native';

export interface PickImagesOptions {
  // Camera capture always returns exactly one photo — `multiple` only
  // affects the "Choose from Gallery" branch.
  multiple?: boolean;
  allowsEditing?: boolean;
  aspect?: [number, number];
  quality?: number;
}

// The `quality` option above only controls JPEG compression, not pixel
// dimensions — a modern phone camera photo (commonly 4000x3000/12MP+) was
// still being decoded and held in memory at full resolution for the
// preview <Image> and the eventual upload. On lower-RAM Android devices
// this repeatedly crashed the app straight back to the home screen right
// after taking a photo in B2B/Rentals — consistently on affected devices,
// never on higher-RAM ones, which is exactly what an OOM bitmap decode
// looks like. Downscaling to a sane max dimension here, in the one shared
// picker every photo field in the app calls through, fixes it everywhere
// at once instead of per-screen.
const MAX_DIMENSION = 1600;

// Exported for the handful of screens (e.g. EditProfileScreen's avatar
// capture) that need a bespoke camera/gallery flow of their own — front
// camera only, no "gallery vs camera" chooser — but still need this same
// resize/compress step instead of duplicating it.
// Pass the picker asset's width/height when known: a photo already within
// MAX_DIMENSION then skips the native decode entirely, and a portrait photo
// is capped on its long (height) side instead of only its width.
export const downscaleImage = async (
  uri: string,
  compress: number = 0.8,
  size?: { width?: number; height?: number }
): Promise<string> => {
  const width = size?.width || 0;
  const height = size?.height || 0;
  if (width > 0 && height > 0 && Math.max(width, height) <= MAX_DIMENSION) return uri;
  try {
    const context = ImageManipulator.manipulate(uri);
    const resize = height > width ? { height: MAX_DIMENSION } : { width: MAX_DIMENSION };
    const image = await context.resize(resize).renderAsync();
    const result = await image.saveAsync({ compress, format: SaveFormat.JPEG });
    return result.uri;
  } catch (e) {
    // If manipulation fails for any reason, fall back to the original URI
    // rather than losing the photo entirely — better a possible OOM risk
    // than silently dropping a photo the user just took.
    console.warn('Image downscale failed, using original:', e);
    return uri;
  }
};

// Was Promise.all(uris.map(downscale)) — with a multi-select gallery pick,
// this ran every photo's native resize/decode operation at once. That's
// the same "concurrent burst under memory pressure" pattern that caused
// the AsyncStorage crash (see useStore.ts's cacheWriteQueue), just in the
// image-manipulation native module instead — several simultaneous
// full-resolution decodes right after a camera-triggered low-memory
// condition. Doing them one at a time removes that spike; each resize is
// fast on its own; so total time barely changes, but peak memory used at
// any one instant does.
const downscaleAll = async (assets: ImagePicker.ImagePickerAsset[], compress: number): Promise<string[]> => {
  const results: string[] = [];
  for (const asset of assets) {
    results.push(await downscaleImage(asset.uri, compress, asset));
  }
  return results;
};

// expo-image-picker's own `quality` option (when < 1) makes IT decode the
// full-resolution bitmap itself first, to compress before ever handing the
// result back to us — see its native MediaHandler.kt: quality !== 1 picks
// CompressionImageExporter, which loads the entire original image into a
// Bitmap via Glide with no downsampling (a raw CustomTarget defaults to
// Target.SIZE_ORIGINAL) before compressing it. Since we ALSO run our own
// resize/decode below right after, a `quality` here of anything but 1
// meant every capture did that same expensive full-resolution decode
// TWICE — once inside expo-image-picker's own compression, once inside
// our downscale() — doubling the exact OOM risk this file's downscaling
// was written to fix, on the exact devices it was meant to protect.
// quality: 1 (MAXIMUM_QUALITY) makes it use RawImageExporter instead — a
// plain file copy, no bitmap decode at all — leaving downscale() below as
// the only decode that happens. This doesn't eliminate the underlying
// risk (that single remaining decode still isn't sample-downscaled at the
// native layer, so an extreme sensor resolution on a very low-RAM device
// could still OOM there), but it removes the redundant, avoidable half of
// it. `options.quality` is still honored — just applied once, as the
// final JPEG compression level in downscale()'s saveAsync, instead of
// being wasted on a redundant native pre-compression pass.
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
    quality: 1,
  });
  if (result.canceled) return [];
  return downscaleAll(result.assets, options.quality ?? 0.7);
};

// No permission needed: launchImageLibraryAsync opens the system photo
// picker (Android Photo Picker / iOS PHPicker), which only hands back the
// photos the user picks. READ_MEDIA_* are blocked in app.json.
const pickFromGallery = async (options: PickImagesOptions): Promise<string[]> => {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: !!options.multiple,
    // expo-image-picker doesn't support allowsEditing alongside multi-select.
    allowsEditing: options.multiple ? false : options.allowsEditing,
    aspect: options.aspect,
    quality: 1,
  });
  if (result.canceled) return [];
  return downscaleAll(result.assets, options.quality ?? 0.7);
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
