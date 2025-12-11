"use client";
import { createClient } from "@/lib/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeftIcon,
  FileTextIcon,
  ImageIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";
import Image from "next/image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const PREDEFINED_CATEGORIES = [
  { id: "peaje", label: "Peaje", icon: "🛣️" },
  { id: "tunel", label: "Túnel", icon: "🚇" },
  { id: "migraciones", label: "Migraciones", icon: "🛂" },
  { id: "iscamen", label: "ISCAMEN", icon: "🌾" },
  { id: "ata", label: "ATA", icon: "✈️" },
  { id: "estacionamiento", label: "Estacionamiento", icon: "🅿️" },
  { id: "estacionamiento_conductores", label: "Est. Conductores", icon: "🚗" },
  { id: "viaticos_arg", label: "Viáticos ARG", icon: "🇦🇷" },
  { id: "viaticos_cl", label: "Viáticos CL", icon: "🇨🇱" },
  { id: "viaticos_usd", label: "Viáticos USD", icon: "💵" },
  { id: "gomeria", label: "Gomería", icon: "🔧" },
  { id: "senasa", label: "SENASA", icon: "🏥" },
  { id: "sanitizado", label: "Sanitizado", icon: "🧼" },
  { id: "revision_tecnica", label: "Rev. Técnica", icon: "📋" },
  { id: "ingreso_mercado", label: "Ingreso Mercado", icon: "🏪" },
  { id: "lavado", label: "Lavado", icon: "🚿" },
];

export default function BoletaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const queryClient = useQueryClient();
  const boletaId = params.boletaId as string;
  const viajeId = params.viajeId as string;

  const {
    data: boleta,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["boleta", boletaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("boletas")
        .select("*")
        .eq("boleta_id", boletaId)
        .single();

      if (error) throw error;

      // Map database fields to consistent format
      return {
        id: data.boleta_id?.toString(),
        created_at: data.created_at,
        date: data.date || data.created_at,
        amount: data.total || 0,
        currency: data.moneda || "PYG",
        description: data.descripcion || "",
        category: data.categoria,
        trip_id: data.trip_id,
        url_imagen: data.url,
        referencia: data.referencia,
        razon_social: data.razon_social,
        identificador_fiscal: data.identificador_fiscal,
        estado: data.estado,
        metadata: data.metadata,
      };
    },
  });

  // Form state
  const [formData, setFormData] = useState({
    referencia: "",
    razon_social: "",
    date: "",
    amount: 0,
    currency: "PYG",
    description: "",
    identificador_fiscal: "",
    category: "",
  });

  // Actualizar form cuando carga la boleta
  useEffect(() => {
    if (boleta) {
      setFormData({
        referencia: boleta.referencia || "",
        razon_social: boleta.razon_social || "",
        date: boleta.date || "",
        amount: boleta.amount || 0,
        currency: boleta.currency || "PYG",
        description: boleta.description || "",
        identificador_fiscal: boleta.identificador_fiscal || "",
        category: boleta.category || "",
      });
    }
  }, [boleta]);

  const [saving, setSaving] = useState(false);

  const handleInputChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleConfirmar = async () => {
    setSaving(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/create-expense`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY}`,
            apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY!,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            boleta_id: boletaId,
            razon_social: formData.razon_social.trim() || null,
            identificador_fiscal: formData.identificador_fiscal.trim() || null,
            total: formData.amount,
            moneda: formData.currency,
            date: formData.date.trim() || null,
            descripcion: formData.description.trim() || null,
            referencia: formData.referencia.trim() || null,
            categoria: formData.category || null,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Error response from webhook:", errorData);
        toast.error("No se pudo enviar la boleta");
        setSaving(false);
        return;
      }

      // Invalidar queries para que se actualicen
      await queryClient.invalidateQueries({ queryKey: ["viaje", viajeId] });
      await queryClient.invalidateQueries({ queryKey: ["boleta", boletaId] });

      toast.success("La boleta ha sido confirmada correctamente");
      router.push(`/thn-gastos/${viajeId}`);
    } catch (error) {
      console.error("Error confirming boleta:", error);
      toast.error("Ocurrió un error al enviar la boleta");
      setSaving(false);
    }
  };

  const handleCancelar = async () => {
    if (!confirm("¿Estás seguro de que quieres rechazar esta boleta?")) {
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("boletas")
        .update({
          estado: "rechazado",
          updated_at: new Date().toISOString(),
        })
        .eq("boleta_id", boletaId);

      if (error) {
        console.error("Error rejecting boleta:", error);
        toast.error("No se pudo rechazar la boleta");
        setSaving(false);
        return;
      }

      // Invalidar queries para que se actualicen
      await queryClient.invalidateQueries({ queryKey: ["viaje", viajeId] });
      await queryClient.invalidateQueries({ queryKey: ["boleta", boletaId] });

      toast.success("La boleta ha sido rechazada");
      router.push(`/thn-gastos/${viajeId}`);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Ocurrió un error al rechazar la boleta");
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-6 max-w-7xl space-y-6">
        <div className="h-12 bg-muted animate-pulse rounded-lg" />
        <div className="h-96 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  if (error || !boleta) {
    return (
      <div className="container mx-auto py-6 max-w-7xl">
        <div className="flex flex-col items-center justify-center py-20 text-destructive">
          <FileTextIcon className="h-16 w-16 mb-4 opacity-20" />
          <p className="text-lg font-semibold">Error al cargar la boleta</p>
          <p className="text-sm text-muted-foreground">
            La boleta no fue encontrada o no tienes permisos para verla.
          </p>
          <Button
            variant="outline"
            className="mt-6"
            onClick={() => router.push(`/thn-gastos/${viajeId}`)}
          >
            Volver al viaje
          </Button>
        </div>
      </div>
    );
  }

  const getEstadoBadgeVariant = (estado?: string): "secondary" | "default" | "outline" | "destructive" => {
    const variants: Record<string, "secondary" | "default" | "outline" | "destructive"> = {
      creado: "secondary",
      procesando: "default",
      espera: "outline",
      confirmado: "default",
      rechazado: "destructive",
    };
    return variants[estado || "espera"] || "outline";
  };

  const estadoBadgeVariant = getEstadoBadgeVariant(boleta.estado);

  return (
    <div className="container mx-auto py-6 max-w-7xl space-y-6 animate-in fade-in duration-500">
      {/* Header with back button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push(`/thn-gastos/${viajeId}`)}
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Verificar Boleta</h1>
            <p className="text-sm text-muted-foreground">
              Revisa y confirma la información extraída
            </p>
          </div>
        </div>
        <Badge variant={estadoBadgeVariant}>{boleta.estado || "espera"}</Badge>
      </div>

      {/* Main content grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileTextIcon className="h-5 w-5" />
                Información de la Boleta
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="referencia">Referencia / Número</Label>
                <Input
                  id="referencia"
                  value={formData.referencia}
                  onChange={(e) =>
                    handleInputChange("referencia", e.target.value)
                  }
                  placeholder="Ej: 001-002-0003456"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="razon_social">Razón Social</Label>
                <Input
                  id="razon_social"
                  value={formData.razon_social}
                  onChange={(e) =>
                    handleInputChange("razon_social", e.target.value)
                  }
                  placeholder="Nombre del comercio"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="identificador_fiscal">
                  Identificador Fiscal (RUC/CUIT/etc)
                </Label>
                <Input
                  id="identificador_fiscal"
                  value={formData.identificador_fiscal}
                  onChange={(e) =>
                    handleInputChange("identificador_fiscal", e.target.value)
                  }
                  placeholder="Ej: 80012345-6"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="date">Fecha</Label>
                  <Input
                    id="date"
                    type="text"
                    value={formData.date}
                    onChange={(e) => handleInputChange("date", e.target.value)}
                    placeholder="Ej: 2024-01-15"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category">Categoría</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      handleInputChange("category", value)
                    }
                  >
                    <SelectTrigger id="category" className="w-full">
                      <SelectValue placeholder="Selecciona una categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {PREDEFINED_CATEGORIES.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <span className="flex items-center gap-2">
                            <span>{category.icon}</span>
                            <span>{category.label}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descripción</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    handleInputChange("description", e.target.value)
                  }
                  placeholder="Descripción del gasto"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="amount">Monto</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) =>
                      handleInputChange("amount", parseFloat(e.target.value))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currency">Moneda</Label>
                  <Input
                    id="currency"
                    value={formData.currency}
                    onChange={(e) =>
                      handleInputChange("currency", e.target.value)
                    }
                    placeholder="PYG"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action buttons */}
          <div className="flex gap-3">
            <Button
              variant="destructive"
              className="flex-1 gap-2"
              onClick={handleCancelar}
              disabled={saving}
            >
              <XIcon className="h-4 w-4" />
              {saving ? "Procesando..." : "Rechazar"}
            </Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleConfirmar}
              disabled={saving}
            >
              <CheckIcon className="h-4 w-4" />
              {saving ? "Enviando..." : "Confirmar"}
            </Button>
          </div>
        </div>

        {/* Image preview */}
        <Card className="lg:sticky lg:top-6 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Comprobante
            </CardTitle>
          </CardHeader>
          <CardContent>
            {boleta.url_imagen ? (
              <div className="space-y-4">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border bg-muted">
                  <Image
                    src={boleta.url_imagen}
                    alt="Comprobante"
                    fill
                    className="object-contain"
                  />
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <a
                    href={boleta.url_imagen}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir imagen en tamaño completo
                  </a>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <ImageIcon className="h-16 w-16 mb-4 opacity-20" />
                <p>No hay imagen del comprobante</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
