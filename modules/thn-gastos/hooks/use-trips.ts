"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSupabaseRealtime } from "@/lib/hooks/useSupabaseRealtime";
import {
  getTripsWithBoletaCount,
  createTrip as createTripService,
  getDrivers,
  CreateTripInput,
} from "../services/trips-service";
import { Trip } from "../types";
import { toast } from "sonner";

// Query keys centralizados para consistencia
export const tripsKeys = {
  all: ["trips"] as const,
  lists: () => [...tripsKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) =>
    [...tripsKeys.lists(), filters] as const,
  details: () => [...tripsKeys.all, "detail"] as const,
  detail: (id: string) => [...tripsKeys.details(), id] as const,
};

export const driversKeys = {
  all: ["drivers"] as const,
};

/**
 * Hook para gestionar viajes con React Query + Realtime
 *
 * Estrategia de caché:
 * - Usa `update` para modificar el caché directamente sin refetch
 * - Optimistic updates para mejor UX al crear viajes
 * - Realtime sincroniza cambios de otros usuarios
 */
export function useTrips() {
  const queryClient = useQueryClient();

  // Query para obtener viajes
  const tripsQuery = useQuery({
    queryKey: tripsKeys.all,
    queryFn: getTripsWithBoletaCount,
    // Datos considerados frescos por 30 segundos
    // Realtime se encarga de actualizaciones en tiempo real
    staleTime: 30 * 1000,
    // Mantener datos previos mientras carga nuevos
    placeholderData: (previousData) => previousData,
  });

  // Query para obtener conductores (datos más estáticos)
  const driversQuery = useQuery({
    queryKey: driversKeys.all,
    queryFn: getDrivers,
    // Los conductores cambian poco, caché más largo
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos en caché
  });

  // Suscripción a realtime con estrategia update para modificar caché directamente
  const realtime = useSupabaseRealtime<Trip>({
    subscriptions: [
      {
        table: "trips",
        queryKey: tripsKeys.all,
        primaryKey: "id",
        // Handler personalizado para actualizar el caché
        onUpdate: (oldData, payload) => {
          if (!oldData) return oldData;

          switch (payload.eventType) {
            case "INSERT": {
              const newTrip = payload.new as Trip;
              // Añadir boletas_count si no viene
              const tripWithCount = {
                ...newTrip,
                boletas_count: newTrip.boletas_count ?? 0,
              };
              // Evitar duplicados
              const exists = oldData.some((t) => t.id === newTrip.id);
              if (exists) {
                return oldData.map((t) =>
                  t.id === newTrip.id ? tripWithCount : t
                );
              }
              // Insertar al principio (orden por created_at desc)
              return [tripWithCount, ...oldData];
            }
            case "UPDATE": {
              const updated = payload.new as Trip;
              return oldData.map((t) =>
                t.id === updated.id ? { ...t, ...updated } : t
              );
            }
            case "DELETE": {
              const deleted = payload.old as Partial<Trip>;
              return oldData.filter((t) => t.id !== deleted.id);
            }
            default:
              return oldData;
          }
        },
      },
    ],
    strategy: "update", // Actualiza caché directamente sin refetch
    showNotifications: true, // Mostrar toasts de conexión
    debug: true, // Ver logs en consola del navegador
  });

  // Mutation para crear viaje con optimistic update
  const createTripMutation = useMutation({
    mutationFn: createTripService,
    // Optimistic update: añade el viaje inmediatamente al caché
    onMutate: async (newTripData) => {
      // Cancelar queries en progreso para evitar sobrescribir optimistic update
      await queryClient.cancelQueries({ queryKey: tripsKeys.all });

      // Guardar snapshot del estado anterior
      const previousTrips = queryClient.getQueryData<Trip[]>(tripsKeys.all);

      // Optimistically añadir el nuevo viaje
      const optimisticTrip: Trip = {
        id: `temp-${Date.now()}`, // ID temporal
        trip_number: newTripData.trip_number,
        driver: newTripData.driver,
        driver_id: newTripData.driver_id,
        status: "planned",
        monto_adelantado: newTripData.monto_adelantado,
        moneda_adelantado: newTripData.moneda_adelantado,
        created_at: new Date().toISOString(),
        boletas_count: 0,
      };

      queryClient.setQueryData<Trip[]>(tripsKeys.all, (old) =>
        old ? [optimisticTrip, ...old] : [optimisticTrip]
      );

      return { previousTrips };
    },
    // Si hay error, revertir al estado anterior
    onError: (error, _variables, context) => {
      console.error("Error creating trip:", error);
      if (context?.previousTrips) {
        queryClient.setQueryData(tripsKeys.all, context.previousTrips);
      }
      toast.error("Error al crear el viaje");
    },
    // Al completar (éxito o error), el realtime ya habrá actualizado con el dato real
    onSuccess: (createdTrip) => {
      // Reemplazar el viaje optimistic con el real
      queryClient.setQueryData<Trip[]>(tripsKeys.all, (old) => {
        if (!old) return [createdTrip];
        // Filtrar el temporal y añadir el real
        return old.map((t) => (t.id.startsWith("temp-") ? createdTrip : t));
      });
      toast.success("Viaje creado exitosamente");
    },
  });

  return {
    // Datos
    trips: tripsQuery.data || [],
    drivers: driversQuery.data || [],

    // Estados
    isLoading: tripsQuery.isLoading,
    isFetching: tripsQuery.isFetching,
    isLoadingDrivers: driversQuery.isLoading,
    isCreating: createTripMutation.isPending,
    isError: tripsQuery.isError,
    error: tripsQuery.error,

    // Realtime
    isRealtimeConnected: realtime.isConnected,
    realtimeStatus: realtime.status,
    reconnectRealtime: realtime.reconnect,

    // Acciones
    createTrip: (data: CreateTripInput) => createTripMutation.mutateAsync(data),
    refetch: () => tripsQuery.refetch(),

    // Para invalidar manualmente si es necesario
    invalidate: () =>
      queryClient.invalidateQueries({ queryKey: tripsKeys.all }),
  };
}
