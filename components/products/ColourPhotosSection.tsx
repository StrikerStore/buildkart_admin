'use client';

import { useRef, useState } from 'react';
import { ImageIcon, LoaderCircleIcon, PlusIcon, UploadIcon } from 'lucide-react';
import type { VariantDraft } from '@StrikerStore/contract';
import {
  ACCEPTED_TYPES,
  thumbUrl,
  type MediaUrlContext,
  type PickedImage,
} from '@/components/media/ProductImages';
import { useDirectUpload } from '@/components/media/useDirectUpload';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { photoAxesChoices, photoKey, photoLabel, photoOf } from './colour-photos';

const NONE = 'none';

/**
 * The main photo for each value of one option, or for each combination.
 *
 * Set for a colour, it is used by every size of it; set for size and colour, by
 * that pair alone. The website moves to it when a shopper picks them. It is
 * always one of the product's own images, so an upload here joins them.
 */
export function ColourPhotosSection({
  axisNames,
  axes,
  onAxesChange,
  variants,
  images,
  ctx,
  onPick,
  onUploaded,
}: {
  axisNames: string[];
  /** Indexes of the options the photos depend on; empty for none. */
  axes: number[];
  onAxesChange: (axes: number[]) => void;
  variants: VariantDraft[];
  images: PickedImage[];
  ctx: MediaUrlContext;
  onPick: (key: string, mediaId: string | null) => void;
  /** A new image, to add to the product and give to this group. */
  onUploaded: (key: string, image: PickedImage) => void;
}) {
  const [picking, setPicking] = useState<string | null>(null);
  const keys = axes.length === 0 ? [] : [...new Set(variants.map((v) => photoKey(v, axes)))];
  const choices = photoAxesChoices(axisNames, variants).map((c) => c.join());
  // An option cut down to one value leaves the list, but not while it is chosen.
  if (axes.length > 0 && !choices.includes(axes.join())) choices.push(axes.join());
  const nameOf = (choice: number[]) => choice.map((axis) => axisNames[axis]).join(' + ');

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="photoAxis">Photo for each</Label>
        <Select
          value={axes.length === 0 ? NONE : axes.join()}
          onValueChange={(next) => onAxesChange(next === NONE ? [] : next.split(',').map(Number))}
        >
          <SelectTrigger id="photoAxis" className="w-[240px] max-w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>None</SelectItem>
            {choices.map((choice) => (
              <SelectItem key={choice} value={choice}>
                {nameOf(choice.split(',').map(Number))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {axes.length > 0 && (
        <>
          <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
            {keys.map((key) => {
              const value = photoLabel(key);
              const mediaId = photoOf(variants, axes, key);
              const image = images.find((i) => i.id === mediaId) ?? null;
              return (
                <li key={key} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPicking(key)}
                    aria-label={`${image ? 'Change' : 'Add'} photo for ${value}`}
                    className={cn(
                      'size-12 shrink-0 overflow-hidden rounded-md border',
                      !image && 'text-muted-foreground flex items-center justify-center border-dashed',
                    )}
                  >
                    {image ? <Thumb image={image} ctx={ctx} /> : <PlusIcon className="size-4" />}
                  </button>
                  <span className="min-w-0 flex-1 truncate font-medium">{value}</span>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPicking(key)}>
                    {image ? 'Change' : 'Add photo'}
                  </Button>
                  {image && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove photo for ${value}`}
                      onClick={() => onPick(key, null)}
                    >
                      Remove
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-muted-foreground text-xs">
            {axes.length === 1
              ? `The website shows this photo when a customer picks the ${nameOf(axes).toLowerCase()}. It applies to every variant with it.`
              : 'The website shows this photo when a customer picks this exact combination.'}{' '}
            Without one, the product’s main photo shows.
          </p>
        </>
      )}

      {picking !== null && axes.length > 0 && (
        <PhotoDialog
          key={picking}
          value={photoLabel(picking)}
          selectedId={photoOf(variants, axes, picking)}
          images={images}
          ctx={ctx}
          onClose={() => setPicking(null)}
          onPick={(mediaId) => {
            onPick(picking, mediaId);
            setPicking(null);
          }}
          onUploaded={(image) => {
            onUploaded(picking, image);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}

function Thumb({ image, ctx }: { image: PickedImage; ctx: MediaUrlContext }) {
  const src = thumbUrl(ctx, image.r2Key);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={image.altTextEn ?? image.filename} className="size-full object-cover" />
  ) : (
    <span className="bg-muted flex size-full items-center justify-center">
      <ImageIcon className="text-muted-foreground size-5" strokeWidth={1.5} />
    </span>
  );
}

function PhotoDialog({
  value,
  selectedId,
  images,
  ctx,
  onClose,
  onPick,
  onUploaded,
}: {
  value: string;
  selectedId: string | null;
  images: PickedImage[];
  ctx: MediaUrlContext;
  onClose: () => void;
  onPick: (mediaId: string) => void;
  onUploaded: (image: PickedImage) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [listError, setListError] = useState(false);
  const { items, isUploading, upload, clearSettled } = useDirectUpload({
    prefix: 'products',
    onUploaded: async (mediaIds) => {
      // Newest first, so the photo just sent is on the first page.
      const response = await fetch('/api/media/list').catch(() => null);
      const listed = response?.ok
        ? ((await response.json()) as { items: PickedImage[] }).items
        : [];
      const image = listed.find((item) => mediaIds.includes(item.id));
      if (image) onUploaded(image);
      else setListError(true);
    },
  });
  const failed = items.find((item) => item.status === 'error');

  return (
    // Held open while a photo is on its way: closing would lose track of it.
    <Dialog open onOpenChange={(open) => !open && !isUploading && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Photo for {value}</DialogTitle>
          <DialogDescription>
            Choose one of this product’s images, or upload a new one.
          </DialogDescription>
        </DialogHeader>

        {images.length > 0 && (
          <ul className="grid max-h-[340px] grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-5">
            {images.map((image) => (
              <li key={image.id}>
                <button
                  type="button"
                  disabled={isUploading}
                  title={image.filename}
                  aria-label={`Use ${image.filename}`}
                  aria-pressed={image.id === selectedId}
                  onClick={() => onPick(image.id)}
                  className={cn(
                    'block aspect-square w-full overflow-hidden rounded-md border',
                    image.id === selectedId && 'ring-2 ring-[var(--ring)] ring-offset-1',
                  )}
                >
                  <Thumb image={image} ctx={ctx} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading ? (
              <LoaderCircleIcon className="size-4 animate-spin" />
            ) : (
              <UploadIcon className="size-4" />
            )}
            {isUploading ? 'Uploading…' : 'Upload new photo'}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              setListError(false);
              clearSettled();
              void upload([file]);
            }}
          />
          {(failed || listError) && (
            <p className="text-xs text-[var(--critical-fg)]">
              {failed?.error ??
                'Uploaded, but it could not be loaded here. Add it from the library under Images.'}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
