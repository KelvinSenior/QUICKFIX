import { formatDuration, formatMoney, formatPrice } from './money';

describe('money formatting', () => {
  it('formats cedis', () => {
    expect(formatMoney('1250.5')).toBe('GH₵1,250.50');
    expect(formatMoney(null)).toBe('');
  });

  it('describes each pricing model', () => {
    expect(formatPrice({ pricing_model: 'fixed', price: '150.00', currency: 'GHS' })).toBe('GH₵150.00');
    expect(formatPrice({ pricing_model: 'hourly', price: '120.00', currency: 'GHS' })).toBe(
      'GH₵120.00 / hour',
    );
    expect(formatPrice({ pricing_model: 'quote', price: null, currency: 'GHS' })).toBe('Quote on request');
  });

  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(90)).toBe('1 h 30 min');
  });
});
