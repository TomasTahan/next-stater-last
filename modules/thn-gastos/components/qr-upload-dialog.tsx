"use client";

import { QRCodeSVG } from "qrcode.react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SmartphoneIcon, RefreshCwIcon } from "lucide-react";

interface QrUploadDialogProps {
  tripId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QrUploadDialog({
  tripId,
  open,
  onOpenChange,
}: QrUploadDialogProps) {
  // Build the URL for mobile upload
  // Use environment variable for local network access if available, otherwise fallback to window origin
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const baseUrl =
    appUrl || (typeof window !== "undefined" ? window.location.origin : "");
  const uploadUrl = `${baseUrl}/thn-gastos/upload/${tripId}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SmartphoneIcon className="h-5 w-5" />
            Escanea con tu teléfono
          </DialogTitle>
          <DialogDescription>
            Escanea este código QR para abrir la cámara en tu teléfono y subir
            boletas directamente a este viaje.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-6 py-6">
          <div className="bg-white p-4 rounded-xl shadow-inner">
            <QRCodeSVG
              value={uploadUrl}
              size={200}
              level="M"
              includeMargin={false}
            />
          </div>

          <p className="text-sm text-muted-foreground text-center max-w-xs">
            Las fotos que subas aparecerán automáticamente en esta pantalla.
          </p>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <RefreshCwIcon className="h-3 w-3 animate-spin" />
            Esperando fotos...
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
