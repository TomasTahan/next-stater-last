import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useQueryClient, QueryKey } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
  REALTIME_POSTGRES_CHANGES_LISTEN_EVENT,
} from "@supabase/supabase-js";

// ============================================================================
// TYPES
// ============================================================================

type PostgresChangeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

type RealtimePayload<T extends Record<string, any> = Record<string, any>> =
  RealtimePostgresChangesPayload<T>;

type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

/**
 * Strategy for handling realtime changes
 * - 'invalidate': Invalidates the query, triggering a refetch (simpler, extra request)
 * - 'update': Directly updates the cache with the payload (more efficient, no extra request)
 */
type UpdateStrategy = "invalidate" | "update";

/**
 * Configuration for retry behavior
 */
interface RetryConfig {
  /** Enable automatic retry on connection failure (default: true) */
  enabled?: boolean;
  /** Maximum number of retry attempts (default: 5) */
  maxAttempts?: number;
  /** Base delay in milliseconds for exponential backoff (default: 1000) */
  baseDelayMs?: number;
  /** Maximum delay in milliseconds (default: 30000) */
  maxDelayMs?: number;
}

/**
 * Configuration for heartbeat/connection health check
 */
interface HeartbeatConfig {
  /** Enable heartbeat checks (default: true) */
  enabled?: boolean;
  /** Interval in milliseconds between heartbeat checks (default: 30000) */
  intervalMs?: number;
}

/**
 * Configuration for a single table subscription
 */
interface TableSubscription<T extends Record<string, unknown>> {
  /** Table name to subscribe to */
  table: string;
  /** Schema name (defaults to 'public') */
  schema?: string;
  /** Events to listen to */
  event?: PostgresChangeEvent;
  /** Optional filter (e.g., 'user_id=eq.123') */
  filter?: string;
  /**
   * The query key to invalidate/update when changes occur.
   * Can be a function that receives the payload to generate dynamic keys.
   */
  queryKey: QueryKey | ((payload: RealtimePayload<T>) => QueryKey);
  /**
   * Primary key field name for identifying records (defaults to 'id')
   */
  primaryKey?: keyof T;
  /**
   * Custom handler for updating the cache directly.
   * Only used when strategy is 'update'.
   * If not provided, a default handler will be used.
   */
  onUpdate?: (
    oldData: T[] | undefined,
    payload: RealtimePayload<T>
  ) => T[] | undefined;
}

/**
 * Configuration options for the useSupabaseRealtime hook
 */
interface UseSupabaseRealtimeOptions<T extends Record<string, unknown>> {
  /**
   * Array of table subscriptions to set up.
   * Allows subscribing to multiple tables with a single channel.
   */
  subscriptions: TableSubscription<T>[];
  /**
   * Unique channel name (defaults to auto-generated based on tables)
   */
  channelName?: string;
  /**
   * Strategy for handling changes (defaults to 'invalidate')
   */
  strategy?: UpdateStrategy;
  /**
   * Show toast notifications for connection status changes
   */
  showNotifications?: boolean;
  /**
   * Custom notification messages
   */
  notificationMessages?: {
    connected?: string;
    disconnected?: string;
    error?: string;
    reconnecting?: string;
  };
  /**
   * Callback when connection status changes
   */
  onConnectionChange?: (isConnected: boolean) => void;
  /**
   * Callback when any realtime event is received
   */
  onRealtimeEvent?: (payload: RealtimePayload<T>) => void;
  /**
   * Whether to reconnect when the tab becomes visible again (default: true)
   */
  reconnectOnFocus?: boolean;
  /**
   * Enable debug logging
   */
  debug?: boolean;
  /**
   * Retry configuration for automatic reconnection on failure
   */
  retry?: RetryConfig;
  /**
   * Heartbeat configuration for detecting zombie connections
   */
  heartbeat?: HeartbeatConfig;
}

/**
 * Return type of the useSupabaseRealtime hook
 */
interface UseSupabaseRealtimeReturn {
  /** Whether the realtime connection is active */
  isConnected: boolean;
  /** Current connection status */
  status: ConnectionStatus;
  /** Number of retry attempts made */
  retryCount: number;
  /** Manually reconnect to the channel */
  reconnect: () => void;
  /** Manually disconnect from the channel */
  disconnect: () => void;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Calculate delay with exponential backoff and jitter
 */
function calculateBackoffDelay(
  attempt: number,
  baseDelay: number,
  maxDelay: number
): number {
  // Exponential backoff: baseDelay * 2^attempt
  const exponentialDelay = baseDelay * Math.pow(2, attempt);
  // Add jitter (±25%) to prevent thundering herd
  const jitter = exponentialDelay * 0.25 * (Math.random() * 2 - 1);
  const delay = exponentialDelay + jitter;
  return Math.min(delay, maxDelay);
}

// ============================================================================
// DEFAULT UPDATE HANDLERS
// ============================================================================

/**
 * Default handler for updating cache when strategy is 'update'
 */
function defaultUpdateHandler<T extends Record<string, unknown>>(
  oldData: T[] | undefined,
  payload: RealtimePayload<T>,
  primaryKey: keyof T = "id" as keyof T
): T[] | undefined {
  if (!oldData) return oldData;

  const eventType = payload.eventType;

  switch (eventType) {
    case "INSERT": {
      const newRecord = payload.new as T;
      // Check if record already exists (avoid duplicates)
      const exists = oldData.some(
        (item) => item[primaryKey] === newRecord[primaryKey]
      );
      if (exists) {
        // Update existing record instead
        return oldData.map((item) =>
          item[primaryKey] === newRecord[primaryKey] ? newRecord : item
        );
      }
      return [...oldData, newRecord];
    }

    case "UPDATE": {
      const updatedRecord = payload.new as T;
      return oldData.map((item) =>
        item[primaryKey] === updatedRecord[primaryKey] ? updatedRecord : item
      );
    }

    case "DELETE": {
      const deletedRecord = payload.old as Partial<T>;
      return oldData.filter(
        (item) => item[primaryKey] !== deletedRecord[primaryKey]
      );
    }

    default:
      return oldData;
  }
}

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

/**
 * A generic hook for subscribing to Supabase Realtime changes
 * with React Query integration.
 *
 * Features:
 * - Automatic retry with exponential backoff
 * - Heartbeat for detecting zombie connections
 * - Proper cleanup and reconnection on visibility change
 *
 * @example
 * // Basic usage with invalidation strategy
 * const { isConnected } = useSupabaseRealtime({
 *   subscriptions: [
 *     { table: 'properties', queryKey: ['properties'] }
 *   ]
 * });
 *
 * @example
 * // With retry and heartbeat configuration
 * const { isConnected, retryCount } = useSupabaseRealtime({
 *   subscriptions: [
 *     { table: 'properties', queryKey: ['properties'] }
 *   ],
 *   retry: { maxAttempts: 10, baseDelayMs: 2000 },
 *   heartbeat: { intervalMs: 15000 }
 * });
 */
export function useSupabaseRealtime<T extends Record<string, unknown>>(
  options: UseSupabaseRealtimeOptions<T>
): UseSupabaseRealtimeReturn {
  const {
    subscriptions,
    channelName,
    strategy = "invalidate",
    showNotifications = false,
    notificationMessages = {},
    onConnectionChange,
    onRealtimeEvent,
    reconnectOnFocus = true,
    debug = false,
    retry: retryConfig = {},
    heartbeat: heartbeatConfig = {},
  } = options;

  // Merge with defaults
  const retry: Required<RetryConfig> = {
    enabled: retryConfig.enabled ?? true,
    maxAttempts: retryConfig.maxAttempts ?? 5,
    baseDelayMs: retryConfig.baseDelayMs ?? 1000,
    maxDelayMs: retryConfig.maxDelayMs ?? 30000,
  };

  const heartbeat: Required<HeartbeatConfig> = {
    enabled: heartbeatConfig.enabled ?? true,
    intervalMs: heartbeatConfig.intervalMs ?? 30000,
  };

  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [retryCount, setRetryCount] = useState(0);

  const supabase = createClient();
  const queryClient = useQueryClient();

  // =====================================================================
  // MEMOIZE SUBSCRIPTIONS to prevent infinite re-renders
  // The subscriptions array is recreated on every render, so we need to
  // create a stable reference based on the actual subscription values
  // =====================================================================
  const subscriptionsKey = useMemo(() => {
    return JSON.stringify(
      subscriptions.map((s) => ({
        table: s.table,
        schema: s.schema ?? "public",
        event: s.event ?? "*",
        filter: s.filter,
        // Note: queryKey and callbacks can't be serialized, but they rarely change
      }))
    );
  }, [subscriptions]);

  // Store subscriptions in a ref to access the latest version without triggering re-renders
  const subscriptionsRef = useRef(subscriptions);
  subscriptionsRef.current = subscriptions;

  // Store callbacks in refs to avoid stale closures
  const onConnectionChangeRef = useRef(onConnectionChange);
  onConnectionChangeRef.current = onConnectionChange;

  const onRealtimeEventRef = useRef(onRealtimeEvent);
  onRealtimeEventRef.current = onRealtimeEvent;

  // Refs for stable references and avoiding stale closures
  const channelRef = useRef<RealtimeChannel | null>(null);
  const statusRef = useRef<ConnectionStatus>(status);
  const retryCountRef = useRef(retryCount);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastHeartbeatRef = useRef<number>(Date.now());
  const isUnmountingRef = useRef(false);

  // Keep refs in sync with state
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    retryCountRef.current = retryCount;
  }, [retryCount]);

  const log = useCallback(
    (...args: unknown[]) => {
      if (debug) {
        console.log("[useSupabaseRealtime]", ...args);
      }
    },
    [debug]
  );

  // Generate channel name from subscriptions if not provided
  // Use subscriptionsRef to avoid recreating this on every render
  const resolvedChannelName = useMemo(() => {
    return (
      channelName ||
      `realtime-${subscriptionsRef.current.map((s) => s.table).join("-")}`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, subscriptionsKey]);

  // Clear retry timeout
  const clearRetryTimeout = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  // Clear heartbeat interval
  const clearHeartbeatInterval = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
  }, []);

  // Handle realtime changes
  const handleRealtimeChange = useCallback(
    (payload: RealtimePayload<T>, subscription: TableSubscription<T>) => {
      log("Change received:", payload.eventType, payload);

      // Update last heartbeat time (we received data, connection is alive)
      lastHeartbeatRef.current = Date.now();

      // Call the general event callback (use ref to avoid stale closure)
      onRealtimeEventRef.current?.(payload);

      // Resolve the query key (can be static or dynamic)
      const queryKey =
        typeof subscription.queryKey === "function"
          ? subscription.queryKey(payload)
          : subscription.queryKey;

      if (strategy === "invalidate") {
        // Simple invalidation - React Query will refetch
        log("Invalidating query:", queryKey);
        queryClient.invalidateQueries({ queryKey });
      } else {
        // Direct cache update
        log("Updating cache directly for:", queryKey);
        const primaryKey = subscription.primaryKey || ("id" as keyof T);
        const updateFn = subscription.onUpdate || defaultUpdateHandler;

        queryClient.setQueryData<T[]>(queryKey, (oldData) =>
          updateFn(oldData, payload, primaryKey)
        );
      }
    },
    [strategy, queryClient, log]
  );

  // Cleanup channel
  const cleanupChannel = useCallback(() => {
    if (channelRef.current) {
      log("Cleaning up channel...");
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    clearHeartbeatInterval();
  }, [supabase, log, clearHeartbeatInterval]);

  // Forward declaration for mutual recursion
  const scheduleRetryRef = useRef<() => void>(() => {});

  // Setup realtime connection
  const setupRealtimeConnection = useCallback(() => {
    if (isUnmountingRef.current) {
      log("Component unmounting, skipping setup");
      return;
    }

    if (channelRef.current) {
      log("Channel already exists, skipping setup");
      return;
    }

    log("Setting up realtime connection...");
    setStatus("connecting");

    let channel = supabase.channel(resolvedChannelName);

    // Add all subscriptions to the channel (use ref for stable reference)
    for (const subscription of subscriptionsRef.current) {
      const { table, schema = "public", event = "*", filter } = subscription;

      const subscriptionConfig: {
        event: REALTIME_POSTGRES_CHANGES_LISTEN_EVENT;
        schema: string;
        table: string;
        filter?: string;
      } = {
        event: event as REALTIME_POSTGRES_CHANGES_LISTEN_EVENT,
        schema,
        table,
      };

      if (filter) {
        subscriptionConfig.filter = filter;
      }

      log("Adding subscription:", subscriptionConfig);

      channel = channel.on(
        // @ts-ignore
        "postgres_changes",
        subscriptionConfig,
        (payload: RealtimePostgresChangesPayload<T>) =>
          handleRealtimeChange(payload as RealtimePayload<T>, subscription)
      );
    }

    // Subscribe and handle status
    channel.subscribe((subscriptionStatus) => {
      log("Subscription status:", subscriptionStatus);

      if (subscriptionStatus === "SUBSCRIBED") {
        setStatus("connected");
        setRetryCount(0); // Reset retry count on successful connection
        lastHeartbeatRef.current = Date.now();
        onConnectionChangeRef.current?.(true);

        if (showNotifications) {
          toast.success(
            notificationMessages.connected ||
              "Conexión en tiempo real establecida"
          );
        }

        // Invalidate all queries on connection to sync any missed changes
        log("Connection established, invalidating queries to sync...");
        for (const subscription of subscriptionsRef.current) {
          const queryKey =
            typeof subscription.queryKey === "function"
              ? subscription.queryKey({} as RealtimePayload<T>)
              : subscription.queryKey;
          queryClient.invalidateQueries({ queryKey });
        }

        // Start heartbeat monitoring
        if (heartbeat.enabled) {
          clearHeartbeatInterval();
          heartbeatIntervalRef.current = setInterval(() => {
            const timeSinceLastHeartbeat =
              Date.now() - lastHeartbeatRef.current;
            log(
              "Heartbeat check - time since last activity:",
              timeSinceLastHeartbeat
            );

            // If no activity for 2x heartbeat interval, consider connection dead
            if (timeSinceLastHeartbeat > heartbeat.intervalMs * 2) {
              log("Connection appears dead, triggering reconnect...");
              if (showNotifications) {
                toast.warning("Reconectando conexión en tiempo real...");
              }
              cleanupChannel();
              clearRetryTimeout();
              scheduleRetryRef.current();
            }
          }, heartbeat.intervalMs);
        }
      } else if (subscriptionStatus === "CLOSED") {
        setStatus("disconnected");
        onConnectionChangeRef.current?.(false);
        clearHeartbeatInterval();

        if (showNotifications) {
          toast.error(
            notificationMessages.disconnected ||
              "Conexión en tiempo real cerrada"
          );
        }
      } else if (subscriptionStatus === "CHANNEL_ERROR") {
        setStatus("error");
        onConnectionChangeRef.current?.(false);
        clearHeartbeatInterval();

        if (showNotifications) {
          toast.error(
            notificationMessages.error || "Error en la conexión en tiempo real"
          );
        }

        // Trigger retry on error
        if (retry.enabled && !isUnmountingRef.current) {
          cleanupChannel();
          scheduleRetryRef.current();
        }
      }
    });

    channelRef.current = channel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    supabase,
    resolvedChannelName,
    subscriptionsKey, // Use stable key instead of subscriptions array
    handleRealtimeChange,
    showNotifications,
    notificationMessages.connected,
    notificationMessages.disconnected,
    notificationMessages.error,
    log,
    heartbeat.enabled,
    heartbeat.intervalMs,
    retry.enabled,
    cleanupChannel,
    clearHeartbeatInterval,
    clearRetryTimeout,
  ]);

  // Schedule retry with exponential backoff
  const scheduleRetry = useCallback(() => {
    if (isUnmountingRef.current) {
      log("Component unmounting, skipping retry");
      return;
    }

    const currentRetryCount = retryCountRef.current;

    if (!retry.enabled || currentRetryCount >= retry.maxAttempts) {
      log(
        "Max retry attempts reached or retry disabled:",
        currentRetryCount,
        "/",
        retry.maxAttempts
      );
      setStatus("error");
      return;
    }

    const delay = calculateBackoffDelay(
      currentRetryCount,
      retry.baseDelayMs,
      retry.maxDelayMs
    );
    log(
      `Scheduling retry ${currentRetryCount + 1}/${
        retry.maxAttempts
      } in ${delay}ms`
    );

    if (showNotifications) {
      toast.info(
        notificationMessages.reconnecting ||
          `Reconectando en ${Math.round(delay / 1000)}s...`
      );
    }

    setRetryCount((prev) => prev + 1);

    clearRetryTimeout();
    retryTimeoutRef.current = setTimeout(() => {
      if (!isUnmountingRef.current) {
        setupRealtimeConnection();
      }
    }, delay);
  }, [
    retry.enabled,
    retry.maxAttempts,
    retry.baseDelayMs,
    retry.maxDelayMs,
    showNotifications,
    notificationMessages.reconnecting,
    clearRetryTimeout,
    setupRealtimeConnection,
    log,
  ]);

  // Keep the ref updated
  useEffect(() => {
    scheduleRetryRef.current = scheduleRetry;
  }, [scheduleRetry]);

  // Disconnect function
  const disconnect = useCallback(() => {
    log("Disconnecting...");
    clearRetryTimeout();
    cleanupChannel();
    setStatus("disconnected");
    setRetryCount(0);
  }, [log, clearRetryTimeout, cleanupChannel]);

  // Reconnect function
  const reconnect = useCallback(() => {
    log("Manual reconnect triggered");
    disconnect();
    setRetryCount(0);
    setupRealtimeConnection();
  }, [disconnect, setupRealtimeConnection, log]);

  // Setup effect
  useEffect(() => {
    isUnmountingRef.current = false;
    setupRealtimeConnection();

    // Handle visibility change for reconnection
    const handleVisibilityChange = () => {
      if (!document.hidden && reconnectOnFocus) {
        log("Tab visible, checking connection...");
        // Use ref to avoid stale closure
        if (statusRef.current !== "connected") {
          log("Not connected, triggering reconnect...");
          // Clear any pending retries and start fresh
          clearRetryTimeout();
          cleanupChannel();
          setRetryCount(0);
          setupRealtimeConnection();
        } else {
          // Connection is good, just invalidate queries to sync state
          log("Connection good, invalidating queries to sync...");
          // Use ref for stable reference
          for (const subscription of subscriptionsRef.current) {
            const queryKey =
              typeof subscription.queryKey === "function"
                ? subscription.queryKey({} as RealtimePayload<T>)
                : subscription.queryKey;
            queryClient.invalidateQueries({ queryKey });
          }
        }
      }
    };

    if (reconnectOnFocus) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      isUnmountingRef.current = true;
      clearRetryTimeout();
      cleanupChannel();
      if (reconnectOnFocus) {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    setupRealtimeConnection,
    cleanupChannel,
    clearRetryTimeout,
    reconnectOnFocus,
    subscriptionsKey, // Use stable key instead of subscriptions array
    queryClient,
    log,
  ]);

  return {
    isConnected: status === "connected",
    status,
    retryCount,
    reconnect,
    disconnect,
  };
}

// ============================================================================
// CONVENIENCE HOOKS
// ============================================================================

/**
 * Simplified hook for subscribing to a single table
 */
export function useTableRealtime<T extends Record<string, unknown>>(
  table: string,
  queryKey: QueryKey,
  options?: Omit<UseSupabaseRealtimeOptions<T>, "subscriptions"> & {
    schema?: string;
    event?: PostgresChangeEvent;
    filter?: string;
    primaryKey?: keyof T;
  }
): UseSupabaseRealtimeReturn {
  const { schema, event, filter, primaryKey, ...restOptions } = options || {};

  return useSupabaseRealtime<T>({
    subscriptions: [
      {
        table,
        queryKey,
        schema,
        event,
        filter,
        primaryKey,
      },
    ],
    ...restOptions,
  });
}

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type {
  UseSupabaseRealtimeOptions,
  UseSupabaseRealtimeReturn,
  TableSubscription,
  RetryConfig,
  HeartbeatConfig,
  UpdateStrategy,
  PostgresChangeEvent,
  RealtimePayload,
  ConnectionStatus,
};
