import { createClient } from "@/lib/supabase/client";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY!;

export interface CreateReportParams {
  trip_id: string;
}

export interface CreateReportResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function createTripReport(
  params: CreateReportParams
): Promise<CreateReportResult> {
  const supabase = createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error(
      "No se encontró una sesión activa. Por favor, inicia sesión nuevamente."
    );
  }

  const response = await fetch(
    `${supabaseUrl}/functions/v1/create-reports`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: supabasePublishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Error al crear el reporte");
  }

  const result = await response.json();
  return result;
}
