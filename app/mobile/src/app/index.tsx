import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { I18nProvider, useI18n, useLayoutDirection } from '@/lib/i18n';
import { HomeScreen } from '@/screens/HomeScreen';
import { ChatScreen } from '@/screens/ChatScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { useMessenger } from '@/hooks/useMessenger';
import { registerWebRtc } from '@/lib/platform/webrtc';
import { useVoiceNotes } from '@/hooks/useVoiceNotes';
import { pickAttachment } from '@/lib/platform/pickers';

// react-native-webrtc must be registered before any RTCPeerConnection is created.
registerWebRtc();

function App() {
  const messenger = useMessenger();
  const { ready } = useI18n();
  const direction = useLayoutDirection();
  const [showSettings, setShowSettings] = useState(false);
  const voice = useVoiceNotes(messenger);
  // Edge-to-edge is enabled: pad for the status and navigation bars ourselves.
  const insets = useSafeAreaInsets();

  const inRoom = messenger.phase.kind !== 'home';

  const pickImage = useCallback(async () => {
    await pickAttachment(messenger, 'image');
  }, [messenger]);

  const pickFile = useCallback(async () => {
    await pickAttachment(messenger, 'file');
  }, [messenger]);

  // Wait for the persisted language before the first render, so the layout
  // never flashes LTR when Persian was selected.
  if (!ready) return null;

  const screen = showSettings && !inRoom ? (
    <SettingsScreen messenger={messenger} onBack={() => setShowSettings(false)} />
  ) : inRoom ? (
    <ChatScreen
      messenger={messenger}
      voice={voice}
      onPickImage={() => void pickImage()}
      onPickFile={() => void pickFile()}
      onOpenPeers={() => {
        /* Peer list is rendered in the room chip; sheet lands in Phase 3. */
      }}
    />
  ) : (
    <HomeScreen messenger={messenger} onOpenSettings={() => setShowSettings(true)} />
  );

  // Yoga `direction` mirrors every row layout for Persian without an app restart.
  return <View style={{ flex: 1, direction, paddingTop: insets.top, paddingBottom: insets.bottom }}>{screen}</View>;
}

export default function Index() {
  return (
    <I18nProvider>
      <App />
    </I18nProvider>
  );
}
