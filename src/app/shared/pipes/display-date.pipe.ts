import { Pipe, PipeTransform } from '@angular/core';
import { formatIsoDateForDisplay } from '../utils';

/**
 * Formats a YYYY-MM-DD clinical date (e.g., Planned Date of Service, coverage window)
 * safely without local timezone day-shift.
 */
@Pipe({
  name: 'displayDate',
})
export class DisplayDatePipe implements PipeTransform {
  transform(isoDate: string | undefined | null): string {
    if (!isoDate) {
      return '—';
    }
    return formatIsoDateForDisplay(isoDate);
  }
}
