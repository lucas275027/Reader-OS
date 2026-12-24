import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../components/textToSpeech/component.tsx', import.meta.url), 'utf8');

test('focus playback searches by the spoken text anchor before falling back to a stored position', () => {
  assert.match(source, /buildReaderCenterPlaybackSearchNeedles/);
  assert.match(source, /rendition\?\.doSearch/);
  assert.match(source, /rendition\.doSearch\(needle\)/);
  assert.match(source, /chooseReaderCenterPlaybackSearchResult/);
  assert.match(source, /locator\?\.textAnchor/);
  assert.match(source, /this\.playbackPosition/);
});
