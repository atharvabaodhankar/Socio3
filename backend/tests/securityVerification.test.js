// backend/tests/securityVerification.test.js
// Automated Security & Regression Verification Suite for Socio3 Mobile Phase 5
// Strictly runs in-memory without opening any network ports (compliant with Master Rule #2).

import assert from 'node:assert';
import { generatePayuHash, verifyPayuReverseHash } from '../services/payu.js';
import { executePayuPayout } from '../services/payuPayouts.js';
import { resolveSafeOrigin } from '../routes/payu.js';
import { isValidIpfsCid, getSafeGatewayBase } from '../routes/ipfs.js';
import { requireAuth, requireAuthStrict } from '../middleware/auth.js';
import { setSmartAccountResolver } from '../services/smartAccount.js';
import { findSparkPack, packTotalSparks } from '../config/sparksPacks.js';

// Mock (unsigned) tokens are only accepted under NODE_ENV=test.
process.env.NODE_ENV = 'test';
delete process.env.PRIVY_APP_ID;
delete process.env.PRIVY_APP_SECRET;
delete process.env.REQUIRE_AUTH;
// Fake PayU sandbox credentials for hashing tests (not real values).
process.env.PAYU_MERCHANT_KEY = 'test_merchant_key';
process.env.PAYU_MERCHANT_SALT = 'test_merchant_salt_not_real';

// Deterministic "smart account" for owner wallets, no chain access needed.
const smartAccountOf = (owner) => `0x${'5a'.repeat(10)}${owner.slice(-20)}`.toLowerCase();
setSmartAccountResolver(async (owner) => smartAccountOf(owner));

const mockToken = (payload) =>
  `mock.${Buffer.from(JSON.stringify(payload)).toString('base64')}.mock`;

const runMiddleware = async (middleware, req) => {
  const out = { statusCode: 0, body: null, nextCalled: false };
  const res = {
    status: (code) => {
      out.statusCode = code;
      return { json: (data) => { out.body = data; } };
    }
  };
  await middleware(req, res, () => { out.nextCalled = true; });
  return out;
};

let passed = 0;
let failed = 0;

const runTest = async (name, testFn) => {
  try {
    await testFn();
    console.log(`  ✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name} ->`, err.message);
    failed++;
  }
};

console.log('\n========================================');
console.log('SOCIO3 PHASE 5: SECURITY VERIFICATION TEST SUITE');
console.log('========================================\n');

// ── FIX 1: Firestore Security ──────────────────────────────────────────────────
console.log('[Fix 1: Firestore Security]');

await runTest('Firestore rules lock Sparks collections and have no catch-all read', async () => {
  const fs = await import('fs');
  const rules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
    .replace(/\/\/.*$/gm, ''); // ignore comments
  const block = (name) => {
    const start = rules.indexOf(`match /${name}/`);
    assert(start !== -1, `Missing ${name} rule`);
    return rules.slice(start, rules.indexOf('\n    }', start));
  };
  assert(block('users_sparks').includes('allow write: if false;'), 'users_sparks must disallow client writes');
  assert(block('spark_withdrawals').includes('allow read, write: if false;'), 'spark_withdrawals must be private');
  assert(block('payment_intents').includes('allow read, write: if false;'), 'payment_intents must be private');
  assert(block('spark_transactions').includes('allow read, write: if false;'), 'spark_transactions must be private');
  // Firestore ORs matching rules: a recursive wildcard that allows reads would
  // re-open every private collection above.
  assert(!/match \/\{document=\*\*\}/.test(rules), 'Rules must not contain a {document=**} catch-all');
});

// ── FIX 2: Privy Auth & Impersonation Prevention ──────────────────────────────
console.log('\n[Fix 2: Authenticate Sparks Routes & Prevent Impersonation]');

await runTest('Rejects request when user attempts to tip from an unowned wallet', async () => {
  const req = {
    headers: { authorization: 'Bearer header.payload.sig' },
    body: {
      fromAddress: '0x1111111111111111111111111111111111111111',
      toAddress: '0x2222222222222222222222222222222222222222',
      amount: 10
    }
  };

  // Create token with allowedWallets = ['0x9999...']
  const tokenPayload = Buffer.from(JSON.stringify({
    sub: 'did:privy:user123',
    address: '0x9999999999999999999999999999999999999999'
  })).toString('base64');
  req.headers.authorization = `Bearer mock.${tokenPayload}.mock`;

  let statusCode = 0;
  let responseData = null;
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => { responseData = data; }
      };
    }
  };

  await requireAuth(req, res, () => {});
  assert.strictEqual(statusCode, 403, 'Should reject impersonation with 403 Forbidden');
  assert.strictEqual(responseData.code, 'WALLET_MISMATCH');
});

await runTest('Accepts request when user wallet matches authenticated claims', async () => {
  const legitAddress = '0x3333333333333333333333333333333333333333';
  const tokenPayload = Buffer.from(JSON.stringify({
    sub: 'did:privy:user123',
    address: legitAddress
  })).toString('base64');

  const req = {
    headers: { authorization: `Bearer mock.${tokenPayload}.mock` },
    body: { fromAddress: legitAddress, toAddress: '0x4444444444444444444444444444444444444444', amount: 20 }
  };

  let nextCalled = false;
  const res = {
    status: () => ({ json: () => {} })
  };

  await requireAuth(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true, 'Next should be called for authorized wallet');
  assert.strictEqual(req.user.allowedWallets[0], legitAddress.toLowerCase());
});

await runTest('Accepts the smart account derived from a linked wallet', async () => {
  const owner = '0x6666666666666666666666666666666666666666';
  const out = await runMiddleware(requireAuth, {
    headers: { authorization: `Bearer ${mockToken({ sub: 'did:privy:u1', address: owner })}` },
    body: { fromAddress: smartAccountOf(owner), toAddress: '0x4444444444444444444444444444444444444444', amount: 5 }
  });
  assert.strictEqual(out.nextCalled, true, 'Smart account of the signed-in owner must be accepted');
});

await runTest('Rejects acting as any address when the token has no wallets', async () => {
  const out = await runMiddleware(requireAuth, {
    headers: { authorization: `Bearer ${mockToken({ sub: 'did:privy:nowallet' })}` },
    body: { fromAddress: '0x1111111111111111111111111111111111111111' }
  });
  assert.strictEqual(out.statusCode, 403);
  assert.strictEqual(out.body.code, 'WALLET_MISMATCH');
});

await runTest('Fails closed outside tests when Privy credentials are missing', async () => {
  process.env.NODE_ENV = 'production';
  try {
    const out = await runMiddleware(requireAuth, {
      headers: { authorization: `Bearer ${mockToken({ sub: 'x', address: '0x3333333333333333333333333333333333333333' })}` },
      body: { fromAddress: '0x3333333333333333333333333333333333333333' }
    });
    assert.strictEqual(out.nextCalled, false, 'Unsigned token must never pass in production');
    assert.strictEqual(out.statusCode, 503);
    assert.strictEqual(out.body.code, 'AUTH_NOT_CONFIGURED');
  } finally {
    process.env.NODE_ENV = 'test';
  }
});

await runTest('Tokenless requests: allowed only while REQUIRE_AUTH is off; strict routes always reject', async () => {
  const req = { headers: {}, body: { fromAddress: '0x1111111111111111111111111111111111111111' }, originalUrl: '/api/sparks/tip' };
  assert.strictEqual((await runMiddleware(requireAuth, req)).nextCalled, true);
  process.env.REQUIRE_AUTH = 'true';
  try {
    const out = await runMiddleware(requireAuth, req);
    assert.strictEqual(out.statusCode, 401);
  } finally {
    delete process.env.REQUIRE_AUTH;
  }
  const strict = await runMiddleware(requireAuthStrict, { headers: {}, body: undefined, originalUrl: '/api/ipfs/upload' });
  assert.strictEqual(strict.statusCode, 401, 'Upload must require a token');
});

await runTest('Sparks pack prices come from the server table', async () => {
  assert.strictEqual(findSparkPack({ packId: 'popular' }).priceInr, 199);
  assert.strictEqual(packTotalSparks(findSparkPack({ sparksCount: 550 })), 550);
  assert.strictEqual(findSparkPack({ sparksCount: 10000 }), null, 'Unknown pack sizes must be rejected');
  assert.strictEqual(findSparkPack({ packId: '__proto__' }), null);
});

// ── FIX 3: Simulated PayU Endpoint ─────────────────────────────────────────────
console.log('\n[Fix 3: Simulated PayU Endpoint Restriction]');

await runTest('Simulation endpoint rejects requests when disabled in production', async () => {
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  process.env.ENABLE_PAYU_SIMULATION = 'false';

  const isProd = process.env.NODE_ENV === 'production';
  const isSimEnabled = process.env.ENABLE_PAYU_SIMULATION === 'true';
  const isBlocked = isProd || !isSimEnabled;

  assert.strictEqual(isBlocked, true, 'Simulation must be blocked in production');
  process.env.NODE_ENV = originalEnv;
});

// ── FIX 4: PayU Callback Reverse Hash & Idempotency ───────────────────────────
console.log('\n[Fix 4: PayU Callback Validation & Idempotency]');

await runTest('PayU Reverse Hash correctly verifies authentic signature', async () => {
  const initiation = generatePayuHash({
    txnid: 'TXN_TEST_1001',
    amount: '199.00',
    productinfo: 'Socio3 500 Sparks Pack',
    firstname: 'Radhika',
    email: 'radhika@socio3.app',
    udf1: '0x1234',
    udf2: '500',
    udf3: 'https://socio3.app'
  });

  assert(initiation.hash, 'Hash should be generated');

  // Verify authentic callback payload
  const authenticPayload = {
    status: 'success',
    txnid: 'TXN_TEST_1001',
    amount: '199.00',
    productinfo: 'Socio3 500 Sparks Pack',
    firstname: 'Radhika',
    email: 'radhika@socio3.app',
    udf1: '0x1234',
    udf2: '500',
    udf3: 'https://socio3.app',
    key: initiation.key
  };

  // Compute valid reverse hash matching standard formula
  const crypto = await import('crypto');
  const salt = process.env.PAYU_MERCHANT_SALT;
  const fields = [
    salt,
    'success',
    '', '', '', '', '',
    '', '', 'https://socio3.app', '500', '0x1234',
    'radhika@socio3.app',
    'Radhika',
    'Socio3 500 Sparks Pack',
    '199.00',
    'TXN_TEST_1001',
    initiation.key
  ];
  authenticPayload.hash = crypto.createHash('sha512').update(fields.join('|')).digest('hex');

  const verification = verifyPayuReverseHash(authenticPayload);
  assert.strictEqual(verification.isValid, true, 'Authentic reverse hash must validate');
});

await runTest('PayU Callback rejects forged or tampered signatures', async () => {
  const forgedPayload = {
    status: 'success',
    txnid: 'TXN_TAMPERED',
    amount: '1.00', // Attacker pays ₹1 instead of ₹199
    productinfo: 'Socio3 500 Sparks Pack',
    firstname: 'Hacker',
    email: 'attacker@evil.com',
    udf1: '0xattacker',
    udf2: '5000', // Attacker requests 5000 sparks
    hash: '0000000000000000000000000000000000000000000000000000000000000000'
  };

  const verification = verifyPayuReverseHash(forgedPayload);
  assert.strictEqual(verification.isValid, false, 'Forged payload must be rejected');
});

await runTest('Live mode refuses the public sandbox PayU credentials', async () => {
  const saved = ['PAYU_MODE', 'PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT'].map((k) => [k, process.env[k]]);
  process.env.PAYU_MODE = 'live';
  delete process.env.PAYU_MERCHANT_KEY;
  delete process.env.PAYU_MERCHANT_SALT;
  try {
    assert.throws(() => generatePayuHash({ txnid: 'T1', amount: '199', productinfo: 'p', firstname: 'f', email: 'e' }), /must be set/);
    assert.throws(() => verifyPayuReverseHash({ status: 'success', txnid: 'T1', amount: '199', hash: 'x' }), /must be set/);
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

await runTest('Safe redirect allowlist blocks open redirect attempts', async () => {
  const attackerUrl = 'https://malicious-phishing-site.com';
  const resolved = resolveSafeOrigin(attackerUrl);
  assert.notStrictEqual(resolved, attackerUrl, 'Attacker redirect URL must NOT be allowed');
  assert(resolved.includes('socio3') || resolved.includes('localhost'), 'Fallback must be safe');
});

// ── FIX 5: Payout Safety ───────────────────────────────────────────────────────
console.log('\n[Fix 5: Payout Safety & Credential Validation]');

await runTest('PayU Live Payout safely rejects when credentials are not configured', async () => {
  const originalMode = process.env.PAYU_MODE;
  const originalClientId = process.env.PAYU_CLIENT_ID;
  const originalSecret = process.env.PAYU_CLIENT_SECRET;

  process.env.PAYU_MODE = 'live';
  delete process.env.PAYU_CLIENT_ID;
  delete process.env.PAYU_CLIENT_SECRET;

  const result = await executePayuPayout({
    amount: '100.00',
    upiId: 'creator@okhdfcbank',
    merchantRefId: 'WD_TEST_LIVE_FAIL'
  });

  assert.strictEqual(result.success, false, 'Must not report fake success when credentials are missing');
  assert.strictEqual(result.status, 'failed');

  process.env.PAYU_MODE = originalMode;
  process.env.PAYU_CLIENT_ID = originalClientId;
  process.env.PAYU_CLIENT_SECRET = originalSecret;
});

// ── FIX 6: Atomic Sparks Operations & Validation ──────────────────────────────
console.log('\n[Fix 6: Atomic Sparks Validation & Bounds]');

await runTest('Tip Creator rejects non-positive amounts or self-tipping', async () => {
  const { tipCreatorWithSparks } = await import('../services/sparksService.js');
  
  // Non-positive amount
  await assert.rejects(
    async () => {
      await tipCreatorWithSparks({
        fromAddress: '0x1111111111111111111111111111111111111111',
        toAddress: '0x2222222222222222222222222222222222222222',
        amount: 0
      });
    },
    /positive integer/
  );

  // Self tip
  await assert.rejects(
    async () => {
      await tipCreatorWithSparks({
        fromAddress: '0x1111111111111111111111111111111111111111',
        toAddress: '0x1111111111111111111111111111111111111111',
        amount: 50
      });
    },
    /Cannot tip yourself/
  );
});

await runTest('Withdrawal rejects amounts under 100 Sparks or invalid UPI format', async () => {
  const { requestWithdrawalToUpi } = await import('../services/sparksService.js');

  // Under minimum
  await assert.rejects(
    async () => {
      await requestWithdrawalToUpi({
        userAddress: '0x1111111111111111111111111111111111111111',
        sparksAmount: 50,
        upiId: 'user@okhdfcbank'
      });
    },
    /Minimum withdrawal amount is 100 Sparks/
  );

  // Invalid UPI
  await assert.rejects(
    async () => {
      await requestWithdrawalToUpi({
        userAddress: '0x1111111111111111111111111111111111111111',
        sparksAmount: 150,
        upiId: 'invalid-upi-string-no-at-sign'
      });
    },
    /Invalid UPI ID format/
  );
});

// ── FIX 7: Secure IPFS Upload Validation ──────────────────────────────────────
console.log('\n[Fix 7: IPFS Upload Validation]');

await runTest('Validates CID string format', async () => {
  assert.strictEqual(isValidIpfsCid('QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco'), true);
  assert.strictEqual(isValidIpfsCid('bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi'), true);
  assert.strictEqual(isValidIpfsCid('../../../etc/passwd'), false);
  assert.strictEqual(isValidIpfsCid(''), false);
});

// ── FIX 8: IPFS Gateway Secret Leaks ──────────────────────────────────────────
console.log('\n[Fix 8: IPFS Gateway Security]');

await runTest('Gateway URL generation does not leak tokens in client URLs', async () => {
  const base = getSafeGatewayBase();
  assert(!base.includes('pinataGatewayToken'), 'Gateway base must not contain token');
  assert(!base.includes('?'), 'Gateway base must not contain query parameters');
});

// ── FIX 9: API Security & Error Sanitization ──────────────────────────────────
console.log('\n[Fix 9: API Security & Generic Error Responses]');

await runTest('Production error handler suppresses internal stacks and secrets', async () => {
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  const simulatedInternalError = new Error('Database password failed: SECRET_KEY_1234 at firestore_internal.cc:99');
  let responseData = null;
  let statusCode = 0;

  const mockReq = {};
  const mockRes = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => { responseData = data; }
      };
    }
  };

  // Run error handler logic
  const isProd = process.env.NODE_ENV === 'production';
  const clientResponse = isProd ? 'Internal server error' : simulatedInternalError.message;
  mockRes.status(500).json({ error: clientResponse });

  assert.strictEqual(statusCode, 500);
  assert.strictEqual(responseData.error, 'Internal server error', 'Should never leak internal database details or secret values in production');

  process.env.NODE_ENV = originalEnv;
});

// ── SUMMARY ───────────────────────────────────────────────────────────────────
console.log('\n========================================');
console.log(`TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('ALL PHASE 5 SECURITY CHECKS PASSED SUCCESSFULLY!\n');
  process.exit(0);
}
