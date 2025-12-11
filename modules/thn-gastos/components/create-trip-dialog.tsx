import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useState } from "react";
// import { useTrips } from "../hooks/use-trips";
import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type TripInput = {
  trip_number: string;
  driver_id: string;
  driver: string;
  monto_adelantado?: number;
  moneda_adelantado?: string;
};

export function CreateTripDialog() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState("");

  const { data: drivers, isLoading: isLoadingDrivers } = useQuery({
    queryKey: ["drivers"],
    queryFn: async () => {
      const response = await supabase.from("drivers_info").select("*");
      return response.data;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000,
  });

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (data: TripInput) => {
      const { data: inserted, error } = await supabase
        .from("trips")
        .insert(data)
        .select()
        .single();
      if (error) throw error;
      return inserted;
    },
    // Optimistic update: añade el viaje al cache ANTES de que termine el insert
    onMutate: async (newTrip) => {
      // Cancelar queries en progreso para evitar sobrescribir
      await queryClient.cancelQueries({ queryKey: ["trips"] });

      // Guardar snapshot del estado anterior (para rollback si falla)
      const previousTrips = queryClient.getQueryData(["trips"]);

      // Añadir optimisticamente al cache
      queryClient.setQueryData(["trips"], (old: unknown[] | undefined) => {
        const optimisticTrip = {
          ...newTrip,
          id: `temp-${Date.now()}`, // ID temporal
          created_at: new Date().toISOString(),
          status: "planned",
          boletas_count: 0,
        };
        return old ? [optimisticTrip, ...old] : [optimisticTrip];
      });

      return { previousTrips };
    },
    // Si hay error, revertir al estado anterior
    onError: (error, _newTrip, context) => {
      console.error("Error creating trip:", error);
      if (context?.previousTrips) {
        queryClient.setQueryData(["trips"], context.previousTrips);
      }
      toast.error("Error al crear el viaje");
    },
    // Cuando termina exitosamente, reemplazar el temporal con el real
    onSuccess: (createdTrip) => {
      queryClient.setQueryData(
        ["trips"],
        (old: Array<{ id?: string }> | undefined) => {
          if (!old) return [createdTrip];
          return old.map((t) => (t.id?.startsWith("temp-") ? createdTrip : t));
        }
      );
      toast.success("Viaje creado exitosamente");
    },
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedDriverId) {
      toast.error("Por favor selecciona un conductor");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const tripNumber = formData.get("trip_number") as string;
    const monto = formData.get("monto_adelantado")
      ? Number(formData.get("monto_adelantado"))
      : undefined;
    const moneda = (formData.get("moneda_adelantado") as string) || undefined;

    const driver = drivers?.find((d) => d.user_id === selectedDriverId);
    const driverName = driver?.nombre_completo || "Desconocido";

    await mutateAsync({
      trip_number: tripNumber,
      driver_id: selectedDriverId,
      driver: driverName,
      monto_adelantado: monto,
      moneda_adelantado: moneda,
    });

    // Reset form
    setSelectedDriverId("");
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Viaje
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Viaje</DialogTitle>
          <DialogDescription>
            Ingresa los detalles del nuevo viaje.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="trip_number">Número de Viaje</Label>
            <Input
              id="trip_number"
              name="trip_number"
              placeholder="Ej: TRIP-1234"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="driver">Conductor</Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between"
                  disabled={isLoadingDrivers}
                >
                  {selectedDriverId
                    ? drivers?.find((driver) => driver.user_id === selectedDriverId)
                        ?.nombre_completo
                    : isLoadingDrivers
                    ? "Cargando..."
                    : "Seleccionar conductor..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0">
                <Command>
                  <CommandInput placeholder="Buscar conductor..." />
                  <CommandList>
                    <CommandEmpty>No se encontró conductor.</CommandEmpty>
                    <CommandGroup>
                      {drivers?.map((driver) => (
                        <CommandItem
                          key={driver.user_id}
                          value={driver.nombre_completo}
                          onSelect={() => {
                            setSelectedDriverId(driver.user_id);
                            setOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedDriverId === driver.user_id
                                ? "opacity-100"
                                : "opacity-0"
                            )}
                          />
                          {driver.nombre_completo}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="monto">Anticipo (Opcional)</Label>
              <Input
                id="monto"
                name="monto_adelantado"
                type="number"
                placeholder="0"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="moneda">Moneda</Label>
              <Select name="moneda_adelantado" defaultValue="CLP">
                <SelectTrigger>
                  <SelectValue placeholder="Moneda" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLP">CLP</SelectItem>
                  <SelectItem value="ARS">ARS</SelectItem>
                  <SelectItem value="BRL">BRL</SelectItem>
                  <SelectItem value="PEN">PEN</SelectItem>
                  <SelectItem value="PYG">PYG</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crear Viaje
              </Button>
            </DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
