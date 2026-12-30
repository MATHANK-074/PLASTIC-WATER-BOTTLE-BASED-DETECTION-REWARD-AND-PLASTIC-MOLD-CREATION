export function formatNumber(value) {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatCurrencyINR(value) {
  return `₹${new Intl.NumberFormat("en-IN").format(value)}`;
}

export function formatWeightKg(value) {
  return `${Number(value).toFixed(2)} kg`;
}
