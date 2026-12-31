import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const serverPath = fileURLToPath(new URL('../server.js', import.meta.url));

let client;

// Every test starts its own server process, so one test cannot change the orders of another.
beforeEach(async () => {
  client = new Client({ name: 'test-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverPath], stderr: 'ignore' }));
});

afterEach(async () => {
  await client.close();
});

const call = (name, args = {}) => client.callTool({ name, arguments: args });
const readJson = (result) => JSON.parse(result.content[0].text);

test('offers exactly three tools', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['get_order', 'list_orders', 'update_order_status']);
});

test('marks read tools as read-only and the write tool as needing approval', async () => {
  const { tools } = await client.listTools();
  const tool = (name) => tools.find((t) => t.name === name);

  assert.equal(tool('list_orders').annotations.readOnlyHint, true);
  assert.equal(tool('get_order').annotations.readOnlyHint, true);
  assert.equal(tool('update_order_status').annotations.readOnlyHint, false);
  assert.equal(tool('update_order_status')._meta['anthropic/requiresUserInteraction'], true);
});

test('list_orders returns all orders', async () => {
  const orders = readJson(await call('list_orders'));
  assert.deepEqual(orders.map((o) => o.id), ['101', '102', '103']);
});

test('get_order returns one order', async () => {
  const order = readJson(await call('get_order', { id: '101' }));
  assert.equal(order.totalRupees, 450);
});

test('get_order explains what to do when the ID is unknown', async () => {
  const result = await call('get_order', { id: '999' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /999 not found.*list_orders/);
});

test('update_order_status changes the order', async () => {
  await call('update_order_status', { id: '101', status: 'preparing' });
  const order = readJson(await call('get_order', { id: '101' }));
  assert.equal(order.status, 'preparing');
});

test('update_order_status rejects an unknown status and changes nothing', async () => {
  const result = await call('update_order_status', { id: '101', status: 'flying' });
  assert.equal(result.isError, true);

  const order = readJson(await call('get_order', { id: '101' }));
  assert.equal(order.status, 'new');
});

test('update_order_status reports an unknown ID', async () => {
  const result = await call('update_order_status', { id: '999', status: 'done' });
  assert.equal(result.isError, true);
});

test('the refund policy can be read as a resource', async () => {
  const { contents } = await client.readResource({ uri: 'policy://refund' });
  assert.match(contents[0].text, /full refund/);
});
