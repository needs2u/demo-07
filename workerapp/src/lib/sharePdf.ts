// Prints HTML to a PDF and opens the share sheet for it (Save to Files /
// Downloads, WhatsApp, email …). Every PDF the app hands out goes through
// here.
//
// expo-print writes its file to cache/Print/, a folder the app is not always
// allowed to read back: in Expo Go it is outside the app's own folders, so
// copying it failed with "Location '…/cache/Print/….pdf' isn't readable", and
// on some phones sharing it directly fails the same way
// (github.com/expo/expo/issues/18887). So the PDF's bytes are asked for
// (base64) and written to the app's own cache under a readable name, and that
// file is shared. The print file is used only if that write fails.
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

// "Ledger - Ravi Kumar" → "Ledger-Ravi-Kumar"
const safeName = (name: string) =>
  String(name || '').replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80) || 'document';

export const sharePdf = async (html: string, fileName: string, dialogTitle = 'Share PDF'): Promise<void> => {
  // No share sheet on the web: the browser's print dialog saves it as PDF.
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const printed = await Print.printToFileAsync({ html, base64: true });
  let file = printed.uri;
  if (printed.base64 && FileSystem.cacheDirectory) {
    const target = `${FileSystem.cacheDirectory}${safeName(fileName)}.pdf`;
    try {
      await FileSystem.writeAsStringAsync(target, printed.base64, { encoding: FileSystem.EncodingType.Base64 });
      file = target;
    } catch {
      // Fall back to the print file itself.
    }
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle });
};
