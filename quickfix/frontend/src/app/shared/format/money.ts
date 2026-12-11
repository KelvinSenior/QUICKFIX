import { Pipe, PipeTransform } from '@angular/core';

export type PricingModel = 'fixed' | 'hourly' | 'quote';

export interface Priced {
  pricing_model: PricingModel;
  price: string | null;
  currency: string;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** "GH₵1,250.50". Amounts arrive from the API as decimal strings and are never summed here. */
export function formatMoney(amount: string | number | null, currency = 'GHS'): string {
  if (amount === null || amount === '') {
    return '';
  }
  let formatter = formatters.get(currency);
  if (!formatter) {
    // en-GH renders the cedi as "GH₵"; other currencies get their usual symbol.
    formatter = new Intl.NumberFormat('en-GH', { style: 'currency', currency });
    formatters.set(currency, formatter);
  }
  return formatter.format(Number(amount));
}

/** How an offering is priced, in words: "GH₵150.00", "GH₵120.00 / hour", "Quote on request". */
export function formatPrice(item: Priced): string {
  switch (item.pricing_model) {
    case 'quote':
      return 'Quote on request';
    case 'hourly':
      return `${formatMoney(item.price, item.currency)} / hour`;
    default:
      return formatMoney(item.price, item.currency);
  }
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) {
    return `${rest} min`;
  }
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: string | number | null, currency = 'GHS'): string {
    return formatMoney(amount, currency);
  }
}

@Pipe({ name: 'price' })
export class PricePipe implements PipeTransform {
  transform(item: Priced): string {
    return formatPrice(item);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number): string {
    return formatDuration(minutes);
  }
}
