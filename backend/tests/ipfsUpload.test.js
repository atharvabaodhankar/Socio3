// backend/tests/ipfsUpload.test.js
// POST /api/ipfs/upload: moderation and fail-closed behaviour.
// Pinata and JigsawStack are replaced by a stubbed global fetch; no server is started.

import assert from 'node:assert';

process.env.NODE_ENV = 'test';
process.env.PINATA_JWT = 'test-jwt';
process.env.JIGSAWSTACK_API_KEY = 'test-jigsaw';
delete process.env.NSFW_FAIL_OPEN;

const { default: ipfsRouter } = await import('../routes/ipfs.js');

const uploadLayer = ipfsRouter.stack.find((l) => l.route?.path === '/upload' && l.route.methods.post);
const [authMiddleware, , uploadHandler] = uploadLayer.route.stack.map((s) => s.handle);

const realFetch = globalThis.fetch;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Stubs Pinata pin/unpin and JigsawStack; records which URLs were called. */
const stubServices = (nsfwAnswer) => {
  const calls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('pinFileToIPFS')) return json(200, { IpfsHash: 'QmTestHash', PinSize: 10 });
    if (u.includes('/unpin/')) return new Response('', { status: 200 });
    if (u.includes('jigsawstack')) return nsfwAnswer();
    throw new Error(`Unexpected fetch ${u}`);
  };
  return calls;
};

const callUpload = async (file) => {
  const out = { status: 200, body: null };
  const res = {
    status(code) { out.status = code; return res; },
    json(data) { out.body = data; return res; }
  };
  await uploadHandler({ file, user: { userId: 'did:privy:test' } }, res, () => {});
  return out;
};

const image = { mimetype: 'image/png', size: 10, buffer: Buffer.from('png'), originalname: 'a.png' };

let passed = 0;
let failed = 0;
const runTest = async (name, fn) => {
  try {
    await fn();
    console.log(`  ✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name} ->`, err.message);
    failed++;
  } finally {
    globalThis.fetch = realFetch;
    process.env.NODE_ENV = 'test';
    delete process.env.NSFW_FAIL_OPEN;
  }
};

console.log('\n[IPFS upload]');

await runTest('Upload route requires a login token', async () => {
  let status = 0;
  const res = { status(code) { status = code; return { json() {} }; } };
  await authMiddleware({ headers: {}, originalUrl: '/api/ipfs/upload' }, res, () => { throw new Error('next() called'); });
  assert.strictEqual(status, 401);
});

await runTest('Safe image is pinned and returned', async () => {
  stubServices(() => json(200, { success: true, nsfw: false }));
  const r = await callUpload(image);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.ipfsHash, 'QmTestHash');
});

await runTest('NSFW image is unpinned and rejected', async () => {
  const calls = stubServices(() => json(200, { success: true, nsfw: true }));
  const r = await callUpload(image);
  assert.strictEqual(r.status, 422);
  assert.strictEqual(r.body.code, 'NSFW_DETECTED');
  assert(calls.some((u) => u.includes('/unpin/QmTestHash')), 'Flagged file must be unpinned');
});

await runTest('Moderation outage rejects (fails closed) and unpins', async () => {
  const calls = stubServices(() => json(500, { error: 'down' }));
  const r = await callUpload(image);
  assert.strictEqual(r.status, 503);
  assert.strictEqual(r.body.code, 'MODERATION_UNAVAILABLE');
  assert(calls.some((u) => u.includes('/unpin/')));
});

await runTest('NSFW_FAIL_OPEN=true lets uploads through during an outage', async () => {
  process.env.NSFW_FAIL_OPEN = 'true';
  stubServices(() => json(500, { error: 'down' }));
  const r = await callUpload(image);
  assert.strictEqual(r.status, 200);
});

await runTest('JSON metadata is pinned without an NSFW check', async () => {
  const calls = stubServices(() => { throw new Error('should not moderate JSON'); });
  const r = await callUpload({ mimetype: 'application/json', size: 2, buffer: Buffer.from('{}'), originalname: 'm.json' });
  assert.strictEqual(r.status, 200);
  assert(!calls.some((u) => u.includes('jigsawstack')));
});

await runTest('Unsupported file types are rejected', async () => {
  const r = await callUpload({ mimetype: 'text/html', size: 5, buffer: Buffer.from('<b>'), originalname: 'x.html' });
  assert.strictEqual(r.status, 400);
});

console.log(`\nIPFS UPLOAD TEST SUMMARY: ${passed} Passed, ${failed} Failed\n`);
process.exit(failed > 0 ? 1 : 0);
