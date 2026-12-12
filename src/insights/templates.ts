export function pickVariant<T>(variants: readonly [T, ...T[]], seed: number): T {
  const index = Math.abs(Math.trunc(seed)) % variants.length;
  return variants[index] ?? variants[0];
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 1) {
    return 'under a minute';
  }
  if (minutes < 60) {
    const rounded = Math.round(minutes);
    return `${rounded} ${rounded === 1 ? 'minute' : 'minutes'}`;
  }
  const hours = minutes / 60;
  if (hours < 24) {
    const rounded = Math.round(hours * 10) / 10;
    return `${rounded} ${rounded === 1 ? 'hour' : 'hours'}`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}
