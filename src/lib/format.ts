export function money(cents: number, symbol = "$") {
  const v = (cents / 100).toFixed(2);
  return symbol.length > 1 ? `${symbol} ${v}` : `${symbol}${v}`;
}

export function timeAgo(d: string | Date) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function clock(d: string | Date) {
  return new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
