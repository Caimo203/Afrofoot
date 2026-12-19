import { useMemo, useState } from 'react';
import { AdminView } from './components/admin/AdminView';
import { OverlayView } from './components/overlay/OverlayView';
import { useBroadcastSync } from './hooks/useBroadcastSync';
import { OverlayOrientation } from './types/broadcast';

export default function App() {
  const urlConfig = useMemo<{
    viewMode: 'admin' | 'overlay';
    roomId: string;
    forcedOrientation?: OverlayOrientation;
  }>(() => {
    if (typeof window === 'undefined') {
      return { viewMode: 'admin', roomId: 'live' };
    }
    const params = new URLSearchParams(window.location.search);
    const viewMode = params.get('view') === 'overlay' ? 'overlay' : 'admin';
    const rawRoom = params.get('room') || 'live';
    const roomId = /^[a-zA-Z0-9_-]{1,40}$/.test(rawRoom) ? rawRoom : 'live';
    const fmt = params.get('format');
    const forcedOrientation: OverlayOrientation | undefined =
      fmt === 'portrait'
        ? 'portrait'
        : fmt === 'landscape'
        ? 'landscape'
        : undefined;

    return { viewMode, roomId, forcedOrientation };
  }, []);

  const [inAppOverlay, setInAppOverlay] = useState(false);

  const {
    state,
    updateState,
    replaceState,
    triggerAlert,
    clearAlert,
    triggerSound,
    triggerCustomSound,
    forcePushState,
    connectMatchOnServer,
    triggerServerSyncNow,
    serverConnected,
    overlayClients,
    adminClients,
    syncHealth,
    syncLogs,
  } = useBroadcastSync(urlConfig.viewMode, urlConfig.roomId);

  if (urlConfig.viewMode === 'overlay') {
    return (
      <OverlayView
        state={state}
        forcedOrientation={urlConfig.forcedOrientation}
      />
    );
  }

  if (inAppOverlay) {
    return (
      <OverlayView
        state={state}
        updateState={updateState}
        onExitDirectOverlay={() => setInAppOverlay(false)}
      />
    );
  }

  return (
    <AdminView
      state={state}
      roomId={urlConfig.roomId}
      serverConnected={serverConnected}
      overlayClients={overlayClients}
      adminClients={adminClients}
      syncHealth={syncHealth}
      syncLogs={syncLogs}
      connectMatchOnServer={connectMatchOnServer}
      triggerServerSyncNow={triggerServerSyncNow}
      updateState={updateState}
      replaceState={replaceState}
      triggerAlert={triggerAlert}
      clearAlert={clearAlert}
      triggerSound={triggerSound}
      triggerCustomSound={triggerCustomSound}
      forcePushState={forcePushState}
      onOpenDirectOverlay={() => {
        forcePushState();
        setInAppOverlay(true);
      }}
    />
  );
}
