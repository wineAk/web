// 実行: node --test accountCreatingPage/test/service-open-state.test.cjs （依存パッケージ不要）
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// li.clr 1行分。script.js が読み込み時に使う jQuery の操作だけを真似る
function row(label, { text, select, radios } = {}) {
  return { label, text, select, radios, data: {}, classes: [], shown: false };
}

function wrap(rows) {
  const self = {
    find(selector) {
      const r = rows[0];
      if (selector === 'label.col.span_3') return { text: () => r.label };
      if (selector === 'select') return { val: () => r.select };
      if (selector === 'input[type="radio"]:checked') return { val: () => r.radios && r.radios.checked };
      // 'input': jQuery の val() は先頭要素の value を返す（未選択の radio も value を持つ）
      const first = r.text !== undefined ? r.text : r.radios && r.radios.values[0];
      return { val: () => first, not: () => ({ val: () => r.text }) };
    },
    data(key, value) {
      if (value === undefined) return rows[0] && rows[0].data[key];
      rows.forEach((r) => (r.data[key] = value));
      return self;
    },
    attr: () => self,
    addClass(name) { rows.forEach((r) => r.classes.push(name)); return self; },
    hasClass: (name) => rows[0].classes.includes(name),
    css() { rows.forEach((r) => (r.shown = true)); return self; }
  };
  return self;
}

function load(rows) {
  let onLoad;
  const noop = new Proxy(function() {}, { get: (_, prop) => (prop === 'length' ? 0 : () => noop) });
  const $ = (arg) => {
    if (rows.includes(arg)) return wrap([arg]);
    if (arg === window) return { load: (fn) => (onLoad = fn) };
    if (arg === '.clr') return { each: (fn) => rows.forEach((r) => fn.call(r)) };
    const m = /^\[data-service=(\w+)\]\.service-list$/.exec(arg);
    if (m) return wrap(rows.filter((r) => r.data.service === m[1]));
    return noop;
  };
  const window = { navigator: { userAgent: '' } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8'), { $, window });
  onLoad();
}

test('入力済みのサービスは全行を表示し、開いた状態にする', () => {
  const rows = [row('Lead：金額', { text: '5000' }), row('Lead：プラン', { select: '' })];
  load(rows);
  assert.deepStrictEqual(rows.map((r) => r.shown), [true, true]);
  assert.deepStrictEqual(rows.map((r) => r.data.open), [true, true]);
});

test('後の行だけ入力済みでも全行を開いた状態にする', () => {
  const rows = [row('Lead：金額', { text: '' }), row('Lead：プラン', { select: 'a' })];
  load(rows);
  assert.deepStrictEqual(rows.map((r) => r.data.open), [true, true]);
});

test('未選択の radio だけの行は表示しない', () => {
  const rows = [row('Sales：プラン', { radios: { values: ['x', 'y'] } })];
  load(rows);
  assert.strictEqual(rows[0].shown, false);
});

test('選択済みの radio がある行は表示する', () => {
  const rows = [row('Sales：プラン', { radios: { values: ['x', 'y'], checked: 'y' } })];
  load(rows);
  assert.strictEqual(rows[0].shown, true);
  assert.strictEqual(rows[0].data.open, true);
});
