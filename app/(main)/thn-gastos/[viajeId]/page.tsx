"use client";
import { createClient } from "@/lib/supabase/client";
import { useQuery } from "@tanstack/react-query";

import { TripDetailsHeader } from "@/modules/thn-gastos/components/trip-details-header";
import { ExpensesList } from "@/modules/thn-gastos/components/expenses-list";
import { useParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  PlusIcon,
  FileTextIcon,
  Loader2Icon,
  WifiIcon,
  WifiOffIcon,
} from "lucide-react";
import { AddExpenseDialog } from "@/modules/thn-gastos/components/add-expense-dialog";
import { useTableRealtime } from "@/lib/hooks/useSupabaseRealtime";
import { useState } from "react";
import { toast } from "sonner";
import { createTripReport } from "@/modules/thn-gastos/services/reports-service";
import { SiteHeader } from "@/components/site-header";

export default function ViajePage() {
  const params = useParams();
  const supabase = createClient();
  const tripId = params.viajeId as string;
  const [creatingReport, setCreatingReport] = useState(false);

  const {
    data: trip,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["viaje", tripId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trips")
        .select(
          `
          *,
          boletas (*)
        `
        )
        .eq("id", tripId)
        .single();

      if (error) throw error;

      // Map database fields to Boleta interface
      const boletasMapped = (data.boletas || []).map((b: any) => ({
        id: b.boleta_id?.toString(), // Map boleta_id to id
        created_at: b.created_at,
        date: b.date || b.created_at,
        amount: b.total || 0, // Map total to amount
        currency: b.moneda || "PYG", // Map moneda to currency
        description: b.descripcion || "", // Map descripcion to description
        category: b.categoria, // Map categoria to category
        trip_id: b.trip_id,
        url_imagen: b.url, // Map url to url_imagen
        estado: b.estado, // Map estado
        referencia: b.referencia,
        razon_social: b.razon_social,
        identificador_fiscal: b.identificador_fiscal,
        metadata: b.metadata,
      }));

      return {
        ...data,
        boletas: boletasMapped,
      } as any;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000,
  });

  // Subscribe to realtime changes for boletas in this trip
  const { status: realtimeStatus } = useTableRealtime(
    "boletas",
    ["viaje", tripId],
    {
      filter: `trip_id=eq.${tripId}`,
      strategy: "invalidate",
    }
  );

  // Function to call the create-reports endpoint
  const handleCreateReport = async () => {
    setCreatingReport(true);
    try {
      await createTripReport({ trip_id: tripId });

      // Update trip status to completed
      const { error: updateError } = await supabase
        .from("trips")
        .update({ status: "completed" })
        .eq("id", tripId);

      if (updateError) {
        console.error("Error updating trip status:", updateError);
        // Don't throw - report was created successfully
      }

      toast.success("Reporte creado exitosamente", {
        description: "El reporte se ha generado correctamente.",
      });
    } catch (error) {
      console.error("Error creating report:", error);
      toast.error("Error al crear el reporte", {
        description:
          error instanceof Error
            ? error.message
            : "No se pudo crear el reporte. Intenta nuevamente.",
      });
    } finally {
      setCreatingReport(false);
    }
  };

  // Function to handle creating a report with confirmation
  const handleCrearReporte = () => {
    // Check if there are any boletas with status "espera"
    const allBoletas = trip?.boletas || [];
    const boletasEnEspera = allBoletas.filter(
      (boleta: any) => boleta.estado === "espera"
    );

    if (boletasEnEspera.length > 0) {
      // Show confirmation toast
      toast.warning(
        `Hay ${boletasEnEspera.length} ${
          boletasEnEspera.length === 1 ? "boleta" : "boletas"
        } en espera`,
        {
          description: `${
            boletasEnEspera.length === 1
              ? "Esta no será tomada"
              : "Estas no serán tomadas"
          } en cuenta. ¿Deseas continuar?`,
          action: {
            label: "Continuar",
            onClick: handleCreateReport,
          },
          cancel: {
            label: "Cancelar",
            onClick: () => {},
          },
          duration: 10000,
        }
      );
    } else {
      // No boletas in "espera" state, proceed directly
      handleCreateReport();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 container mx-auto py-6 max-w-5xl">
        <div className="h-48 bg-muted animate-pulse rounded-xl" />
        <div className="h-96 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-destructive">
        <p>Error al cargar el viaje o viaje no encontrado.</p>
      </div>
    );
  }

  // Realtime status indicator component
  const RealtimeIndicator = () => {
    const statusConfig = {
      connecting: {
        icon: <Loader2Icon className="h-4 w-4 animate-spin" />,
        text: "Conectando...",
        color: "text-yellow-600 dark:text-yellow-400",
        bg: "bg-yellow-50 dark:bg-yellow-950/30",
        border: "border-yellow-200 dark:border-yellow-800",
      },
      connected: {
        icon: <WifiIcon className="h-4 w-4" />,
        text: "Tiempo real activo",
        color: "text-green-600 dark:text-green-400",
        bg: "bg-green-50 dark:bg-green-950/30",
        border: "border-green-200 dark:border-green-800",
      },
      disconnected: {
        icon: <WifiOffIcon className="h-4 w-4" />,
        text: "Desconectado",
        color: "text-gray-600 dark:text-gray-400",
        bg: "bg-gray-50 dark:bg-gray-950/30",
        border: "border-gray-200 dark:border-gray-800",
      },
      error: {
        icon: <WifiOffIcon className="h-4 w-4" />,
        text: "Error de conexión",
        color: "text-red-600 dark:text-red-400",
        bg: "bg-red-50 dark:bg-red-950/30",
        border: "border-red-200 dark:border-red-800",
      },
    };

    const config = statusConfig[realtimeStatus];

    return (
      <div
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium ${config.color} ${config.bg} ${config.border}`}
      >
        {config.icon}
        <span>{config.text}</span>
      </div>
    );
  };

  return (
    <>
      <SiteHeader title="THN Gastos" showBack backHref="/thn-gastos" />
      <div className="container mx-auto py-6 space-y-8 max-w-5xl animate-in fade-in duration-500">
        <TripDetailsHeader
          trip={trip}
          realtimeIndicator={<RealtimeIndicator />}
        />

        <div className="flex flex-wrap gap-4 justify-between items-center bg-card p-4 rounded-lg border shadow-sm">
          <div>
            <h2 className="text-lg font-semibold">Acciones</h2>
            <p className="text-sm text-muted-foreground">
              Gestiona los documentos de este viaje
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleCrearReporte}
              disabled={creatingReport}
            >
              <FileTextIcon className="h-4 w-4" />
              {creatingReport ? "Creando..." : "Crear Reporte"}
            </Button>
            <AddExpenseDialog tripId={trip.id}>
              <Button className="gap-2">
                <PlusIcon className="h-4 w-4" />
                Agregar Boleta
              </Button>
            </AddExpenseDialog>
          </div>
        </div>

        <ExpensesList expenses={trip.boletas || []} />
      </div>
    </>
  );
}
