export function timestamp(field: string, value: string): Date {
  // Require an explicit offset. Reject impossible calendar dates that JS normalizes.
  const iso =
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  const match = typeof value === "string" && iso.exec(value);
  if (
    !match ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(match[1]).toISOString().slice(0, 10) !== match[1]
  ) {
    throw new RangeError(`${field} must be a valid timestamp with a timezone`);
  }
  return new Date(value);
}
