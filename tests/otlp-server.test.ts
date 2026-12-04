import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startOtlpServer } from '../src/lib/otlp-server.js';
import type { EventRecord, MetricPoint } from '../src/lib/otlp.js';

test('receiver accepts OTLP JSON metrics and logs on loopback', async () => {
  const metrics: MetricPoint[][] = [];
  const events: EventRecord[][] = [];
  const server = await startOtlpServer(
    { onMetrics: (p) => metrics.push(p), onEvents: (e) => events.push(e) },
    0 // free port
  );
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (path: string, body: unknown, type = 'application/json') =>
      fetch(base + path, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) });

    const mres = await post('/v1/metrics', {
      resourceMetrics: [{
        scopeMetrics: [{
          metrics: [{ name: 'claude_code.session.count', sum: { dataPoints: [{ asInt: '1', attributes: [{ key: 'session.id', value: { stringValue: 's1' } }] }] } }],
        }],
      }],
    });
    assert.equal(mres.status, 200);
    assert.equal(metrics.length, 1);
    assert.equal(metrics[0][0].name, 'claude_code.session.count');

    const lres = await post('/v1/logs', {
      resourceLogs: [{
        scopeLogs: [{
          logRecords: [{ attributes: [
            { key: 'event.name', value: { stringValue: 'claude_code.user_prompt' } },
            { key: 'session.id', value: { stringValue: 's1' } },
          ] }],
        }],
      }],
    });
    assert.equal(lres.status, 200);
    assert.equal(events[0][0].name, 'claude_code.user_prompt');

    assert.equal((await post('/v1/traces', {})).status, 404);
    assert.equal((await post('/v1/metrics', {}, 'application/x-protobuf')).status, 415);
    const bad = await fetch(base + '/v1/logs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not json' });
    assert.equal(bad.status, 400);
  } finally {
    server.close();
  }
});
