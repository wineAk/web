// 実行: node --test businessCard/test/save-image.test.cjs （依存パッケージ不要）
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// script.js を最小限のスタブ上で実行し、「名刺画像を保存」のクリックを再現する
function clickSave() {
  const handlers = {};
  const log = [];
  const chain = (selector) => new Proxy(function() {}, {
    get: (_, prop) => (...args) => {
      if (prop === 'val') return '';
      if (prop === 'on') handlers[selector] = args[1];
      return chain(selector);
    }
  });
  const $ = (arg) => (typeof arg === 'function' ? arg() : chain(arg));
  class Image {
    set crossOrigin(v) { log.push(['crossOrigin', v]); }
    set src(v) { log.push(['src', v]); }
  }
  const document = {
    getElementById: () => ({}),
    createElement: (tag) => (tag === 'canvas' ? {
      getContext: () => ({ drawImage() {} }),
      toDataURL: (type) => { log.push(['toDataURL', type]); return 'data:'; }
    } : { click() {} })
  };
  const context = { $, Image, document, console, window: { location: { href: 'https://example.com/?c=wf1' } } };
  ['ICON_URL', 'COMPANY', 'DEPARTMENT', 'POSITION', 'NAME', 'CARD_URL', 'EMAIL', 'TEL', 'FAX', 'ZIP', 'ADDRESS', 'BUILDING', 'URL']
    .forEach((key) => (context[key] = key));
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8'), context);
  const images = [];
  context.Image = class extends Image { constructor() { super(); images.push(this); } };
  handlers['.card-dl']({});
  images[0].onload();
  return log;
}

test('crossOrigin は src より先に設定する', () => {
  const keys = clickSave().map(([key]) => key);
  assert.ok(keys.indexOf('crossOrigin') < keys.indexOf('src'), keys.join(' -> '));
});

test('JPEG として書き出す', () => {
  const entry = clickSave().find(([key]) => key === 'toDataURL');
  assert.strictEqual(entry[1], 'image/jpeg');
});
