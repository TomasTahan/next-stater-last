import { Badge } from "@/components/ui/badge";
import { TripStatus } from "../types";

interface TripStatusBadgeProps {
  status: TripStatus;
}

const statusConfig: Record<
  TripStatus,
  {
    label: string;
    variant:
      | "default"
      | "secondary"
      | "destructive"
      | "outline"
      | "success"
      | "warning";
  }
> = {
  planned: { label: "En Espera", variant: "secondary" }, // Mapeo solicitado: Planned -> En Espera
  confirmed: { label: "Confirmado", variant: "default" },
  pending_approval: { label: "Pendiente Aprobación", variant: "warning" },
  in_progress: { label: "En Progreso", variant: "default" },
  on_hold: { label: "En Pausa", variant: "secondary" },
  completed: { label: "Reportado", variant: "success" }, // Mapeo solicitado: Completed -> Reportado
  cancelled: { label: "Cancelado", variant: "destructive" },
};

// Necesitaremos definir variantes custom en el badge o usar clases tailwind directas si no existen success/warning
// En shadcn estándar no vienen success/warning, así que usaremos clases para emularlos

export function TripStatusBadge({ status }: TripStatusBadgeProps) {
  const config = statusConfig[status] || { label: status, variant: "outline" };

  let className = "";
  if (config.variant === "success") {
    className =
      "bg-green-500/15 text-green-700 hover:bg-green-500/25 border-green-500/20";
    return (
      <Badge variant="outline" className={className}>
        {config.label}
      </Badge>
    );
  }

  if (config.variant === "warning") {
    className =
      "bg-yellow-500/15 text-yellow-700 hover:bg-yellow-500/25 border-yellow-500/20";
    return (
      <Badge variant="outline" className={className}>
        {config.label}
      </Badge>
    );
  }

  // Mapeo de variantes standard de shadcn
  const shadcnVariant =
    config.variant === "success" || config.variant === "warning"
      ? "outline"
      : config.variant;

  return <Badge variant={shadcnVariant}>{config.label}</Badge>;
}
