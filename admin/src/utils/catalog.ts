/**
 * Strips legacy seed markers like `[Dev Seed]`, `(Dev Sample)`, or `[DEVELOPMENT SEED DATA]`
 * so Admin Console displays clean production names across every table and drawer.
 */
export function cleanCatalogLabel(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(
      /\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*/gi,
      ' '
    )
    .replace(/\s{2,}/g, ' ')
    .trim();
}
