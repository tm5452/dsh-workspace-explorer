import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalMessages, observeSidebarColumn } from '../src/client/conversation-layout.js';

function transcript(n) {
  return Array.from({length:n}, (_, i) => ({
    dataset: { chatTurn: String(Math.floor(i / 2)), chatFlowKey: 'k' + i, chatFlowKind: i % 2 ? 'assistant-step' : 'user' },
  }));
}

test('short chats, the live turn and the eight recent messages stay fully rendered', () => {
  assert.deepEqual(historicalMessages(transcript(39)), []);
  const rows = transcript(600);
  assert.deepEqual(historicalMessages(rows), rows.slice(0,592));
  for (const row of rows.slice(-22)) row.dataset.chatTurn = 'active';
  assert.deepEqual(historicalMessages(rows), rows.slice(0,-22));
});

test('history excludes hidden process members, groups and non-message controls', () => {
  const rows = transcript(80);
  rows[0].hidden = true;
  rows[1].dataset.turnProcessHidden = '';
  rows[2].dataset.turnProcessMember = '';
  rows[3].dataset.chatFlowKind = 'turn-process';
  rows[4].dataset = {chatTurn:'2',chatFlowKey:'group',chatGroupKey:'group'};
  rows[5].dataset = {};
  rows[6].dataset.chatGroupPart = 'response';
  rows[6].dataset.chatFlowKind = 'text';
  assert.deepEqual(historicalMessages(rows), rows.slice(6,-8));
});

test('sidebar watchers attach to the column only and follow shell replacement', t => {
  let onMount;
  const shell = {}, columns = [0,1].map(() => ({ isConnected:true, parentElement:shell }));
  let current = columns[0];
  const seen = [], roots = [];
  for (const [name,value] of Object.entries({
    document: { querySelector: () => current },
    MutationObserver: class {
      constructor(fn) { onMount = fn; }
      observe(target, options) { assert.equal(options.subtree, undefined); roots.push(target); }
      disconnect() {}
    },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(() => old ? Object.defineProperty(globalThis,name,old) : delete globalThis[name]);
  }
  const dispose = observeSidebarColumn({ observe: node => seen.push(node), disconnect() {} }, {subtree:true,childList:true});
  onMount();
  current.isConnected = false;
  current = columns[1];
  onMount();
  assert.deepEqual(seen,columns);
  assert.deepEqual(roots,[shell,shell]);
  dispose();
});
