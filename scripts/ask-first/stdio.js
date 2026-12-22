// The smallest MCP server that a client accepts: JSON-RPC, one message per line, on stdin and stdout.
const KNOWN = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];

export function serve({ name, version, tools, call, instructions }) {
  const send = (m) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  async function handle(m) {
    if (m.id === undefined) return; // a notice, no answer due
    if (m.method === 'initialize') {
      const asked = m.params?.protocolVersion;
      send({ id: m.id, result: { protocolVersion: KNOWN.includes(asked) ? asked : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name, version }, ...(instructions ? { instructions } : {}) } });
    } else if (m.method === 'ping') send({ id: m.id, result: {} });
    else if (m.method === 'tools/list') send({ id: m.id, result: { tools } });
    else if (m.method === 'tools/call') {
      const { name: tool, arguments: args = {} } = m.params ?? {};
      try {
        const text = tools.some((t) => t.name === tool) ? await call(tool, args) : null;
        if (text == null) send({ id: m.id, error: { code: -32602, message: `no tool named ${tool}` } });
        else send({ id: m.id, result: { content: [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }] } });
      } catch (e) { send({ id: m.id, result: { isError: true, content: [{ type: 'text', text: String(e.message) }] } }); }
    } else send({ id: m.id, error: { code: -32601, message: `method not found: ${m.method}` } });
  }
  let rest = '';
  let turn = Promise.resolve(); // one message at a time, in order
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    rest += d;
    const lines = rest.split('\n');
    rest = lines.pop();
    for (const l of lines) if (l.trim()) { let m; try { m = JSON.parse(l); } catch { continue; } turn = turn.then(() => handle(m)); }
  });
  process.stdin.on('end', () => turn.then(() => process.exit(0)));
}
