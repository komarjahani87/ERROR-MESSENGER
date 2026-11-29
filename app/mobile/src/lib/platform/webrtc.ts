/**
 * react-native-webrtc needs its globals registered in the JS runtime before any
 * RTCPeerConnection is constructed. react-native-webrtc's install() wires
 * RTCPeerConnection, RTCSessionDescription and RTCIceCandidate onto the global
 * scope; we call it defensively once at app start.
 */
export function registerWebRtc(): void {
  const w = globalThis as unknown as {
    RTCPeerConnection?: unknown;
    webRTCPolyfill?: unknown;
  };
  if (w.RTCPeerConnection) return;
  try {
   
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const webRTC = require('react-native-webrtc');
    webRTC.registerGlobals?.();
  } catch {
    // Native module not available (e.g. web preview); screens stay functional.
  }
}
