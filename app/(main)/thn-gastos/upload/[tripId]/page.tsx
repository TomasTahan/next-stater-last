"use client";

import { useRef, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Camera,
  ImagePlus,
  Loader2,
  X,
  CheckIcon,
  ArrowLeftIcon,
  PlusIcon,
} from "lucide-react";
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

type UploadState = "idle" | "preview" | "category" | "uploading" | "success";

export default function MobileUploadPage() {
  const params = useParams();
  const router = useRouter();
  const tripId = params.tripId as string;
  const supabase = useMemo(() => createClient(), []);

  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Check if user is authenticated and trip exists
  const { data: trip, isLoading: tripLoading } = useQuery({
    queryKey: ["trip-upload", tripId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trips")
        .select("id, trip_number, driver")
        .eq("id", tripId)
        .single();

      if (error) throw error;
      return data;
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setUploadState("preview");
  };

  const handleConfirmPhoto = () => {
    setUploadState("category");
  };

  const handleConfirmUpload = async () => {
    if (!selectedFile || !selectedCategory) return;

    setUploadState("uploading");

    try {
      // Generate unique filename
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random()
        .toString(36)
        .substring(2)}.${fileExt}`;
      const filePath = `nuevos/${fileName}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("rendiciones")
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("rendiciones")
        .getPublicUrl(filePath);

      // Fire-and-forget: Call edge function to process receipt
      // Don't await - the function creates the boleta immediately in "procesando" state
      // and the AI analysis happens in the background
      supabase.functions
        .invoke("process-receipt", {
          body: {
            trip_id: tripId,
            fotoUrl: urlData.publicUrl,
            conductor_description: selectedCategory,
          },
        })
        .then(({ data, error }) => {
          if (error) {
            console.error("Edge function error:", error);
          } else {
            console.log("Receipt processed:", {
              boleta_id: data?.data?.boleta_id,
              category: selectedCategory,
              tripId,
            });
          }
        });

      // Show success immediately - the boleta is created, AI processes in background
      setUploadState("success");
      toast.success("Boleta enviada a procesar");
    } catch (error: any) {
      console.error("Error uploading:", error);
      const errorMessage = error?.message || "Error desconocido";
      toast.error(`Error al subir: ${errorMessage}`);
      setUploadState("category");
    }
  };

  const handleTakeAnother = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setSelectedCategory(null);
    setUploadState("idle");
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const handleCancel = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    handleTakeAnother();
  };

  const handleBackToPreview = () => {
    setSelectedCategory(null);
    setUploadState("preview");
  };

  if (tripLoading) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-svh flex flex-col items-center justify-center bg-background p-4 gap-4">
        <p className="text-destructive">Viaje no encontrado</p>
        <Button variant="outline" onClick={() => router.push("/thn-gastos")}>
          Volver
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background p-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push(`/thn-gastos/${tripId}`)}
        >
          <ArrowLeftIcon className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-lg font-semibold">Subir Boleta</h1>
          <p className="text-sm text-muted-foreground">
            Viaje {trip.trip_number} - {trip.driver}
          </p>
        </div>
      </div>

      {/* Hidden file inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        className="hidden"
        disabled={uploadState === "uploading"}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={uploadState === "uploading"}
      />

      {/* Main content */}
      {uploadState === "idle" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                ¿Cómo quieres agregar la boleta?
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <Button
                variant="outline"
                className="h-28 flex flex-col gap-2"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-8 w-8" />
                <span>Tomar Foto</span>
              </Button>
              <Button
                variant="outline"
                className="h-28 flex flex-col gap-2"
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImagePlus className="h-8 w-8" />
                <span>Galería</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {uploadState === "preview" && previewUrl && (
        <div className="space-y-4">
          <div className="relative rounded-lg overflow-hidden border bg-muted">
            <img
              src={previewUrl}
              alt="Preview"
              className="w-full h-auto max-h-[50vh] object-contain"
            />
            <Button
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2"
              onClick={handleCancel}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={handleCancel}>
              Cancelar
            </Button>
            <Button className="flex-1 gap-2" onClick={handleConfirmPhoto}>
              Continuar
            </Button>
          </div>
        </div>
      )}

      {uploadState === "category" && previewUrl && (
        <div className="space-y-4">
          {/* Small preview */}
          <div className="relative rounded-lg overflow-hidden border bg-muted h-24">
            <img
              src={previewUrl}
              alt="Preview"
              className="w-full h-full object-cover"
            />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Selecciona la categoría
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2">
                {PREDEFINED_CATEGORIES.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={
                      selectedCategory === cat.id ? "default" : "outline"
                    }
                    className="h-auto py-3 px-2 flex flex-col gap-1 text-xs"
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    <span className="text-lg">{cat.icon}</span>
                    <span className="text-center leading-tight">
                      {cat.label}
                    </span>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={handleBackToPreview}
            >
              Atrás
            </Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleConfirmUpload}
              disabled={!selectedCategory}
            >
              <CheckIcon className="h-4 w-4" />
              Subir
            </Button>
          </div>
        </div>
      )}

      {uploadState === "uploading" && (
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Subiendo boleta...</p>
        </div>
      )}

      {uploadState === "success" && (
        <div className="space-y-6">
          <div className="flex flex-col items-center justify-center h-48 gap-4">
            <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckIcon className="h-8 w-8 text-green-500" />
            </div>
            <p className="text-lg font-medium">¡Boleta subida!</p>
            <p className="text-sm text-muted-foreground text-center">
              La boleta ya aparece en la pantalla del PC
            </p>
          </div>
          <Button
            className="w-full gap-2"
            size="lg"
            onClick={handleTakeAnother}
          >
            <PlusIcon className="h-5 w-5" />
            Subir otra boleta
          </Button>
        </div>
      )}
    </div>
  );
}
