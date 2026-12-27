import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VariantDraft } from '@StrikerStore/contract';
import {
  inheritPhotos,
  keepsPhotos,
  photoAxesChoices,
  photoAxesOf,
  photoKey,
  photoLabel,
  photoOf,
  withoutMissingPhotos,
  withPhoto,
} from './colour-photos.ts';

const row = (size: string, colour: string, imageMediaId: string | null = null) =>
  ({ optionValues: [size, colour], imageMediaId }) as VariantDraft;
const photos = (rows: VariantDraft[]) => rows.map((r) => r.imageMediaId);
const blank = [row('1', 'Red'), row('1', 'Blue'), row('2', 'Red'), row('2', 'Blue')];

test('the colour option is found by name in any position', () => {
  assert.deepEqual(photoAxesOf(['Size', 'Colour'], blank), [1]);
  assert.deepEqual(photoAxesOf(['Color', 'Pack'], blank), [0]);
  assert.deepEqual(photoAxesOf(['Size', 'रंग'], blank), [1]);
  assert.deepEqual(photoAxesOf(['Size', 'Grade'], blank), []);
});

test('stored photos say which option they follow, whatever it is called', () => {
  assert.deepEqual(photoAxesOf(['Size', 'Finish'], withPhoto(blank, [1], 'Red', 'r')), [1]);
  assert.deepEqual(photoAxesOf(['Size', 'Colour'], withPhoto(blank, [0], '1', 'x')), [0]);
});

test('a photo goes to every size of its colour', () => {
  assert.deepEqual(photos(withPhoto(blank, [1], 'Red', 'r')), ['r', null, 'r', null]);
});

test('a new size takes its colour photo, and a restored row the current one', () => {
  const previous = [row('1', 'Red', 'new'), row('1', 'Blue')];
  const next = [...previous, row('2', 'Red', 'old'), row('2', 'Blue', 'old'), row('3', 'Red')];
  assert.deepEqual(photos(inheritPhotos(next, [1], previous)), ['new', null, 'new', null, 'new']);
});

test('a restored colour gets its own photo back', () => {
  const next = [row('1', 'Red'), row('1', 'Green', 'g'), row('2', 'Green')];
  assert.deepEqual(photos(inheritPhotos(next, [1], [row('1', 'Red')])), [null, 'g', 'g']);
});

test('taking an image off the product takes it off its colour', () => {
  const rows = withPhoto(withPhoto(blank, [1], 'Red', 'r'), [1], 'Blue', 'b');
  const left = withoutMissingPhotos(rows, new Set(['r']));
  assert.equal(photoOf(left, [1], 'Red'), 'r');
  assert.equal(photoOf(left, [1], 'Blue'), null);
});

const both = (size: string, colour: string) => photoKey(row(size, colour), [0, 1]);

test('photos can be set per option or per combination', () => {
  assert.deepEqual(photoAxesChoices(['Size', 'Colour'], blank), [[0], [1], [0, 1]]);
  const wire = ['1', '2'].flatMap((size) =>
    ['Red', 'Blue'].map((c) => ({ ...row(size, c), optionValues: [size, c, '90 m'] })),
  );
  // One coil length: a combination with it would only repeat the others.
  assert.deepEqual(photoAxesChoices(['Size', 'Colour', 'Length'], wire), [[0], [1], [2], [0, 1]]);
});

test('a combination photo goes to that combination alone', () => {
  const rows = withPhoto(blank, [0, 1], both('1', 'Red'), 'r1');
  assert.deepEqual(photos(rows), ['r1', null, null, null]);
  assert.equal(photoLabel(both('1', 'Red')), '1 / Red');
});

test('stored combination photos are recognised when the product is opened again', () => {
  const rows = withPhoto(blank, [0, 1], both('1', 'Red'), 'r1');
  assert.deepEqual(photoAxesOf(['Size', 'Colour'], rows), [0, 1]);
  assert.deepEqual(photoAxesOf(['Size', 'Colour'], withPhoto(rows, [0, 1], both('2', 'Red'), 'r2')), [0, 1]);
});

test('going from colour to size and colour keeps the photos, going back does not', () => {
  assert.equal(keepsPhotos([1], [0, 1]), true);
  assert.equal(keepsPhotos([0, 1], [1]), false);
  assert.equal(keepsPhotos([0], [1]), false);
  assert.equal(keepsPhotos([1], []), false);
});

test('with combination photos a new size starts without one', () => {
  const previous = withPhoto(blank, [0, 1], both('1', 'Red'), 'r1');
  assert.deepEqual(photos(inheritPhotos([...previous, row('3', 'Red')], [0, 1], previous)), ['r1', null, null, null, null]);
});
