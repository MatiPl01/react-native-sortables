import { Platform } from 'react-native';

import type { Command } from './session';

// Only the lab entry uses the loopback runner. No networking in the example.
const endpoint = 'http://127.0.0.1:18761/' + Platform.OS;
export function nativeCommands(run: (command: Command) => Promise<unknown>) {
  let closed = false;
  const stop = new AbortController();

  async function loop() {
    let result: unknown = { ready: true };
    while (!closed) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: stop.signal,
          body: JSON.stringify(result)
        });
        if (!response.ok) throw new Error('Test runner unavailable');
        const request = await response.json();
        if (closed) return;
        if (!request.id) {
          result = { idle: true };
          continue;
        }
        try {
          result = { id: request.id, value: await run(request.command) };
        } catch (error) {
          result = { id: request.id, error: String(error) };
        }
      } catch {
        if (!closed)
          await new Promise<void>(resolve => setTimeout(resolve, 1200));
      }
    }
  }

  void loop();
  return () => {
    closed = true;
    stop.abort();
  };
}
