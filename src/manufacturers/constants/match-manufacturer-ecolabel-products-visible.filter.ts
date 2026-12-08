/**
 * Public ecolabelled-product visibility for a manufacturer document
 * (or nested `manufacturer.*`). Missing / true → visible; explicit false → hidden.
 * Does **not** affect manufacturer listing endpoints.
 */
export function matchManufacturerEcolabelProductsVisible(
  fieldPrefix = 'manufacturer',
): Record<string, unknown> {
  const p = fieldPrefix ? `${fieldPrefix}.` : '';
  const field = `${p}ecolabelProductsVisible`;
  return {
    $nor: [
      { [field]: false },
      { [field]: 'false' },
      { [field]: 0 },
      { [field]: '0' },
    ],
  };
}

/** True unless the manufacturer explicitly hid ecolabel products. */
export function isEcolabelProductsVisibleValue(
  value: unknown,
): boolean {
  return !(
    value === false ||
    value === 0 ||
    value === '0' ||
    value === 'false'
  );
}
