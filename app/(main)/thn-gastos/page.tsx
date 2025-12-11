"use client";

import { SiteHeader } from "@/components/site-header";
import { CreateTripDialog } from "@/modules/thn-gastos/components/create-trip-dialog";
import { TripCard } from "@/modules/thn-gastos/components/trip-card";
import { getTripsWithBoletaCount } from "@/modules/thn-gastos/services/trips-service";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Wifi, WifiOff } from "lucide-react";

export default function ThnGastosPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["trips"],
    queryFn: getTripsWithBoletaCount,
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData,
  });
  return (
    <div className="flex flex-col min-h-svh bg-background">
      <SiteHeader title="Gestión de Viajes" showBack />

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-5xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Mis Viajes</h1>
              <p className="text-muted-foreground">
                Gestiona tus viajes y gastos asociados.
              </p>
            </div>
            {/* Indicador de conexión realtime */}
            {/* <div
              className="flex items-center gap-1 text-xs"
              title={
                isRealtimeConnected
                  ? "Conectado en tiempo real"
                  : "Desconectado"
              }
            >
              {isRealtimeConnected ? (
                <Wifi className="h-4 w-4 text-green-500" />
              ) : (
                <WifiOff className="h-4 w-4 text-muted-foreground" />
              )}
            </div> */}
          </div>
          <CreateTripDialog />
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data && data.length > 0 ? (
              data.map((trip) => <TripCard key={trip.id} trip={trip} />)
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-12 text-center border-2 border-dashed rounded-lg bg-muted/20">
                <p className="text-lg font-medium text-muted-foreground mb-2">
                  No hay viajes registrados
                </p>
                <p className="text-sm text-muted-foreground max-w-sm">
                  Comienza creando un nuevo viaje para registrar tus gastos.
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
