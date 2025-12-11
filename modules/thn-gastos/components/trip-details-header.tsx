import { Trip } from "../types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarIcon,
  MapPinIcon,
  UserIcon,
  WalletIcon,
  TruckIcon,
} from "lucide-react";

interface TripDetailsHeaderProps {
  trip: Trip;
  realtimeIndicator?: React.ReactNode;
}

export function TripDetailsHeader({ trip, realtimeIndicator }: TripDetailsHeaderProps) {
  const statusColors: Record<
    string,
    "default" | "secondary" | "destructive" | "outline"
  > = {
    planned: "secondary",
    confirmed: "default",
    in_progress: "default",
    completed: "outline",
    cancelled: "destructive",
  };

  const statusLabels: Record<string, string> = {
    planned: "Planificado",
    confirmed: "Confirmado",
    in_progress: "En Progreso",
    completed: "Completado",
    cancelled: "Cancelado",
    pending_approval: "Pendiente Aprobación",
    on_hold: "En Espera",
  };

  return (
    <Card className="mb-6 overflow-hidden border-none shadow-md bg-gradient-to-br from-card to-secondary/5">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <div className="space-y-1">
          <CardTitle className="text-2xl font-bold flex items-center gap-2">
            <TruckIcon className="h-6 w-6 text-primary" />
            Viaje {trip.trip_number}
          </CardTitle>
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <CalendarIcon className="h-4 w-4" />
            <span>
              Creado el{" "}
              {format(new Date(trip.created_at), "d 'de' MMMM, yyyy", {
                locale: es,
              })}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={statusColors[trip.status] || "default"}
            className="text-sm px-3 py-1 capitalize"
          >
            {statusLabels[trip.status] || trip.status}
          </Badge>
          {realtimeIndicator}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-primary/10 rounded-full text-primary">
              <UserIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Conductor
              </p>
              <p className="font-semibold text-lg">{trip.driver}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 bg-green-500/10 rounded-full text-green-600 dark:text-green-400">
              <WalletIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Monto Adelantado
              </p>
              <p className="font-semibold text-lg">
                {trip.monto_adelantado?.toLocaleString("es-CL")}{" "}
                {trip.moneda_adelantado}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-500/10 rounded-full text-blue-600 dark:text-blue-400">
              <MapPinIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Destino
              </p>
              <p className="font-semibold text-lg">
                {(trip as any).destination || "No especificado"}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
