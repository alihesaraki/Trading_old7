/*
 * Unit tests — features/loading-skeleton/skeleton.js
 *
 * Expected behaviour: the skeleton is built once, hidden from assistive tech, sized by CSSOM (no inline style attribute),
 * and removed by dropSkeleton, which tolerates a missing document and repeated calls.
 * Dependencies: a minimal DOM double (no browser needed).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSkeleton, dropSkeleton, showSkeleton, SKELETON_ID } from './skeleton.js';

class FakeElement {
  constructor() { this.children = []; this.attributes = {}; this.style = {}; this.className = ''; this.id = ''; }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  remove() { this.removed = true; this.owner.byId.delete(this.id); }
}
function createFakeDocument() {
  const documentRef = { byId: new Map(), createElement() { const el = new FakeElement(); el.owner = documentRef; return el; } };
  documentRef.getElementById = id => documentRef.byId.get(id) ?? null;
  const body = new FakeElement();
  body.owner = documentRef;
  const prepend = body.prepend.bind(body);
  body.prepend = node => { prepend(node); documentRef.byId.set(node.id, node); };
  documentRef.body = body;
  return documentRef;
}
const countByClass = (node, className) => (node.className === className ? 1 : 0) + node.children.reduce((sum, child) => sum + countByClass(child, className), 0);

test('buildSkeleton makes an inert placeholder with a toolbar, a chart and a watchlist column', () => {
  const root = buildSkeleton(createFakeDocument());
  assert.equal(root.id, SKELETON_ID);
  assert.equal(root.attributes['aria-hidden'], 'true');
  assert.equal(countByClass(root, 'sk-pill'), 7);
  assert.equal(countByClass(root, 'sk-chart'), 1);
  assert.equal(countByClass(root, 'sk-row'), 10);
});

test('row widths are set through the style object, never as an inline style attribute', () => {
  const root = buildSkeleton(createFakeDocument());
  const rows = root.children[1].children;
  assert.equal(rows[0].style.width, '90%');
  assert.equal('style' in root.attributes, false);
});

test('showSkeleton adds the placeholder once; dropSkeleton removes it and is repeatable', () => {
  const documentRef = createFakeDocument();
  showSkeleton(documentRef);
  showSkeleton(documentRef);
  assert.equal(documentRef.body.children.length, 1);
  const skeleton = documentRef.getElementById(SKELETON_ID);
  dropSkeleton(documentRef);
  dropSkeleton(documentRef);
  assert.equal(skeleton.removed, true);
  assert.equal(documentRef.getElementById(SKELETON_ID), null);
});

test('both functions work without a document', () => {
  assert.doesNotThrow(() => { showSkeleton(null); dropSkeleton(null); dropSkeleton(); });
});
