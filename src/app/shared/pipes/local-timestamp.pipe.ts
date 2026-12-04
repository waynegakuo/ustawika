import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats an ISO-8601 timestamp into a clear local date/time string for audit trails.
 */
@Pipe({
  name: 'localTimestamp',
})
export class LocalTimestampPipe implements PipeTransform {
  transform(isoTimestamp: string | undefined | null): string {
    if (!isoTimestamp) {
      return '—';
    }
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) {
      return isoTimestamp;
    }

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  }
}
