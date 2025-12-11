"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { RealtimeChannel } from "@supabase/supabase-js";

export default function RealtimeTestPage() {
  const [status, setStatus] = useState<string>("Iniciando...");
  const [logs, setLogs] = useState<string[]>([]);
  const [trips, setTrips] = useState<any[]>([]);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${timestamp}] ${message}`]);
    console.log(`[RealtimeTest] ${message}`);
  };

  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel;

    const setup = async () => {
      addLog("Obteniendo sesión...");
      const {
        data: { session },
      } = await supabase.auth.getSession();
      addLog(
        `Sesión: ${
          session ? `Usuario: ${session.user.email}` : "No hay sesión (anon)"
        }`
      );

      addLog("Cargando viajes iniciales...");
      const { data, error } = await supabase.from("trips").select("*").limit(5);
      if (error) {
        addLog(`Error cargando viajes: ${error.message}`);
      } else {
        setTrips(data || []);
        addLog(`Viajes cargados: ${data?.length || 0}`);
      }

      addLog("Creando canal de realtime...");
      channel = supabase
        .channel("test-realtime-trips")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips" },
          (payload) => {
            addLog(`Evento recibido: ${payload.eventType}`);
            console.log("Payload:", payload);
          }
        )
        .subscribe((subscriptionStatus) => {
          addLog(`Estado de suscripción: ${subscriptionStatus}`);
          setStatus(subscriptionStatus);
        });
    };

    setup();

    return () => {
      if (channel) {
        addLog("Limpiando canal...");
        supabase.removeChannel(channel);
      }
    };
  }, []);

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Test de Realtime</h1>

      <div className="flex items-center gap-2">
        <span className="font-medium">Estado:</span>
        <span
          className={`px-3 py-1 rounded-full text-sm ${
            status === "SUBSCRIBED"
              ? "bg-green-500/20 text-green-400"
              : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
              ? "bg-red-500/20 text-red-400"
              : "bg-yellow-500/20 text-yellow-400"
          }`}
        >
          {status}
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h2 className="font-semibold mb-2">Logs</h2>
          <div className="bg-muted p-4 rounded-lg h-64 overflow-auto font-mono text-xs space-y-1">
            {logs.map((log, i) => (
              <div key={i}>{log}</div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-semibold mb-2">Viajes ({trips.length})</h2>
          <div className="bg-muted p-4 rounded-lg h-64 overflow-auto text-sm space-y-2">
            {trips.map((trip) => (
              <div key={trip.id} className="bg-background p-2 rounded">
                {trip.trip_number} - {trip.driver}
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="text-muted-foreground text-sm">
        Abre la consola del navegador (F12) para ver logs detallados. Si el
        estado es SUBSCRIBED y ves los viajes, el realtime funciona.
      </p>
    </div>
  );
}
