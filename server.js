import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const orders = [
  { id: '101', status: 'new', items: ['Margherita pizza', 'Coke'], totalRupees: 450 },
  { id: '102', status: 'new', items: ['Paneer tikka'], totalRupees: 280 },
  { id: '103', status: 'done', items: ['Veg biryani', 'Raita'], totalRupees: 320 },
];

const refundPolicy = `Refund policy
- Cancel before cooking starts: full refund.
- Wrong or missing item: full refund for that item.
- Refunds reach the customer in 5 to 7 working days.`;

function createServer() {
  const server = new McpServer({
    name: 'orders-server',
    version: '1.0.0',
  });

  server.registerTool(
    'list_orders',
    {
      description: 'List all restaurant orders with their status, items and total in rupees',
      annotations: { readOnlyHint: true },
    },
    async () => {
      return {
        content: [{ type: 'text', text: JSON.stringify(orders) }],
      };
    },
  );

  server.registerTool(
    'get_order',
    {
      description: 'Get one restaurant order by its ID',
      inputSchema: z.object({
        id: z.string().min(1).describe('Order ID, for example 101'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const order = orders.find((o) => o.id === id);

      if (!order) {
        return {
          content: [{ type: 'text', text: `Order ${id} not found. Use list_orders to see valid IDs.` }],
          isError: true,
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(order) }],
      };
    },
  );

  server.registerTool(
    'update_order_status',
    {
      description: 'Change the status of one restaurant order',
      inputSchema: z.object({
        id: z.string().min(1).describe('Order ID, for example 101'),
        status: z.enum(['new', 'preparing', 'done', 'cancelled']).describe('The new status'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
      _meta: { 'anthropic/requiresUserInteraction': true },
    },
    async ({ id, status }) => {
      const order = orders.find((o) => o.id === id);

      if (!order) {
        return {
          content: [{ type: 'text', text: `Order ${id} not found. Use list_orders to see valid IDs.` }],
          isError: true,
        };
      }

      const oldStatus = order.status;
      order.status = status;

      return {
        content: [{ type: 'text', text: `Order ${id} changed from ${oldStatus} to ${status}.` }],
      };
    },
  );

  server.registerResource(
    'refund-policy',
    'policy://refund',
    {
      title: 'Refund policy',
      description: 'Refund rules for restaurant orders',
      mimeType: 'text/plain',
    },
    async (uri) => {
      return {
        contents: [{ uri: uri.href, mimeType: 'text/plain', text: refundPolicy }],
      };
    },
  );

  return server;
}

serveStdio(createServer);
console.error('orders-server is running on stdio');
