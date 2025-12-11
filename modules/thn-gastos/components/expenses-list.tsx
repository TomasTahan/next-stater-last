import { Boleta, BoletaEstado } from "../types";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";

interface ExpensesListProps {
  expenses: Boleta[];
}

// Helper function to get currency symbol
const getCurrencySymbol = (currency: string): string => {
  const symbols: Record<string, string> = {
    CLP: "$",
    ARS: "$",
    BRL: "R$",
    PEN: "S/",
    PYG: "₲",
  };
  return symbols[currency] || currency;
};

// Apple-inspired status colors matching the mobile app
const estadoConfig: Record<
  BoletaEstado,
  {
    label: string;
    color: string;
    bgColor: string;
  }
> = {
  creado: {
    label: "Creado",
    color: "#5AC8FA", // iOS teal
    bgColor: "rgba(90, 200, 250, 0.1)",
  },
  procesando: {
    label: "Procesando",
    color: "#FF9500", // iOS orange
    bgColor: "rgba(255, 149, 0, 0.1)",
  },
  espera: {
    label: "En Espera",
    color: "#AF52DE", // iOS purple
    bgColor: "rgba(175, 82, 222, 0.1)",
  },
  confirmado: {
    label: "Confirmado",
    color: "#34C759", // iOS green
    bgColor: "rgba(52, 199, 89, 0.1)",
  },
  rechazado: {
    label: "Rechazado",
    color: "#FF3B30", // iOS red
    bgColor: "rgba(255, 59, 48, 0.1)",
  },
  reportado: {
    label: "Reportado",
    color: "#007AFF", // iOS blue
    bgColor: "rgba(0, 122, 255, 0.1)",
  },
};

// Group boletas by currency
interface CurrencyGroup {
  moneda: string;
  total: number;
  count: number;
  boletas: Boleta[];
}

const groupBoletasByCurrency = (boletas: Boleta[]): CurrencyGroup[] => {
  const groups = boletas.reduce((acc, boleta) => {
    const currency = boleta.currency || "PYG";
    if (!acc[currency]) {
      acc[currency] = {
        moneda: currency,
        total: 0,
        count: 0,
        boletas: [],
      };
    }
    acc[currency].total += boleta.amount || 0;
    acc[currency].count += 1;
    acc[currency].boletas.push(boleta);
    return acc;
  }, {} as Record<string, CurrencyGroup>);

  return Object.values(groups);
};

export function ExpensesList({ expenses }: ExpensesListProps) {
  if (!expenses || expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-10">
        <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center mb-5 shadow-sm">
          <span className="text-4xl">📋</span>
        </div>
        <h3 className="text-[22px] font-semibold text-black mb-2 text-center tracking-tight">
          No hay gastos registrados
        </h3>
        <p className="text-[15px] text-[#999999] text-center leading-[21px]">
          Agrega tu primera rendición para este viaje
        </p>
      </div>
    );
  }

  const currencyGroups = groupBoletasByCurrency(expenses);

  return (
    <div className="space-y-4">
      {currencyGroups.map((group) => (
        <div
          key={group.moneda}
          className="bg-white rounded-2xl overflow-hidden shadow-sm"
        >
          {/* Currency Header */}
          <div className="flex items-center justify-between px-4 py-4 bg-white border-b border-[#C6C6C8]">
            <div className="flex items-baseline gap-2">
              <span className="text-[20px] font-semibold text-black tracking-tight">
                {group.moneda}
              </span>
              <span className="text-[13px] font-medium text-[#999999]">
                {group.count} {group.count === 1 ? "gasto" : "gastos"}
              </span>
            </div>
            <span className="text-[22px] font-semibold text-black tracking-tight">
              {getCurrencySymbol(group.moneda)}{" "}
              {group.total.toLocaleString("es-CL")}
            </span>
          </div>

          {/* Boletas List */}
          <div className="p-3">
            {group.boletas.map((boleta, index) => {
              const estado = boleta.estado || "espera";
              const config = estadoConfig[estado] || estadoConfig.espera;

              const dateValue = boleta.date || boleta.created_at;
              const dateObj = dateValue ? new Date(dateValue) : null;
              const formattedDate =
                dateObj && !isNaN(dateObj.getTime())
                  ? format(dateObj, "d 'de' MMM, yyyy", { locale: es })
                  : "-";

              return (
                <div key={boleta.id}>
                  <Link
                    href={`/thn-gastos/${boleta.trip_id}/boleta/${boleta.id}`}
                    className="group block"
                  >
                    <div className="relative bg-white rounded-xl p-4 transition-all duration-200 hover:bg-[#F2F2F7] active:bg-[#E5E5EA]">
                      {/* Status indicator line */}
                      <div
                        className="absolute left-0 top-0 w-[3px] h-full rounded-l-xl"
                        style={{ backgroundColor: config.color }}
                      />

                      <div className="pl-2 pr-6">
                        {/* Header: Razon Social + Status */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <h3 className="flex-1 text-[15px] font-semibold text-black tracking-tight line-clamp-1">
                            {boleta.razon_social || "Sin razón social"}
                          </h3>
                          <span
                            className="px-2.5 py-1 rounded-lg text-[12px] font-semibold tracking-tight flex-shrink-0"
                            style={{
                              color: config.color,
                              backgroundColor: config.bgColor,
                            }}
                          >
                            {config.label}
                          </span>
                        </div>

                        {/* Amount */}
                        <div className="flex items-baseline gap-1.5 mb-3">
                          <span className="text-[24px] font-semibold text-black tracking-tight">
                            {getCurrencySymbol(boleta.currency || "PYG")}{" "}
                            {(boleta.amount || 0).toLocaleString("es-CL")}
                          </span>
                          <span className="text-[13px] font-medium text-[#999999]">
                            {boleta.currency || "PYG"}
                          </span>
                        </div>

                        {/* Details Row */}
                        <div className="flex gap-4 mb-2">
                          {boleta.identificador_fiscal && (
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-[#999999] mb-0.5">
                                ID Fiscal
                              </p>
                              <p className="text-[13px] font-medium text-[#3C3C43] tracking-tight truncate">
                                {boleta.identificador_fiscal}
                              </p>
                            </div>
                          )}

                          {boleta.date && (
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-[#999999] mb-0.5">
                                Fecha
                              </p>
                              <p className="text-[13px] font-medium text-[#3C3C43] tracking-tight">
                                {formattedDate}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Description */}
                        {boleta.description && (
                          <p className="text-[13px] text-[#3C3C43] leading-[18px] line-clamp-2 mb-1">
                            {boleta.description}
                          </p>
                        )}

                        {/* Category */}
                        {boleta.category && (
                          <div className="mt-2">
                            <span className="inline-block px-2 py-0.5 bg-[#F2F2F7] text-[12px] font-medium text-[#3C3C43] rounded-md">
                              {boleta.category}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Chevron */}
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <ChevronRightIcon className="h-5 w-5 text-[#999999] transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </Link>

                  {/* Separator between cards */}
                  {index < group.boletas.length - 1 && (
                    <div className="h-3" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
