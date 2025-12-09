export interface Event {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  date: string;
  participants: string[];
  meetingLink?: string;
  timezone?: string;
}

export const events: Event[] = [
  {
    id: "1",
    title: "Daily checkin",
    startTime: "09:00",
    endTime: "10:00",
    date: "2024-02-04",
    participants: ["user1", "user2", "user3"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
  },
  {
    id: "2",
    title: "Call with Leonel Ngoya - UX Designer",
    startTime: "10:00",
    endTime: "11:30",
    date: "2024-02-04",
    participants: ["user1", "user2"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
    timezone: "UTC",
  },
  {
    id: "3",
    title: "Quick Sync",
    startTime: "12:00",
    endTime: "12:15",
    date: "2024-02-04",
    participants: ["user1"],
  },
  {
    id: "4",
    title: "Lunch Meeting",
    startTime: "13:00",
    endTime: "14:00",
    date: "2024-02-04",
    participants: ["user1", "user2"],
  },
  {
    id: "5",
    title: "Team Standup",
    startTime: "14:00",
    endTime: "14:30",
    date: "2024-02-04",
    participants: ["user1", "user2", "user3", "user4"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
  },
  {
    id: "6",
    title: "Design Review",
    startTime: "15:00",
    endTime: "15:45",
    date: "2024-02-04",
    participants: ["user1", "user2", "user3"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
  },
  {
    id: "7",
    title: "Product Review",
    startTime: "16:00",
    endTime: "17:00",
    date: "2024-02-04",
    participants: ["user1", "user2"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
  },
  {
    id: "8",
    title: "Client Call",
    startTime: "17:30",
    endTime: "18:00",
    date: "2024-02-04",
    participants: ["user1", "user2"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
    timezone: "UTC",
  },
  {
    id: "9",
    title: "Evening Standup",
    startTime: "19:00",
    endTime: "19:15",
    date: "2024-02-04",
    participants: ["user1", "user2"],
  },
  {
    id: "10",
    title: "Night Sync",
    startTime: "22:00",
    endTime: "22:30",
    date: "2024-02-04",
    participants: ["user1"],
    meetingLink: "https://meet.google.com/abc-defg-hij",
  }
];

export function getEventsForDate(date: string): Event[] {
  return events.filter((event) => event.date === date);
}

export function getEventsForWeek(startDate: Date): Event[] {
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);

  return events.filter((event) => {
    const eventDate = new Date(event.date);
    return eventDate >= startDate && eventDate <= endDate;
  });
}

export function getTodayEvents(): Event[] {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const dayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1;

  const baseWeekStart = new Date("2024-02-04");
  const baseDayOfWeek =
    baseWeekStart.getDay() === 0 ? 6 : baseWeekStart.getDay() - 1;

  return events.filter((event) => {
    const eventDate = new Date(event.date);
    const eventDayOfWeek =
      eventDate.getDay() === 0 ? 6 : eventDate.getDay() - 1;
    return eventDayOfWeek === dayOfWeek;
  });
}

export function addEvent(event: Omit<Event, "id">): void {
  const newId = String(events.length + 1);
  events.push({
    ...event,
    id: newId,
  });
}
