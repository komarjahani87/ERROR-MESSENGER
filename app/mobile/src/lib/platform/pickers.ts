import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as ExpoFileSystem from 'expo-file-system/legacy';
const FileSystem = ExpoFileSystem;
import { MAX_FILE_BYTES } from '@/lib/protocol/signaling';
import { sanitizeFileName } from '@/lib/protocol/storage';
import type { AttachmentKind } from '@/lib/protocol/types';
import type { useMessenger } from '@/hooks/useMessenger';

type Messenger = ReturnType<typeof useMessenger>;

/** Image/video picker or document picker, streamed through the peer link. */
export async function pickAttachment(messenger: Messenger, kind: 'image' | 'file'): Promise<void> {
  try {
    if (kind === 'image') {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.9,
      });
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      const isVideo = asset.type === 'video';
      await sendPicked(messenger, asset.uri, asset.fileName ?? (isVideo ? 'video.mp4' : 'image.jpg'), {
        mimeType: asset.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
        attachmentKind: isVideo ? 'video' : 'image',
      });
      return;
    }

    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    await sendPicked(messenger, asset.uri, sanitizeFileName(asset.name), {
      mimeType: asset.mimeType ?? 'application/octet-stream',
      attachmentKind: 'file',
    });
  } catch (error) {
    messenger.pushLog(`Attachment failed: ${(error as Error).message}`);
  }
}

async function sendPicked(
  messenger: Messenger,
  uri: string,
  name: string,
  meta: { mimeType: string; attachmentKind: AttachmentKind },
): Promise<void> {
  const info = await ExpoFileSystem.getInfoAsync(uri);
  if (!info.exists) return;
  if (info.size > MAX_FILE_BYTES) {
    messenger.pushLog('File too large to send (64 MB limit).');
    return;
  }
  const bytes = await readBytes(uri);
  await messenger.sendFile(bytes, {
    name,
    mimeType: meta.mimeType,
    kind: meta.attachmentKind,
    localUri: uri,
  });
}

async function readBytes(uri: string): Promise<Uint8Array> {
  const content = await ExpoFileSystem.readAsStringAsync(uri, {
    encoding: ExpoFileSystem.EncodingType.Base64,
  });
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
