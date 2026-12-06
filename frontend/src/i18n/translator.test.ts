import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTranslator } from './translator.ts';
import zhTW from './zh-TW.ts';

const { translate } = createTranslator({
  exact: { Start: '啟動', Clear: '清除', 'weather:Clear': '晴天', Running: '執行中' },
  patterns: [
    ['{} backups · {} total', '{0} 個備份 · 共 {1}'],
    ['Delete the "{}" schedule for {}?', '要刪除 {1} 的「{0}」排程嗎？'],
    ['Status: {}', '狀態：{0}'],
    ['Note: {}', '附註：{0}'],
    ['Heap is {} MB.', '堆積為 {0} MB。'],
  ],
});

void test('exact match keeps surrounding whitespace', () => {
  assert.equal(translate('  Start\n  '), '  啟動\n  ');
});

void test('collapses inner whitespace before lookup', () => {
  assert.equal(translate('{} backups ·   {} total'.replace(/\{\}/g, '3')), '3 個備份 · 共 3');
});

void test('patterns can reorder captures', () => {
  assert.equal(
    translate('Delete the "nightly" schedule for skyblock?'),
    '要刪除 skyblock 的「nightly」排程嗎？',
  );
});

void test('captures that are known strings are translated too', () => {
  assert.equal(translate('Status: Running'), '狀態：執行中');
});

void test('captures are translated through patterns as well', () => {
  assert.equal(translate('Note: Heap is 512 MB.'), '附註：堆積為 512 MB。');
});

void test('context-specific keys win under their context only', () => {
  assert.equal(translate('Clear', 'weather'), '晴天');
  assert.equal(translate('Clear'), '清除');
  assert.equal(translate('Clear', 'other'), '清除');
});

void test('unknown text and text without letters are left alone', () => {
  assert.equal(translate('my-server-01 says hello'), null);
  assert.equal(translate('25565'), null);
});

void test('zh-TW dictionary patterns compile and have only valid capture indices', () => {
  const t = createTranslator(zhTW);
  for (const [source, translation] of zhTW.patterns) {
    const slots = source.split('{}').length - 1;
    for (const m of translation.matchAll(/\{(\d+)\}/g)) {
      assert.ok(Number(m[1]) < slots, `${source} → ${translation}: {${m[1]}} out of range`);
    }
    // A sample with every slot filled must translate.
    const sample = source.split('{}').join('7');
    assert.notEqual(t.translate(sample), null, `no match for sample of "${source}"`);
  }
});
