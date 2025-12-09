# useSupabaseRealtime Hook

Hook de React para suscripciones en tiempo real a Supabase con integración automática a React Query.

## Características

- ✅ **Integración con React Query** - Invalida o actualiza el cache automáticamente
- ✅ **Retry automático** - Reconexión con exponential backoff
- ✅ **Heartbeat** - Detecta conexiones zombie
- ✅ **Reconexión en visibility change** - Se reconecta cuando la pestaña vuelve a estar visible
- ✅ **Múltiples tablas** - Un solo canal para múltiples suscripciones
- ✅ **Filtros** - Soporta filtros de Supabase
- ✅ **TypeScript** - Completamente tipado

---

## Uso Básico

```tsx
import { useQuery } from "@tanstack/react-query";
import { useSupabaseRealtime } from "@/lib/hooks/useSupabaseRealtime";

function PropertiesList() {
  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const { data } = await supabase.from("properties").select("*");
      return data;
    },
  });

  // Suscripción a realtime
  const { isConnected, status } = useSupabaseRealtime({
    subscriptions: [
      { table: "properties", queryKey: ["properties"] }
    ],
  });

  return (
    <div>
      <span>{isConnected ? "🟢 En vivo" : "🔴 Offline"}</span>
      {properties?.map((p) => <div key={p.id}>{p.title}</div>)}
    </div>
  );
}
```

---

## Hook Simplificado: `useTableRealtime`

Para suscripciones a una sola tabla:

```tsx
import { useTableRealtime } from "@/lib/hooks/useSupabaseRealtime";

function MyComponent() {
  const { isConnected } = useTableRealtime("properties", ["properties"], {
    showNotifications: true,
  });
}
```

---

## Estrategias de Actualización

### `invalidate` (default)

Invalida la query de React Query, triggereando un refetch.

```tsx
useSupabaseRealtime({
  subscriptions: [{ table: "properties", queryKey: ["properties"] }],
  strategy: "invalidate", // <- default
});
```

**Pros:** Simple, siempre consistente con el servidor.
**Contras:** Hace un request extra por cada cambio.

### `update`

Actualiza el cache directamente sin hacer refetch.

```tsx
useSupabaseRealtime({
  subscriptions: [
    {
      table: "properties",
      queryKey: ["properties"],
      primaryKey: "id", // Campo para identificar registros
    }
  ],
  strategy: "update",
});
```

**Pros:** Más eficiente, sin requests extra.
**Contras:** El cache podría desincronizarse si hay lógica compleja.

---

## Configuración de Retry

El hook incluye retry automático con exponential backoff:

```tsx
useSupabaseRealtime({
  subscriptions: [{ table: "properties", queryKey: ["properties"] }],
  retry: {
    enabled: true,          // default: true
    maxAttempts: 5,         // default: 5
    baseDelayMs: 1000,      // default: 1000 (1 segundo)
    maxDelayMs: 30000,      // default: 30000 (30 segundos)
  },
});
```

### Comportamiento del Retry

| Intento | Delay aproximado |
|---------|-----------------|
| 1       | 1s              |
| 2       | 2s              |
| 3       | 4s              |
| 4       | 8s              |
| 5       | 16s             |

> Se añade jitter (±25%) para evitar thundering herd.

---

## Configuración de Heartbeat

Detecta conexiones "zombie" que parecen activas pero no reciben datos:

```tsx
useSupabaseRealtime({
  subscriptions: [{ table: "properties", queryKey: ["properties"] }],
  heartbeat: {
    enabled: true,          // default: true
    intervalMs: 30000,      // default: 30000 (30 segundos)
  },
});
```

El heartbeat considera la conexión como "muerta" si no hay actividad en `2 * intervalMs`.

---

## Múltiples Tablas

Suscríbete a múltiples tablas en un solo canal:

```tsx
useSupabaseRealtime({
  subscriptions: [
    { table: "properties", queryKey: ["properties"] },
    { table: "leads", queryKey: ["leads"], event: "INSERT" },
    { table: "messages", queryKey: ["messages"] },
  ],
  channelName: "dashboard-realtime", // Opcional: nombre del canal
});
```

---

## Filtros

Filtra los eventos a recibir:

```tsx
// Solo propiedades de un usuario específico
useSupabaseRealtime({
  subscriptions: [
    {
      table: "properties",
      queryKey: ["properties", userId],
      filter: `user_id=eq.${userId}`,
    }
  ],
});
```

### Sintaxis de Filtros

| Filtro | Descripción |
|--------|-------------|
| `column=eq.value` | Igual a |
| `column=neq.value` | No igual a |
| `column=gt.value` | Mayor que |
| `column=gte.value` | Mayor o igual |
| `column=lt.value` | Menor que |
| `column=lte.value` | Menor o igual |
| `column=in.(a,b,c)` | En lista |

---

## Query Keys Dinámicas

Genera query keys basadas en el payload:

```tsx
useSupabaseRealtime({
  subscriptions: [
    {
      table: "properties",
      queryKey: (payload) => {
        const record = payload.new || payload.old;
        // Invalida tanto la lista general como la del usuario
        return ["properties", record?.user_id];
      },
    }
  ],
});
```

---

## Handler Personalizado

Controla cómo se actualiza el cache:

```tsx
useSupabaseRealtime({
  subscriptions: [
    {
      table: "properties",
      queryKey: ["properties"],
      onUpdate: (oldData, payload) => {
        if (!oldData) return oldData;

        if (payload.eventType === "INSERT") {
          // Insertar al principio en lugar del final
          return [payload.new, ...oldData];
        }

        if (payload.eventType === "UPDATE") {
          return oldData.map((item) =>
            item.id === payload.new.id ? payload.new : item
          );
        }

        if (payload.eventType === "DELETE") {
          return oldData.filter((item) => item.id !== payload.old.id);
        }

        return oldData;
      },
    }
  ],
  strategy: "update",
});
```

---

## Notificaciones

Muestra toasts al cambiar el estado de conexión:

```tsx
useSupabaseRealtime({
  subscriptions: [{ table: "properties", queryKey: ["properties"] }],
  showNotifications: true,
  notificationMessages: {
    connected: "Sincronizado en tiempo real",
    disconnected: "Conexión perdida",
    error: "Error de conexión",
    reconnecting: "Reconectando...",
  },
});
```

---

## Callbacks

```tsx
const { isConnected, status, retryCount, reconnect, disconnect } = 
  useSupabaseRealtime({
    subscriptions: [{ table: "properties", queryKey: ["properties"] }],
    debug: true, // Logs en consola
    onConnectionChange: (connected) => {
      console.log("Conexión:", connected);
      // Enviar a analytics
    },
    onRealtimeEvent: (payload) => {
      console.log("Evento:", payload.eventType, payload.table);
      // Mostrar notificación específica
    },
  });

// Control manual
<button onClick={reconnect}>Reconectar</button>
<button onClick={disconnect}>Desconectar</button>
<span>Intentos de retry: {retryCount}</span>
```

---

## Valores de Retorno

```typescript
interface UseSupabaseRealtimeReturn {
  isConnected: boolean;      // true si está conectado
  status: ConnectionStatus;  // "connecting" | "connected" | "disconnected" | "error"
  retryCount: number;        // Número de intentos de retry
  reconnect: () => void;     // Forzar reconexión
  disconnect: () => void;    // Desconectar manualmente
}
```

---

## Patrón Recomendado

Crea hooks personalizados que combinen query + realtime:

```tsx
function useProperties(filters?: { userId?: string }) {
  const queryKey = ["properties", filters];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      let q = supabase.from("properties").select("*");
      if (filters?.userId) {
        q = q.eq("user_id", filters.userId);
      }
      const { data } = await q;
      return data;
    },
  });

  const realtime = useSupabaseRealtime({
    subscriptions: [
      {
        table: "properties",
        queryKey,
        filter: filters?.userId ? `user_id=eq.${filters.userId}` : undefined,
        primaryKey: "id",
      },
    ],
    strategy: "update",
  });

  return {
    ...query,
    isRealtimeConnected: realtime.isConnected,
    realtimeStatus: realtime.status,
    retryCount: realtime.retryCount,
  };
}

// Uso
function PropertiesScreen() {
  const { data, isLoading, isRealtimeConnected, retryCount } = useProperties({
    userId: "abc123",
  });

  return (
    <div>
      <header>
        {isRealtimeConnected ? "🟢 En vivo" : `🔄 Reconectando (${retryCount})`}
      </header>
      {/* ... */}
    </div>
  );
}
```

---

## Configuración de Supabase

Asegúrate de que **Realtime esté habilitado** en tu tabla:

1. Ve a **Database → Replication** en el dashboard de Supabase
2. Activa la tabla que quieras escuchar
3. Si usas **RLS**, asegúrate de que las policies permitan SELECT

---

## Troubleshooting

### "No recibo eventos de realtime"

1. ✅ Verifica que Realtime esté habilitado en la tabla
2. ✅ Verifica que las policies de RLS permitan SELECT
3. ✅ Usa `debug: true` para ver logs
4. ✅ Revisa la consola del navegador por errores de WebSocket

### "La conexión se desconecta frecuentemente"

1. ✅ Ajusta `heartbeat.intervalMs` si tu red es lenta
2. ✅ Aumenta `retry.maxAttempts` si hay problemas de red intermitentes

### "Duplicados al insertar"

El hook ya incluye deduplicación automática. Si ves duplicados:
1. ✅ Verifica que `primaryKey` esté configurado correctamente
2. ✅ Usa `strategy: "update"` en lugar de `"invalidate"`

---

## API Reference

### `useSupabaseRealtime<T>(options)`

| Opción | Tipo | Default | Descripción |
|--------|------|---------|-------------|
| `subscriptions` | `TableSubscription<T>[]` | **required** | Tablas a suscribir |
| `channelName` | `string` | auto | Nombre del canal |
| `strategy` | `"invalidate" \| "update"` | `"invalidate"` | Estrategia de actualización |
| `showNotifications` | `boolean` | `false` | Mostrar toasts |
| `notificationMessages` | `object` | `{}` | Mensajes personalizados |
| `onConnectionChange` | `(connected: boolean) => void` | - | Callback de conexión |
| `onRealtimeEvent` | `(payload) => void` | - | Callback de eventos |
| `reconnectOnFocus` | `boolean` | `true` | Reconectar al enfocar |
| `debug` | `boolean` | `false` | Logs en consola |
| `retry` | `RetryConfig` | ver abajo | Config de retry |
| `heartbeat` | `HeartbeatConfig` | ver abajo | Config de heartbeat |

### `TableSubscription<T>`

| Opción | Tipo | Default | Descripción |
|--------|------|---------|-------------|
| `table` | `string` | **required** | Nombre de la tabla |
| `queryKey` | `QueryKey \| (payload) => QueryKey` | **required** | Query key a invalidar |
| `schema` | `string` | `"public"` | Schema de Postgres |
| `event` | `"INSERT" \| "UPDATE" \| "DELETE" \| "*"` | `"*"` | Eventos a escuchar |
| `filter` | `string` | - | Filtro de Supabase |
| `primaryKey` | `keyof T` | `"id"` | Campo identificador |
| `onUpdate` | `(oldData, payload) => T[]` | - | Handler personalizado |

### `RetryConfig`

| Opción | Tipo | Default |
|--------|------|---------|
| `enabled` | `boolean` | `true` |
| `maxAttempts` | `number` | `5` |
| `baseDelayMs` | `number` | `1000` |
| `maxDelayMs` | `number` | `30000` |

### `HeartbeatConfig`

| Opción | Tipo | Default |
|--------|------|---------|
| `enabled` | `boolean` | `true` |
| `intervalMs` | `number` | `30000` |
