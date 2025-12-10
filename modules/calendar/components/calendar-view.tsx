"use client";

import { format } from "date-fns";
import { useCalendarStore } from "../store/calendar-store";
import { Event } from "../mock-data/events";
import { useCallback, useEffect, useRef, useState } from "react";
import { EventSheet } from "./event-sheet";
import { CalendarWeekHeader } from "./calendar-week-header";
import { CalendarHoursColumn } from "./calendar-hours-column";
import { CalendarDayColumn } from "./calendar-day-column";
import { getCurrentTimePosition } from "./calendar-utils";

export function CalendarView() {
  const {
    goToNextWeek,
    goToPreviousWeek,
    getWeekDays,
    getCurrentWeekEvents,
    scrollToCurrentTimeTrigger,
  } = useCalendarStore();
  const weekDays = getWeekDays();
  const events = getCurrentWeekEvents();
  const hoursScrollRef = useRef<HTMLDivElement>(null);
  const daysScrollRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const today = new Date();

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const eventsByDay: Record<string, Event[]> = {};
  weekDays.forEach((day) => {
    const dayStr = format(day, "yyyy-MM-dd");
    eventsByDay[dayStr] = events.filter((e) => e.date === dayStr);
  });

  const isTodayInWeek = weekDays.some(
    (day) => format(day, "yyyy-MM-dd") === format(today, "yyyy-MM-dd")
  );

  // Función para hacer scroll a la hora actual
  const scrollToCurrentTime = useCallback(() => {
    const currentTimeOffset = getCurrentTimePosition(new Date());
    const scrollPosition = Math.max(0, currentTimeOffset - 100);

    if (hoursScrollRef.current) {
      hoursScrollRef.current.scrollTop = scrollPosition;
    }
    daysScrollRefs.current.forEach((ref) => {
      if (ref) {
        ref.scrollTop = scrollPosition;
      }
    });
  }, []);

  // Scroll inicial al montar el componente
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      scrollToCurrentTime();
    });
    const timeoutId = setTimeout(scrollToCurrentTime, 200);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
    };
  }, [scrollToCurrentTime]);

  // Scroll cuando se presiona el botón "Hoy"
  useEffect(() => {
    if (scrollToCurrentTimeTrigger > 0) {
      // Pequeño delay para permitir que la UI se actualice primero
      const timeoutId = setTimeout(scrollToCurrentTime, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [scrollToCurrentTimeTrigger, scrollToCurrentTime]);

  const handleHoursScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    daysScrollRefs.current.forEach((ref) => {
      if (ref) {
        ref.scrollTop = scrollTop;
      }
    });
  };

  const handleDayScroll =
    (index: number) => (e: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = e.currentTarget.scrollTop;
      if (hoursScrollRef.current) {
        hoursScrollRef.current.scrollTop = scrollTop;
      }
      daysScrollRefs.current.forEach((ref, idx) => {
        if (ref && idx !== index) {
          ref.scrollTop = scrollTop;
        }
      });
    };

  const handleEventClick = (event: Event) => {
    setSelectedEvent(event);
    setSheetOpen(true);
  };

  return (
    <>
      <EventSheet
        event={selectedEvent}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />
      <div className="flex flex-col h-full overflow-x-auto w-full">
        <CalendarWeekHeader
          weekDays={weekDays}
          onPreviousWeek={goToPreviousWeek}
          onNextWeek={goToNextWeek}
        />

        <div className="flex flex-1 overflow-hidden min-w-full w-max">
          <CalendarHoursColumn
            onScroll={handleHoursScroll}
            scrollRef={hoursScrollRef}
          />

          {weekDays.map((day, dayIndex) => {
            const dayStr = format(day, "yyyy-MM-dd");
            const dayEvents = eventsByDay[dayStr] || [];

            return (
              <CalendarDayColumn
                key={day.toISOString()}
                day={day}
                dayIndex={dayIndex}
                events={dayEvents}
                today={today}
                isTodayInWeek={isTodayInWeek}
                currentTime={currentTime}
                onScroll={handleDayScroll}
                scrollRef={(el) => {
                  daysScrollRefs.current[dayIndex] = el;
                }}
                onEventClick={handleEventClick}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
