import { useEffect, useState } from 'react';
import { todayISO } from './utils/dateUtils';

/** Today's local date, refreshed every minute so the week/month roll over if the app stays open. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
