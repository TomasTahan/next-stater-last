"use client";

import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PlusIcon, UploadIcon, XIcon, QrCodeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrUploadDialog } from "./qr-upload-dialog";

interface AddExpenseDialogProps {
  tripId: string;
  children?: React.ReactNode;
}

export function AddExpenseDialog({ tripId, children }: AddExpenseDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <>
      <QrUploadDialog
        tripId={tripId}
        open={qrDialogOpen}
        onOpenChange={setQrDialogOpen}
      />
      <Dialog>
        <DialogTrigger asChild>
          {children || (
            <Button className="gap-2">
              <PlusIcon className="h-4 w-4" />
              Agregar Boleta
            </Button>
          )}
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Agregar Boleta</DialogTitle>
            <DialogDescription>
              Sube una imagen de la boleta o usa tu teléfono para sacar fotos.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 py-4">
            {!selectedFile ? (
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />

                <Button
                  variant="outline"
                  className="h-32 flex flex-col items-center justify-center gap-3 border-dashed border-2 hover:bg-secondary/50"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadIcon className="h-8 w-8 text-muted-foreground" />
                  <span>Cargar Boleta</span>
                </Button>

                <Button
                  variant="outline"
                  className="h-32 flex flex-col items-center justify-center gap-3 border-dashed border-2 hover:bg-secondary/50"
                  onClick={() => setQrDialogOpen(true)}
                >
                  <QrCodeIcon className="h-8 w-8 text-muted-foreground" />
                  <span>Sacar Foto</span>
                  <span className="text-xs text-muted-foreground">
                    con teléfono
                  </span>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="relative aspect-video w-full overflow-hidden rounded-lg border bg-muted">
                  {selectedFile.type.startsWith("image/") && (
                    <img
                      src={URL.createObjectURL(selectedFile)}
                      alt="Preview"
                      className="absolute inset-0 h-full w-full object-contain bg-black/50"
                    />
                  )}
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute right-2 top-2 h-8 w-8 rounded-full"
                    onClick={clearFile}
                  >
                    <XIcon className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={clearFile}>
                    Cancelar
                  </Button>
                  <Button>Continuar</Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
