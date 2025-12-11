import { useState } from "react";
import { Trip } from "../types";
import { toast } from "sonner";

// Mock data
const MOCK_TRIPS: Trip[] = [
  {
    id: "1",
    trip_number: "TRIP-001",
    driver: "Juan Pérez",
    status: "planned",
    monto_adelantado: 50000,
    moneda_adelantado: "CLP",
    created_at: new Date().toISOString(),
    boletas_count: 0,
  },
  {
    id: "2",
    trip_number: "TRIP-002",
    driver: "Carlos López",
    status: "completed",
    monto_adelantado: 100000,
    moneda_adelantado: "ARS",
    created_at: new Date(Date.now() - 86400000).toISOString(),
    boletas_count: 5,
  },
  {
    id: "3",
    trip_number: "TRIP-003",
    driver: "Pedro Sánchez",
    status: "in_progress",
    monto_adelantado: 0,
    created_at: new Date(Date.now() - 172800000).toISOString(),
    boletas_count: 2,
  },
];

export function useTrips() {
  const [trips, setTrips] = useState<Trip[]>(MOCK_TRIPS);
  const [isLoading, setIsLoading] = useState(false);

  const createTrip = async (data: Partial<Trip>) => {
    setIsLoading(true);
    // Simular delay de red
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const newTrip: Trip = {
      id: Math.random().toString(36).substring(7),
      trip_number: data.trip_number || "NEW-TRIP",
      driver: data.driver || "Conductor Desconocido",
      driver_id: data.driver_id,
      status: "planned",
      monto_adelantado: data.monto_adelantado,
      moneda_adelantado: data.moneda_adelantado,
      created_at: new Date().toISOString(),
      boletas_count: 0,
    };

    setTrips([newTrip, ...trips]);
    setIsLoading(false);
    toast.success("Viaje creado exitosamente");
    return newTrip;
  };

  return {
    trips,
    isLoading,
    createTrip,
    drivers: [
      { id: "u1", name: "Juan Pérez" },
      { id: "u2", name: "Carlos López" },
      { id: "u3", name: "Pedro Sánchez" },
    ],
  };
}
