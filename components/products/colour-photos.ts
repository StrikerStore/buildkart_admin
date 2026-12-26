import type { VariantDraft } from '@StrikerStore/contract';

/**
 * One photo per colour, stored on every variant of that colour.
 *
 * The option that holds the colour can be in any position: first on paint,
 * second on wire. `axis` below is its index, matching `optionValues`.
 */
const COLOUR_NAME = /colou?r|shade|रंग/i;

/** The photo a value has: the first of its variants to carry one. */
export function photoOf(
  variants: readonly VariantDraft[],
  axis: number,
  value: string,
): string | null {
  return (
    variants.find((v) => v.optionValues[axis] === value && v.imageMediaId !== null)?.imageMediaId ??
    null
  );
}

/** Whether every value on this option has one photo, or none, across its variants. */
function photosFollow(variants: readonly VariantDraft[], axis: number): boolean {
  const seen = new Map<string, string | null>();
  for (const variant of variants) {
    const value = variant.optionValues[axis] ?? '';
    if (!seen.has(value)) seen.set(value, variant.imageMediaId);
    else if (seen.get(value) !== variant.imageMediaId) return false;
  }
  return true;
}

/**
 * Which option the photos belong to: the one the stored photos already follow,
 * otherwise the one named like a colour, otherwise none.
 */
export function photoAxisOf(
  axisNames: readonly string[],
  variants: readonly VariantDraft[],
): number | null {
  const named = axisNames.findIndex((name) => COLOUR_NAME.test(name));
  if (variants.some((v) => v.imageMediaId !== null)) {
    if (named !== -1 && photosFollow(variants, named)) return named;
    const followed = axisNames.findIndex((_, axis) => photosFollow(variants, axis));
    if (followed !== -1) return followed;
  }
  return named === -1 ? null : named;
}

/** Gives one value's photo to all of its variants. Null takes it away. */
export function withPhoto(
  variants: readonly VariantDraft[],
  axis: number,
  value: string,
  mediaId: string | null,
): VariantDraft[] {
  return variants.map((v) => (v.optionValues[axis] === value ? { ...v, imageMediaId: mediaId } : v));
}

/**
 * After the options change, gives each row its colour's photo: a size added
 * later must not arrive without one. What the form showed before wins over what
 * a restored row remembers.
 */
export function inheritPhotos(
  next: readonly VariantDraft[],
  axis: number,
  previous: readonly VariantDraft[],
): VariantDraft[] {
  return next.map((variant) => {
    const value = variant.optionValues[axis];
    if (value === undefined) return variant;
    const known = previous.some((v) => v.optionValues[axis] === value);
    return { ...variant, imageMediaId: photoOf(known ? previous : next, axis, value) };
  });
}

/** Clears photos that are no longer among the product's images. */
export function withoutMissingPhotos(
  variants: readonly VariantDraft[],
  mediaIds: ReadonlySet<string>,
): VariantDraft[] {
  return variants.map((v) =>
    v.imageMediaId !== null && !mediaIds.has(v.imageMediaId) ? { ...v, imageMediaId: null } : v,
  );
}
