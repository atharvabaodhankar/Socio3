// backend/services/payuReconcile.js
// Settles PayU payments without relying on the user's browser.
//
// - confirmWithPayu(txnid): asks PayU for the real status, then settles the intent.
//   Used by the /api/payu/webhook trigger.
// - reconcileOpenPayments(): periodically re-checks intents still 'initiated'
//   (user closed the tab, callback lost, webhook not configured...).

import { db } from './firebaseAdmin.js';
import { verifyPaymentWithPayu } from './payu.js';
import { settlePaymentIntent } from './sparksService.js';

const MIN_AGE_MS = 3 * 60 * 1000;            // give the normal redirect a head start
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;   // stop asking after 3 days
const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000; // never paid -> mark abandoned

/**
 * Ask PayU for the status of one transaction and settle it.
 * Returns the settlement result, or { result: 'pending' | 'unverified' }.
 */
export const confirmWithPayu = async (txnid, via = 'reconcile') => {
  const check = await verifyPaymentWithPayu(txnid);
  if (!check.ok) {
    console.warn(`[PayU Reconcile] Could not verify ${txnid}: ${check.error}`);
    return { result: 'unverified' };
  }

  if (check.status === 'success') {
    return settlePaymentIntent({ txnid, outcome: 'success', paidAmount: check.amount, via });
  }

  if (['failure', 'failed', 'dropped', 'bounced', 'usercancelled', 'cancelled'].includes(check.status)) {
    return settlePaymentIntent({
      txnid,
      outcome: 'failure',
      via,
      errorMessage: `PayU status: ${check.status}`
    });
  }

  return { result: 'pending', payuStatus: check.status };
};

/**
 * Re-check every open payment intent between MIN_AGE and MAX_AGE old.
 */
export const reconcileOpenPayments = async ({ limit = 50 } = {}) => {
  const snapshot = await db.collection('payment_intents')
    .where('status', '==', 'initiated')
    .limit(limit)
    .get();

  const now = Date.now();
  const summary = { checked: 0, credited: 0, failed: 0, abandoned: 0, pending: 0 };

  for (const doc of snapshot.docs) {
    const intent = doc.data();
    const age = now - Number(intent.createdAt || 0);
    if (age < MIN_AGE_MS || age > MAX_AGE_MS) continue;

    summary.checked++;
    const outcome = await confirmWithPayu(doc.id, 'reconcile');

    if (outcome.result === 'credited') summary.credited++;
    else if (outcome.result === 'failed') summary.failed++;
    else if (outcome.result === 'pending') {
      // PayU has no record of a payment and it's been a day: the user never paid.
      if (outcome.payuStatus === 'not found' && age > ABANDON_AFTER_MS) {
        const marked = await db.runTransaction(async (transaction) => {
          const fresh = await transaction.get(doc.ref);
          if (!fresh.exists || fresh.data().status !== 'initiated') return false;
          transaction.update(doc.ref, { status: 'abandoned', abandonedAt: String(now) });
          return true;
        });
        if (marked) summary.abandoned++;
      } else {
        summary.pending++;
      }
    }
  }

  if (summary.checked > 0) {
    console.log('[PayU Reconcile] Run summary:', summary);
  }
  return summary;
};
