import NetInfo from '@react-native-community/netinfo';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { pullChanges } from '@/lib/sync/pull';
import { flushOutbox } from '@/lib/sync/push';
import type { SyncStatus } from '@/lib/sync/types';
import type { Cow } from '@/types/cattle';

const FOREGROUND_SYNC_INTERVAL_MS = 2 * 60 * 1000;

// NetInfo's active reachability probe (a periodic HEAD ping) has no useful target in this app —
// on web it would otherwise hammer our own dev/prod origin. `isConnected` alone is enough signal.
NetInfo.configure({ reachabilityShouldRun: () => false });

const SyncStatusContext = createContext<SyncStatus>({ state: 'idle' });

/** Set by the mounted SyncEngineProvider; lets store mutations (`cattle-store.tsx`) nudge a sync right after enqueueing. */
let trigger: (() => void) | null = null;

export function requestSync() {
  trigger?.();
}

export function SyncEngineProvider({
  userId,
  getCattle,
  applyRemoteSnapshot,
  children,
}: {
  userId: string | null;
  getCattle: () => Cow[];
  applyRemoteSnapshot: (cattle: Cow[]) => void;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<SyncStatus>({ state: 'idle' });
  const isRunningRef = useRef(false);
  const rerunPendingRef = useRef(false);
  const wasOfflineRef = useRef(false);

  const runSync = useCallback(async () => {
    if (!userId) return;
    if (isRunningRef.current) {
      rerunPendingRef.current = true;
      return;
    }
    isRunningRef.current = true;
    try {
      // Deliberately ignore `isInternetReachable`: with active reachability probing disabled (see
      // NetInfo.configure below), that field is forced to `false` rather than left `null`/unknown,
      // which would make this permanently look offline. `isConnected` alone is the right signal here.
      const net = await NetInfo.fetch();
      if (net.isConnected === false) {
        setStatus({ state: 'offline' });
        return;
      }
      setStatus({ state: 'syncing' });
      const pushResult = await flushOutbox(userId);
      const merged = await pullChanges(userId, getCattle());
      applyRemoteSnapshot(merged);
      if (pushResult.failures.length > 0) {
        setStatus({ state: 'error', count: pushResult.failures.length, message: pushResult.failures[0].error });
      } else {
        setStatus({ state: 'idle' });
      }
    } catch (error) {
      setStatus({ state: 'error', count: 1, message: error instanceof Error ? error.message : String(error) });
    } finally {
      isRunningRef.current = false;
      if (rerunPendingRef.current) {
        rerunPendingRef.current = false;
        runSync();
      }
    }
  }, [userId, getCattle, applyRemoteSnapshot]);

  useEffect(() => {
    trigger = userId ? runSync : null;
    return () => {
      if (trigger === runSync) trigger = null;
    };
  }, [userId, runSync]);

  useEffect(() => {
    if (!userId) return;
    runSync();

    // Only sync on an actual offline→online transition (isConnected only — see the note in runSync
    // about why isInternetReachable isn't part of this check).
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const isOnline = !!state.isConnected;
      if (isOnline && wasOfflineRef.current) runSync();
      wasOfflineRef.current = !isOnline;
    });
    const appStateSubscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') runSync();
    });
    const interval = setInterval(runSync, FOREGROUND_SYNC_INTERVAL_MS);

    return () => {
      unsubscribeNet();
      appStateSubscription.remove();
      clearInterval(interval);
    };
  }, [userId, runSync]);

  return <SyncStatusContext.Provider value={status}>{children}</SyncStatusContext.Provider>;
}

export function useSyncStatus(): SyncStatus {
  return useContext(SyncStatusContext);
}
