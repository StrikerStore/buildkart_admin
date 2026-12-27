import type { VariantDraft } from '@StrikerStore/contract';

/**
 * Photos for a product's options, stored on the variants themselves.
 *
 * A photo belongs to one value of one option (Red, whatever the size) or to a
 * combination (1 sq mm in Red). `axes` below lists the options it depends on,
 * as indexes into `optionValues`, in order; empty means no option photos.
 */
const COLOUR_NAME = /colou?r|shade|रंग/i;

const SEPARATOR = '\u001F';

/** Which photo group a variant is in, for the options the photos depend on. */
export function photoKey(variant: VariantDraft, axes: readonly number[]): string {
  return axes.map((axis) => variant.optionValues[axis] ?? '').join(SEPARATOR);
}

/** A group's name on screen: "Red", or "1 sq mm / Red". */
export function photoLabel(key: string): string {
  return key.split(SEPARATOR).join(' / ');
}

/** The photo a group has: the first of its variants to carry one. */
export function photoOf(
  variants: readonly VariantDraft[],
  axes: readonly number[],
  key: string,
): string | null {
  return (
    variants.find((v) => v.imageMediaId !== null && photoKey(v, axes) === key)?.imageMediaId ?? null
  );
}

/** Whether every group has one photo, or none, across its variants. */
function photosFollow(variants: readonly VariantDraft[], axes: readonly number[]): boolean {
  const seen = new Map<string, string | null>();
  for (const variant of variants) {
    const key = photoKey(variant, axes);
    if (!seen.has(key)) seen.set(key, variant.imageMediaId);
    else if (seen.get(key) !== variant.imageMediaId) return false;
  }
  return true;
}

/** Every way to pick from these options, single ones first, then pairs and up. */
function combinations(axes: readonly number[]): number[][] {
  const all = axes.reduce<number[][]>(
    (sets, axis) => [...sets, ...sets.map((set) => [...set, axis])],
    [[]],
  );
  return all.filter((set) => set.length > 0).sort((a, b) => a.length - b.length);
}

/**
 * What photos can be set for: each option, then each combination. An option
 * with a single value is left out of the combinations, where it changes nothing.
 */
export function photoAxesChoices(
  axisNames: readonly string[],
  variants: readonly VariantDraft[],
): number[][] {
  const every = axisNames.map((_, axis) => axis);
  const varied = every.filter((axis) => new Set(variants.map((v) => v.optionValues[axis])).size > 1);
  return [
    ...every.map((axis) => [axis]),
    ...combinations(varied).filter((set) => set.length > 1),
  ];
}

/**
 * Which options the photos depend on: the fewest that explain the stored
 * photos, a colour before any other, otherwise the option named like a colour,
 * otherwise none.
 */
export function photoAxesOf(
  axisNames: readonly string[],
  variants: readonly VariantDraft[],
): number[] {
  const named = axisNames.findIndex((name) => COLOUR_NAME.test(name));
  const colour = named === -1 ? [] : [named];
  if (variants.some((v) => v.imageMediaId !== null)) {
    if (named !== -1 && photosFollow(variants, colour)) return colour;
    const followed = photoAxesChoices(axisNames, variants).find((axes) =>
      photosFollow(variants, axes),
    );
    if (followed) return followed;
  }
  return colour;
}

/** Whether moving to `next` keeps every photo: it splits the groups, never merges them. */
export function keepsPhotos(axes: readonly number[], next: readonly number[]): boolean {
  return axes.length > 0 && axes.every((axis) => next.includes(axis));
}

/** Gives one group's photo to all of its variants. Null takes it away. */
export function withPhoto(
  variants: readonly VariantDraft[],
  axes: readonly number[],
  key: string,
  mediaId: string | null,
): VariantDraft[] {
  return variants.map((v) => (photoKey(v, axes) === key ? { ...v, imageMediaId: mediaId } : v));
}

/**
 * After the options change, gives each row its group's photo: a size added
 * later must not arrive without its colour's. What the form showed before wins
 * over what a restored row remembers.
 */
export function inheritPhotos(
  next: readonly VariantDraft[],
  axes: readonly number[],
  previous: readonly VariantDraft[],
): VariantDraft[] {
  if (axes.length === 0) return [...next];
  const known = new Set(previous.map((v) => photoKey(v, axes)));
  return next.map((variant) => {
    const key = photoKey(variant, axes);
    return { ...variant, imageMediaId: photoOf(known.has(key) ? previous : next, axes, key) };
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
