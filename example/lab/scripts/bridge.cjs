const http = require('node:http');
const { serve } = require('./serve.cjs');

function startDevice() {
  const queue = [];
  let nextId = 0;
  let waiting;
  const requests = new Map();
  const send = () => {
    if (!waiting || !queue.length) return;
    const response = waiting;
    waiting = undefined;
    response.end(JSON.stringify(queue.shift()));
  };
  return {
    respond(packet, response) {
      if (packet.ready) console.log('Connected to device');
      const pending = requests.get(packet.id);
      if (pending) {
        requests.delete(packet.id);
        clearTimeout(pending.timer);
        if (packet.error) pending.fail(new Error(packet.error));
        else pending.ok(packet.value);
      }
      waiting?.end('{}');
      waiting = response;
      const t = setTimeout(() => {
        if (waiting === response) {
          waiting = undefined;
          response.end('{}');
        }
      }, 5000);
      response.on('close', () => {
        clearTimeout(t);
        if (waiting === response) waiting = undefined;
      });
      send();
    },
    command(command) {
      return new Promise((ok, fail) => {
        const id = ++nextId;
        queue.push({ id, command });
        const timer = setTimeout(() => {
          const i = queue.findIndex(e => e.id === id);
          if (i !== -1) queue.splice(i, 1);
          requests.delete(id);
          fail(
            new Error('Device timeout ' + JSON.stringify(command).slice(0, 200))
          );
        }, 35000);
        requests.set(id, { ok, fail, timer });
        send();
      });
    }
  };
}
async function bridge() {
  const devices = { '/ios': startDevice(), '/android': startDevice() };
  const server = http.createServer((req, res) => {
    if (
      req.method !== 'POST' ||
      !Object.hasOwn(devices, req.url) ||
      req.headers.origin
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 2e6) req.destroy();
    });
    req.on('end', () => {
      try {
        res.setHeader('Content-Type', 'application/json');
        devices[req.url].respond(JSON.parse(body), res);
      } catch {
        res.writeHead(400);
        res.end();
      }
    });
  });
  await serve(server, 18761);
  return {
    command: platform => devices['/' + platform].command,
    stop() {
      server.close();
      server.closeAllConnections();
    }
  };
}
module.exports = { bridge };
