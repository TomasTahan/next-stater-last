export type TripStatus =
  | "planned"
  | "confirmed"
  | "pending_approval"
  | "in_progress"
  | "on_hold"
  | "completed"
  | "cancelled";

export interface Trip {
  id: string;
  trip_number: string;
  driver: string;
  driver_id?: string;
  status: TripStatus;
  monto_adelantado?: number;
  moneda_adelantado?: string;
  created_at: string;
  // Campos calculados o unidos
  // Campos calculados o unidos
  boletas_count?: number;
  boletas?: Boleta[];
}

export type BoletaEstado = "creado" | "procesando" | "espera" | "confirmado" | "rechazado" | "reportado";

export interface Boleta {
  id: string;
  created_at: string;
  date: string;
  amount: number;
  currency: string;
  description: string;
  category?: string;
  trip_id: string;
  url_imagen?: string;
  // Campos adicionales de la IA
  referencia?: string;
  razon_social?: string;
  identificador_fiscal?: string;
  estado?: BoletaEstado;
  metadata?: {
    conductor_description?: string;
    audio_url?: string;
    audio_transcribed?: boolean;
    error?: string;
    error_details?: string;
  };
}
