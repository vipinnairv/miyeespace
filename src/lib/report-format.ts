/** Number formats for reports: whole rupees, lakhs/crores for chart labels, hours and %. */
const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const inr = (n: number) => inr0.format(Math.round(n));
export function inrShort(n: number): string {
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)} K`;
  return inr(n);
}
export const hrs = (n: number) => `${Number.isInteger(Math.round(n * 2) / 2) ? Math.round(n) : (Math.round(n * 2) / 2).toFixed(1)} h`;
export const pctText = (n: number) => `${n >= 10 || n === 0 ? Math.round(n) : n.toFixed(1)}%`;
