import { SiteHeader } from "@/components/site-header";
import { CalendarControls } from "@/modules/calendar/components/calendar-controls";
import { CalendarHeader } from "@/modules/calendar/components/calendar-header";
import { CalendarView } from "@/modules/calendar/components/calendar-view";

export default function CalendarPage() {
  return (
    <div className="h-svh md:h-[calc(100svh-1rem)] overflow-hidden lg:p-2 w-full">
      <div className="lg:border lg:rounded-md overflow-hidden flex flex-col items-center justify-start bg-container h-full w-full bg-background">
        <div className="w-full">
          <CalendarHeader />
          <CalendarControls />
        </div>
        <div className="flex-1 overflow-hidden w-full">
          <CalendarView />
        </div>
      </div>
    </div>
  );
}
