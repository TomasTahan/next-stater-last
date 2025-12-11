import { createClient } from "@/lib/supabase/client";
import { Trip, TripStatus } from "../types";

const supabase = createClient();

export interface CreateTripInput {
  trip_number: string;
  driver_id: string;
  driver: string;
  monto_adelantado?: number;
  moneda_adelantado?: string;
}

export interface Driver {
  user_id: string;
  nombre_completo: string;
}

/**
 * Obtiene todos los viajes con el conteo de boletas
 */
export async function getTripsWithBoletaCount(): Promise<Trip[]> {
  const { data, error } = await supabase
    .from("trips")
    .select(
      `
      id,
      trip_number,
      driver,
      driver_id,
      status,
      monto_adelantado,
      moneda_adelantado,
      created_at,
      boletas:boletas(count)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching trips:", error);
    throw error;
  }

  // Transformar el resultado para aplanar el conteo de boletas
  return (data || []).map((trip) => ({
    ...trip,
    status: trip.status as TripStatus,
    boletas_count: trip.boletas?.[0]?.count || 0,
  }));
}

/**
 * Crea un nuevo viaje
 */
export async function createTrip(input: CreateTripInput): Promise<Trip> {
  const { data, error } = await supabase
    .from("trips")
    .insert({
      trip_number: input.trip_number,
      driver_id: input.driver_id,
      driver: input.driver,
      monto_adelantado: input.monto_adelantado || null,
      moneda_adelantado: input.moneda_adelantado || null,
      date: new Date().toISOString(),
      destination: "Por definir", // Campo requerido según esquema
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating trip:", error);
    throw error;
  }

  return {
    ...data,
    status: data.status as TripStatus,
    boletas_count: 0,
  };
}

/**
 * Obtiene la lista de conductores desde la vista drivers_info
 */
export async function getDrivers(): Promise<Driver[]> {
  const { data, error } = await supabase
    .from("drivers_info")
    .select("user_id, nombre_completo")
    .order("nombre_completo");

  if (error) {
    console.error("Error fetching drivers:", error);
    throw error;
  }

  return data || [];
}
