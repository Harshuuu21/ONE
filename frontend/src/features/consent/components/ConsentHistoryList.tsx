import { formatDate, formatTime } from '@/lib/utils/date';
import type { ConsentEvent } from '../types';

/** Every time a consent was given, used or withdrawn. */
export function ConsentHistoryList({ events }: { events: ConsentEvent[] }) {
  return (
    <ul className="divide-y divide-border rounded-3xl border border-border bg-card text-sm">
      {events.map((event) => (
        <li key={event.id} className="flex justify-between gap-4 px-5 py-3">
          <span>{event.eventType.charAt(0) + event.eventType.slice(1).toLowerCase().replace(/_/g, ' ')}</span>
          <span className="text-muted-foreground">
            {formatDate(event.createdAt)}, {formatTime(event.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
