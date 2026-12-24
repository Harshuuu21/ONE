import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { OneNative, type ScannedReceipt } from '.';

/** Takes or picks a photo and reads it on the phone. Resolves to null when the member backs out. */
export async function photographReceipt(): Promise<ScannedReceipt | null> {
  let path: string | undefined;
  try {
    const photo = await Camera.getPhoto({
      source: CameraSource.Prompt,
      resultType: CameraResultType.Uri,
      quality: 90,
      width: 2000,
      correctOrientation: true,
      saveToGallery: false,
      promptLabelHeader: 'Receipt',
      promptLabelPhoto: 'Choose a photo',
      promptLabelPicture: 'Take a photo',
    });
    path = photo.path;
  } catch (error) {
    if (/cancel/i.test((error as Error).message)) return null;
    throw error;
  }
  return path ? OneNative.readReceipt({ path }) : null;
}
