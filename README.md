# MCP Orders Server

An [MCP](https://modelcontextprotocol.io) server that lets an AI assistant, such as Claude Code, read and update restaurant orders in plain language.

- "Which orders are still new?" → the assistant calls `list_orders`
- "Mark order 101 as preparing" → it calls `update_order_status`, after you approve

Built with Node.js, the official MCP TypeScript SDK v2 and Zod.

## How it works

```text
You  →  AI assistant (MCP client)  ⇄  stdio  ⇄  this server  →  orders
```

| Type | Name | What it does |
|---|---|---|
| Tool | `list_orders` | Lists all orders (read-only) |
| Tool | `get_order` | Gets one order by ID (read-only) |
| Tool | `update_order_status` | Changes an order's status |
| Resource | `policy://refund` | The refund policy as text |

## Design choices

- **Writes need approval.** `update_order_status` is marked so that Claude Code asks the user every time. This is a Claude Code setting, so a real product must also check permissions on the server.
- **Input is validated.** Zod rejects an unknown status before the code runs.
- **Errors help the model recover.** An unknown ID returns `isError` and points to `list_orders`.
- **Logs go to stderr.** With stdio, stdout carries the protocol messages, so logging there can break the connection.

## Run it

Needs Node.js 24 or newer.

```bash
git clone https://github.com/Jaykaravadra77/mcp-orders-server.git
cd mcp-orders-server
npm install
npm test
```

**With Claude Code:** open this folder and approve the `orders` server. The included `.mcp.json` starts it.

**With the MCP Inspector:**

```bash
npm run inspect
```

## Tests

`npm test` starts the real server and talks to it with a real MCP client. It covers the tools, the refund policy, wrong input and unknown IDs.

## Limits

This is a demo. The three orders are sample data kept in memory, so changes are lost when the server restarts. A real version would use a database and user authentication.
