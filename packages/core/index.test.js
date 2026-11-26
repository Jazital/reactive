import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSlot } from './index.js';

const blocks = new Map([
  ['host.title', {
    parse(input) {
      assert.equal(typeof input?.title, 'string');
      return { title: input.title.trim() };
    },
    render: ({ title }) => title,
  }],
]);

test('resolves a host block using validated props', () => {
  const slot = resolveSlot({ enabled: true, blocks, content: { type: 'host.title', props: { title: ' Hello ' } } });
  assert.equal(slot.status, 'ready');
  assert.equal(slot.render(), 'Hello');
});

test('reports fallback states without rendering', () => {
  assert.equal(resolveSlot({ enabled: false, blocks }).status, 'disabled');
  assert.equal(resolveSlot({ enabled: true, blocks }).status, 'missing');
  assert.equal(resolveSlot({ enabled: true, blocks, content: { type: 'toString', props: {} } }).status, 'unknown');
  assert.equal(resolveSlot({ enabled: true, blocks, content: { type: 'host.title', props: {} } }).status, 'invalid');
});
