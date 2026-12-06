import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../server';

test('public crawler documents are not served by the SPA fallback', async () => {
  process.env.PUBLIC_ORIGIN = 'https://seba-bondhu-charu-preview.onrender.com';
  const server = createApp().listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const base = `http://127.0.0.1:${address.port}`;

    const robots = await fetch(`${base}/robots.txt`, { headers: { host: 'seba-bondhu-charu-preview.onrender.com' } });
    assert.equal(robots.status, 200);
    assert.match(robots.headers.get('content-type') || '', /text\/plain/);
    assert.match(await robots.text(), /Disallow: \/api\//);

    const sitemap = await fetch(`${base}/sitemap.xml`, { headers: { host: 'seba-bondhu-charu-preview.onrender.com' } });
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type') || '', /application\/xml/);
    assert.match(await sitemap.text(), /<urlset/);

    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const healthBody = await health.json() as { ok: boolean; persistence: { healthy: boolean } };
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.persistence.healthy, true);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.headers.get('x-powered-by'), null);
  } finally {
    if (server.listening) {
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  }
});
