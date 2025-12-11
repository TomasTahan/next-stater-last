import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trip } from "../types";
import { TripStatusBadge } from "./trip-status-badge";
import { Banknote, FileText, User } from "lucide-react";
import Link from "next/link";

interface TripCardProps {
  trip: Trip;
}

export function TripCard({ trip }: TripCardProps) {
  return (
    <Link href={`/thn-gastos/${trip.id}`}>
      <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Viaje #{trip.trip_number}
          </CardTitle>
          <TripStatusBadge status={trip.status} />
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4" />
              <span>{trip.driver}</span>
            </div>

            {trip.monto_adelantado !== undefined &&
              trip.monto_adelantado > 0 && (
                <div className="flex items-center gap-2">
                  <Banknote className="h-4 w-4" />
                  <span>
                    Adelanto: {trip.monto_adelantado.toLocaleString()}{" "}
                    {trip.moneda_adelantado}
                  </span>
                </div>
              )}

            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span>{trip.boletas_count || 0} boletas</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
