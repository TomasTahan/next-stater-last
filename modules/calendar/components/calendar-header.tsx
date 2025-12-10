"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useState } from "react";
import {
  Bell,
  Calendar as CalendarIcon,
  Plus,
  Github,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateEventDialog } from "./create-event-dialog";
import { SchedulePopover } from "./schedule-popover";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useCalendarStore } from "../store/calendar-store";
import { getTodayEvents } from "../mock-data/events";

export function CalendarHeader() {
  const { currentWeekStart } = useCalendarStore();
  const todayEvents = getTodayEvents();
  const meetingsCount = todayEvents.filter(
    (e) =>
      e.title.toLowerCase().includes("call") ||
      e.title.toLowerCase().includes("meeting")
  ).length;
  const eventsCount = todayEvents.length - meetingsCount;
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  return (
    <>
      <CreateEventDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
      <div className="border-b border-border bg-background">
        <div className="px-3 md:px-6 py-2.5 md:py-3">
          <div className="flex items-center justify-between gap-2 md:gap-3 flex-nowrap">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <SidebarTrigger className="shrink-0" />
              <div className="flex-1 min-w-0">
                <h1 className="text-sm md:text-base lg:text-lg font-semibold text-foreground truncate mb-0 md:mb-1">
                  {format(currentWeekStart, "dd 'de' MMMM, yyyy", {
                    locale: es,
                  })}
                </h1>
                <p className="hidden md:block text-xs text-muted-foreground">
                  Tienes {meetingsCount} reunión
                  {meetingsCount !== 1 ? "es" : ""} y {eventsCount} evento
                  {eventsCount !== 1 ? "s" : ""} hoy 🗓️
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 md:gap-1.5 lg:gap-2 shrink-0">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative size-7 md:size-8 shrink-0"
                  >
                    <Bell className="size-4" />
                    <span className="absolute top-1 right-1 size-1 bg-red-500 rounded-full" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80">
                  <DropdownMenuLabel>Notificaciones</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 w-full">
                      <CheckCircle2 className="size-4 text-green-500" />
                      <span className="text-sm font-medium flex-1">
                        Reunión confirmada
                      </span>
                      <span className="text-xs text-muted-foreground">
                        hace 2m
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-6">
                      Check-in diario confirmado para mañana a las 9:00 AM
                    </p>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 w-full">
                      <Clock className="size-4 text-blue-500" />
                      <span className="text-sm font-medium flex-1">
                        Recordatorio
                      </span>
                      <span className="text-xs text-muted-foreground">
                        hace 15m
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-6">
                      Team Standup comienza en 30 minutos
                    </p>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 w-full">
                      <AlertCircle className="size-4 text-orange-500" />
                      <span className="text-sm font-medium flex-1">
                        Evento actualizado
                      </span>
                      <span className="text-xs text-muted-foreground">
                        hace 1h
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-6">
                      La hora del Design Workshop cambió a 2:00 PM
                    </p>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 w-full">
                      <CheckCircle2 className="size-4 text-green-500" />
                      <span className="text-sm font-medium flex-1">
                        Nuevo participante
                      </span>
                      <span className="text-xs text-muted-foreground">
                        hace 3h
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-6">
                      Sarah se unió a la reunión de Sprint Planning
                    </p>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="justify-center cursor-pointer">
                    <span className="text-xs text-muted-foreground">
                      Ver todas las notificaciones
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <SchedulePopover>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-7 md:size-8 shrink-0 md:w-auto md:px-2 md:gap-1.5"
                >
                  <CalendarIcon className="size-4" />
                  <span className="hidden lg:inline">Agendar</span>
                </Button>
              </SchedulePopover>

              <Button
                size="icon"
                className="size-7 md:size-8 shrink-0 md:w-auto md:px-2 md:gap-1.5 bg-foreground text-background hover:bg-foreground/90"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="size-4" />
                <span className="hidden lg:inline">Crear Evento</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
