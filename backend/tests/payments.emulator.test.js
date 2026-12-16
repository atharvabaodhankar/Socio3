// backend/tests/payments.emulator.test.js
// Integration tests for Sparks purchases and withdrawals against the Firestore emulator.
//
// Run with:  npm run test:emulator
// (wraps: firebase emulators:exec --only firestore --project demo-socio3 "node tests/payments.emulator.test.js")
//
// No HTTP server is started: route handlers are called directly, and every call
// to PayU is replaced by a stubbed global fetch.

import assert from 'node:assert';
import crypto from 'node:crypto';

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('FIRESTORE_EMULATOR_HOST is not set. Run this through `npm run test:emulator`.');
  process.exit(1);
}

process.env.NODE_ENV = 'test';
process.env.FIREBASE_PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-socio3';
process.env.PAYU_MODE = 'test';
process.env.PAYU_MERCHANT_KEY = 'testkey';
process.env.PAYU_MERCHANT_SALT = 'testsalt';
delete process.env.ENABLE_PAYU_SIMULATION;

const { db } = await import('../services/firebaseAdmin.js');
const { settlePaymentIntent, requestWithdrawalToUpi } = await import('../services/sparksService.js');
const { reconcileOpenPayments } = await import('../services/payuReconcile.js');
const { default: payuRouter } = await import('../routes/payu.js');
const { getPayuConfig } = await import('../services/payu.js');

const realFetch = globalThis.fetch;
const stubFetch = (handler) => { globalThis.fetch = handler; };
const restoreFetch = () => { globalThis.fetch = realFetch; };
const jsonResponse = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' }
});

/** Stub PayU's verify_payment endpoint with a fixed answer per txnid. */
const stubVerifyPayment = (answers) => stubFetch(async (url, init) => {
  assert(String(url).includes('postservice'), `Unexpected fetch to ${url}`);
  const txnid = new URLSearchParams(String(init.body)).get('var1');
  const answer = answers[txnid];
  if (!answer) return jsonResponse(200, { status: 0, transaction_details: { [txnid]: { status: 'Not Found' } } });
  return jsonResponse(200, { status: 1, transaction_details: { [txnid]: answer } });
});

const handlerFor = (method, path) => {
  const layer = payuRouter.stack.find((l) => l.route?.path === path && l.route.methods[method]);
  assert(layer, `No ${method.toUpperCase()} ${path} route`);
  const stack = layer.route.stack;
  return stack[stack.length - 1].handle;
};

const callRoute = async (method, path, { body = {}, headers = {} } = {}) => {
  const out = { status: 200, body: null, redirect: null };
  const res = {
    status(code) { out.status = code; return res; },
    json(data) { out.body = data; return res; },
    send(data) { out.body = data; return res; },
    redirect(url) { out.status = 302; out.redirect = url; return res; }
  };
  await handlerFor(method, path)({ body, headers, query: {}, secure: true }, res, () => {});
  return out;
};

const redirectParams = (url) => Object.fromEntries(new URL(url).searchParams);

const addr = (n) => `0x${String(n).padStart(40, '0')}`;
const balanceOf = async (address) => {
  const doc = await db.collection('users_sparks').doc(address).get();
  return doc.exists ? Number(doc.data().balance || 0) : 0;
};
const intentOf = async (txnid) => (await db.collection('payment_intents').doc(txnid).get()).data();

const createIntent = async ({ txnid, userAddress, sparksCount = 550, inrAmount = 199, ageMs = 0, status = 'initiated' }) => {
  await db.collection('payment_intents').doc(txnid).set({
    txnid,
    userAddress,
    packId: 'popular',
    sparksCount,
    inrAmount,
    clientOrigin: 'https://www.socio3.app',
    status,
    createdAt: String(Date.now() - ageMs)
  });
};

/** A callback body signed the way PayU signs it (reverse hash). */
const signedCallback = ({ txnid, status, amount, userAddress, sparks = '550' }) => {
  const { key } = getPayuConfig();
  const body = {
    key,
    txnid,
    status,
    amount,
    productinfo: `Socio3 ${sparks} Sparks Pack`,
    firstname: 'Test',
    email: 'user@socio3.app',
    udf1: userAddress,
    udf2: sparks,
    udf3: 'https://www.socio3.app'
  };
  const fields = [
    process.env.PAYU_MERCHANT_SALT, status,
    '', '', '', '', '', '', '', body.udf3, body.udf2, body.udf1,
    body.email, body.firstname, body.productinfo, body.amount, txnid, key
  ];
  body.hash = crypto.createHash('sha512').update(fields.join('|')).digest('hex');
  return body;
};

let passed = 0;
let failed = 0;
const runTest = async (name, fn) => {
  try {
    await fn();
    console.log(`  ✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name} ->`, err.stack || err.message);
    failed++;
  } finally {
    restoreFetch();
  }
};

console.log('\n[Sparks purchases]');

await runTest('Initiate takes the price from the server pack table', async () => {
  const user = addr(1);
  const ok = await callRoute('post', '/initiate', { body: { userAddress: user, packId: 'creator' } });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.body.pack.priceInr, 499);
  assert.strictEqual(ok.body.params.amount, '499.00');
  const intent = await intentOf(ok.body.params.txnid);
  assert.strictEqual(intent.inrAmount, 499);
  assert.strictEqual(intent.sparksCount, 1700);

  const cheap = await callRoute('post', '/initiate', { body: { userAddress: user, packId: 'creator', inrAmount: 1 } });
  assert.strictEqual(cheap.status, 400);
  assert.strictEqual(cheap.body.code, 'PRICE_MISMATCH');

  const custom = await callRoute('post', '/initiate', { body: { userAddress: user, sparksCount: 100000, inrAmount: 1 } });
  assert.strictEqual(custom.status, 400);
  assert.strictEqual(custom.body.code, 'UNKNOWN_PACK');
});

await runTest('Concurrent callback, webhook and reconcile credit exactly once', async () => {
  const user = addr(2);
  const txnid = 'S3_RACE_1';
  await createIntent({ txnid, userAddress: user });
  const results = await Promise.all(
    ['callback', 'webhook', 'reconcile', 'callback', 'webhook'].map((via) =>
      settlePaymentIntent({ txnid, outcome: 'success', paidAmount: 199, via }))
  );
  assert.strictEqual(results.filter((r) => r.result === 'credited').length, 1, JSON.stringify(results));
  assert.strictEqual(await balanceOf(user), 550);
  assert.strictEqual((await intentOf(txnid)).status, 'credited');
});

await runTest('A late failure never downgrades a credited payment', async () => {
  const user = addr(3);
  const txnid = 'S3_LATE_FAIL';
  await createIntent({ txnid, userAddress: user });
  await settlePaymentIntent({ txnid, outcome: 'success', paidAmount: 199, via: 'webhook' });
  const late = await settlePaymentIntent({ txnid, outcome: 'failure', via: 'callback' });
  assert.strictEqual(late.result, 'already_credited');
  assert.strictEqual((await intentOf(txnid)).status, 'credited');
  assert.strictEqual(await balanceOf(user), 550);
});

await runTest('Paying less than the pack price credits nothing', async () => {
  const user = addr(4);
  const txnid = 'S3_UNDERPAID';
  await createIntent({ txnid, userAddress: user });
  const r = await settlePaymentIntent({ txnid, outcome: 'success', paidAmount: 1, via: 'callback' });
  assert.strictEqual(r.result, 'amount_mismatch');
  assert.strictEqual(await balanceOf(user), 0);
  assert.strictEqual((await intentOf(txnid)).status, 'amount_mismatch');
});

await runTest('Forged callback changes nothing; signed callback credits', async () => {
  const user = addr(5);
  const txnid = 'S3_CALLBACK_1';
  await createIntent({ txnid, userAddress: user });

  const forged = { ...signedCallback({ txnid, status: 'success', amount: '199.00', userAddress: user }), hash: 'f'.repeat(128) };
  const r1 = await callRoute('post', '/callback', { body: forged });
  assert.strictEqual(redirectParams(r1.redirect).payment, 'pending');
  assert.strictEqual((await intentOf(txnid)).status, 'initiated');
  assert.strictEqual(await balanceOf(user), 0);

  const r2 = await callRoute('post', '/callback', { body: signedCallback({ txnid, status: 'success', amount: '199.00', userAddress: user }) });
  assert(r2.redirect.startsWith('https://www.socio3.app/wallet?'), r2.redirect);
  assert.strictEqual(redirectParams(r2.redirect).payment, 'success');
  assert.strictEqual(await balanceOf(user), 550);

  // Replaying the same signed callback does not credit twice.
  await callRoute('post', '/callback', { body: signedCallback({ txnid, status: 'success', amount: '199.00', userAddress: user }) });
  assert.strictEqual(await balanceOf(user), 550);
});

await runTest('Webhook credits only what PayU verify_payment confirms', async () => {
  const user = addr(6);
  await createIntent({ txnid: 'S3_WH_OK', userAddress: user });
  await createIntent({ txnid: 'S3_WH_SPOOF', userAddress: user });
  stubVerifyPayment({ S3_WH_OK: { status: 'success', amt: '199.00', mihpayid: '123' } });

  const ok = await callRoute('post', '/webhook', { body: { txnid: 'S3_WH_OK', status: 'success' } });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.body.action, 'credited');

  // The payload claims success but PayU has no such payment.
  const spoof = await callRoute('post', '/webhook', { body: { txnid: 'S3_WH_SPOOF', status: 'success', amount: '199.00' } });
  assert.strictEqual(spoof.status, 200);
  assert.strictEqual(spoof.body.action, 'pending');
  assert.strictEqual((await intentOf('S3_WH_SPOOF')).status, 'initiated');

  const unknown = await callRoute('post', '/webhook', { body: { txnid: 'NOPE_123' } });
  assert.strictEqual(unknown.body.action, 'none');

  assert.strictEqual(await balanceOf(user), 550);
});

await runTest('Webhook answers 200 "unverified" when PayU is unreachable, leaving the intent open', async () => {
  const user = addr(7);
  await createIntent({ txnid: 'S3_WH_DOWN', userAddress: user });
  stubFetch(async () => { throw new Error('ECONNRESET'); });
  const r = await callRoute('post', '/webhook', { body: { txnid: 'S3_WH_DOWN' } });
  assert.strictEqual(r.body.action, 'unverified');
  assert.strictEqual((await intentOf('S3_WH_DOWN')).status, 'initiated');
});

await runTest('Reconcile credits paid, fails declined, abandons old unpaid, skips fresh', async () => {
  const user = addr(8);
  const HOUR = 60 * 60 * 1000;
  await createIntent({ txnid: 'S3_REC_PAID', userAddress: user, ageMs: HOUR });
  await createIntent({ txnid: 'S3_REC_DECLINED', userAddress: user, ageMs: HOUR });
  await createIntent({ txnid: 'S3_REC_OLD', userAddress: user, ageMs: 30 * HOUR });
  await createIntent({ txnid: 'S3_REC_FRESH', userAddress: user, ageMs: 0 });
  stubVerifyPayment({
    S3_REC_PAID: { status: 'success', amt: '199.00' },
    S3_REC_DECLINED: { status: 'failure', amt: '199.00' },
    S3_REC_FRESH: { status: 'success', amt: '199.00' }
  });

  await reconcileOpenPayments({ limit: 200 });
  assert.strictEqual((await intentOf('S3_REC_PAID')).status, 'credited');
  assert.strictEqual((await intentOf('S3_REC_DECLINED')).status, 'failed');
  assert.strictEqual((await intentOf('S3_REC_OLD')).status, 'abandoned');
  assert.strictEqual((await intentOf('S3_REC_FRESH')).status, 'initiated', 'Fresh intents are left to the redirect');
  assert.strictEqual(await balanceOf(user), 550);
});

console.log('\n[Withdrawals]');

const withLivePayouts = async (fn) => {
  const saved = { ...process.env };
  process.env.PAYU_MODE = 'live';
  process.env.PAYU_CLIENT_ID = 'cid';
  process.env.PAYU_CLIENT_SECRET = 'csecret';
  try {
    await fn();
  } finally {
    process.env.PAYU_MODE = saved.PAYU_MODE;
    if (saved.PAYU_CLIENT_ID === undefined) delete process.env.PAYU_CLIENT_ID;
    if (saved.PAYU_CLIENT_SECRET === undefined) delete process.env.PAYU_CLIENT_SECRET;
  }
};

/** OAuth succeeds; the payout call is answered by payoutHandler. */
const stubPayouts = (payoutHandler) => stubFetch(async (url) => {
  if (String(url).includes('oauth/token')) return jsonResponse(200, { access_token: 'tok' });
  return payoutHandler();
});

const seedBalance = (user, balance) =>
  db.collection('users_sparks').doc(user).set({ address: user, balance });

const withdrawalOf = async (id) => (await db.collection('spark_withdrawals').doc(id).get()).data();

await runTest('Payout timeout: Sparks stay deducted and the withdrawal is held for review', async () => {
  const user = addr(20);
  await seedBalance(user, 1000);
  await withLivePayouts(async () => {
    stubPayouts(async () => { throw new Error('The operation was aborted due to timeout'); });
    const r = await requestWithdrawalToUpi({ userAddress: user, sparksAmount: 200, upiId: 'creator@okaxis' });
    assert.strictEqual(r.status, 'processing');
    assert.strictEqual(r.utr, null);
    assert.strictEqual(await balanceOf(user), 800, 'No refund when the payout may have gone through');
    assert.strictEqual((await withdrawalOf(r.withdrawId)).status, 'pending_review');
  });
});

await runTest('PayU 5xx is treated as unknown, not as a failure', async () => {
  const user = addr(21);
  await seedBalance(user, 1000);
  await withLivePayouts(async () => {
    stubPayouts(async () => new Response('upstream error', { status: 502 }));
    const r = await requestWithdrawalToUpi({ userAddress: user, sparksAmount: 200, upiId: 'creator@okaxis' });
    assert.strictEqual(r.status, 'processing');
    assert.strictEqual(await balanceOf(user), 800);
  });
});

await runTest('PayU 4xx rejection refunds the Sparks', async () => {
  const user = addr(22);
  await seedBalance(user, 1000);
  await withLivePayouts(async () => {
    stubPayouts(async () => jsonResponse(400, { error: 'invalid vpa' }));
    await assert.rejects(
      requestWithdrawalToUpi({ userAddress: user, sparksAmount: 200, upiId: 'creator@okaxis' }),
      /refunded/
    );
    assert.strictEqual(await balanceOf(user), 1000);
  });
});

await runTest('Accepted payout without a UTR is "processing", never a fake "completed"', async () => {
  const user = addr(23);
  await seedBalance(user, 1000);
  await withLivePayouts(async () => {
    stubPayouts(async () => jsonResponse(200, { status: 'QUEUED', payoutId: 'P1' }));
    const r = await requestWithdrawalToUpi({ userAddress: user, sparksAmount: 200, upiId: 'creator@okaxis' });
    assert.strictEqual(r.status, 'processing');
    assert.strictEqual(r.utr, null);
    const ledger = (await db.collection('spark_transactions').doc(r.withdrawId).get()).data();
    assert(!ledger.description.includes('creator@okaxis'), 'Ledger must not store the full UPI ID');
  });
});

await runTest('Confirmed payout with a UTR is "completed"', async () => {
  const user = addr(24);
  await seedBalance(user, 1000);
  await withLivePayouts(async () => {
    stubPayouts(async () => jsonResponse(200, { status: 'SUCCESS', utr: 'UTR123', payoutId: 'P2' }));
    const r = await requestWithdrawalToUpi({ userAddress: user, sparksAmount: 200, upiId: 'creator@okaxis' });
    assert.strictEqual(r.status, 'completed');
    assert.strictEqual(r.utr, 'UTR123');
    assert.strictEqual(await balanceOf(user), 800);
  });
});

console.log('\n========================================');
console.log(`EMULATOR TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
console.log('========================================\n');
process.exit(failed > 0 ? 1 : 0);
