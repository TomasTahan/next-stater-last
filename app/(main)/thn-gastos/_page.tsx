"use client";

import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

export default function ThnGastosPage() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);

    try {
      const supabase = createClient();

      // Generar nombre único para el archivo
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random()
        .toString(36)
        .substring(2)}.${fileExt}`;
      const filePath = `nuevos/${fileName}`;

      // Subir archivo a Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("rendiciones")
        .upload(filePath, file);

      if (uploadError) {
        throw uploadError;
      }

      // Obtener URL pública
      const { data: urlData } = supabase.storage
        .from("rendiciones")
        .getPublicUrl(filePath);

      setImageUrl(urlData.publicUrl);
      toast.success("Imagen subida correctamente");
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Error al subir la imagen");
    } finally {
      setIsUploading(false);
      // Limpiar el input para permitir subir el mismo archivo de nuevo
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  };

  const handleRemoveImage = () => {
    setImageUrl(null);
  };

  return (
    <div className="flex flex-col min-h-svh">
      <SiteHeader title="Thn Gastos" showBack />

      <div className="flex-1 p-4 space-y-4">
        {/* Input oculto para la cámara */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
          disabled={isUploading}
        />

        {/* Input oculto para la galería */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          disabled={isUploading}
        />

        {/* Botones para cámara y galería */}
        <div className="flex gap-2">
          <Button
            onClick={() => cameraInputRef.current?.click()}
            className="flex-1 gap-2"
            size="lg"
            disabled={isUploading}
          >
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Camera className="h-5 w-5" />
            )}
            {isUploading ? "Subiendo..." : "Tomar Foto"}
          </Button>
          <Button
            onClick={() => galleryInputRef.current?.click()}
            variant="outline"
            className="flex-1 gap-2"
            size="lg"
            disabled={isUploading}
          >
            <ImagePlus className="h-5 w-5" />
            Galería
          </Button>
        </div>

        {/* Vista previa de la imagen subida */}
        {imageUrl && (
          <div className="relative rounded-lg overflow-hidden border bg-muted">
            <img
              src={imageUrl}
              alt="Foto subida"
              className="w-full h-auto object-contain max-h-[60vh]"
            />
            <Button
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2"
              onClick={handleRemoveImage}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Estado de carga */}
        {isUploading && (
          <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed rounded-lg text-muted-foreground gap-2">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p>Subiendo imagen...</p>
          </div>
        )}

        {/* Mensaje cuando no hay imagen */}
        {!imageUrl && !isUploading && (
          <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-lg text-muted-foreground">
            <p>La foto aparecerá aquí</p>
          </div>
        )}
      </div>
    </div>
  );
}
