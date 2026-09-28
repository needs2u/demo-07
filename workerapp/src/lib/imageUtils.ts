// Shared post-capture resize/compress step for every camera/gallery photo
// in this app (KYC docs, vehicle docs, job before/after photos, onboarding
// and profile photos) — each screen picks its own camera/gallery options
// (aspect ratio, front/back camera, etc.) so this deliberately isn't a
// full picker wrapper like customerapp's imagePicker.ts, just the one piece
// that actually matters for memory safety.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Matches customerapp's imagePicker.ts MAX_DIMENSION — a modern phone
// camera photo (commonly 4000x3000/12MP+) was being decoded and held in
// memory at full resolution for the preview <Image> and the eventual
// upload, which crashed the app on lower-RAM Android devices right after
// taking a photo.
const MAX_DIMENSION = 1600;

// Every camera/gallery call site in this app previously passed
// `quality: 0.7`/`0.8` straight to launchCameraAsync/launchImageLibraryAsync.
// That option, when less than 1, makes expo-image-picker decode the
// FULL-resolution bitmap itself (via Glide, with no downsampling — a raw
// CustomTarget defaults to Target.SIZE_ORIGINAL) just to compress it,
// before ever handing a result back to this app — see its native
// MediaHandler.kt: quality !== 1 picks CompressionImageExporter over the
// zero-decode RawImageExporter. Callers should now always pass `quality: 1`
// to the picker itself (skip that risky native pre-compression entirely)
// and call this function afterward instead — it does the resize/compress
// exactly once, at a safe target dimension, instead of the picker doing an
// unsampled full-resolution decode of its own on top.
export const downscaleImage = async (uri: string, compress: number = 0.8): Promise<string> => {
  try {
    const context = ImageManipulator.manipulate(uri);
    const image = await context.resize({ width: MAX_DIMENSION }).renderAsync();
    const result = await image.saveAsync({ compress, format: SaveFormat.JPEG });
    return result.uri;
  } catch (e) {
    // If manipulation fails for any reason, fall back to the original URI
    // rather than losing the photo entirely.
    console.warn('Image downscale failed, using original:', e);
    return uri;
  }
};
