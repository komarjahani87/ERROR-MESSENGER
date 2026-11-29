/**
 * Single source of truth for the displayed application version.
 *
 * The value comes from the Electron preload (which reads the packaged
 * package.json), so the UI always matches the real app version. The literal
 * fallback is only used when the renderer runs outside Electron (plain web
 * preview); keep it in sync with app/frontend/package.json.
 */
interface ErrorMessengerBridge {
  version?: string;
}

const bridge = (window as unknown as { errorMessenger?: ErrorMessengerBridge }).errorMessenger;

export const APP_VERSION = bridge?.version ?? '1.0.2';
