import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VariantDraft } from '@StrikerStore/contract';
import {
  inheritPhotos,
  photoAxisOf,
  photoOf,
  withoutMissingPhotos,
  withPhoto,
} from './colour-photos.ts';

const row = (size: string, colour: string, imageMediaId: string | null = null) =>
  ({ optionValues: [size, colour], imageMediaId }) as VariantDraft;
const photos = (rows: VariantDraft[]) => rows.map((r) => r.imageMediaId);
const blank = [row('1', 'Red'), row('1', 'Blue'), row('2', 'Red'), row('2', 'Blue')];

test('the colour option is found by name in any position', () => {
  assert.equal(photoAxisOf(['Size', 'Colour'], blank), 1);
  assert.equal(photoAxisOf(['Color', 'Pack'], blank), 0);
  assert.equal(photoAxisOf(['Size', 'रंग'], blank), 1);
  assert.equal(photoAxisOf(['Size', 'Grade'], blank), null);
});

test('stored photos say which option they follow, whatever it is called', () => {
  assert.equal(photoAxisOf(['Size', 'Finish'], withPhoto(blank, 1, 'Red', 'r')), 1);
  assert.equal(photoAxisOf(['Size', 'Colour'], withPhoto(blank, 0, '1', 'x')), 0);
});

test('a photo goes to every size of its colour', () => {
  assert.deepEqual(photos(withPhoto(blank, 1, 'Red', 'r')), ['r', null, 'r', null]);
});

test('a new size takes its colour photo, and a restored row the current one', () => {
  const previous = [row('1', 'Red', 'new'), row('1', 'Blue')];
  const next = [...previous, row('2', 'Red', 'old'), row('2', 'Blue', 'old'), row('3', 'Red')];
  assert.deepEqual(photos(inheritPhotos(next, 1, previous)), ['new', null, 'new', null, 'new']);
});

test('a restored colour gets its own photo back', () => {
  const next = [row('1', 'Red'), row('1', 'Green', 'g'), row('2', 'Green')];
  assert.deepEqual(photos(inheritPhotos(next, 1, [row('1', 'Red')])), [null, 'g', 'g']);
});

test('taking an image off the product takes it off its colour', () => {
  const rows = withPhoto(withPhoto(blank, 1, 'Red', 'r'), 1, 'Blue', 'b');
  const left = withoutMissingPhotos(rows, new Set(['r']));
  assert.equal(photoOf(left, 1, 'Red'), 'r');
  assert.equal(photoOf(left, 1, 'Blue'), null);
});
