// backend/services/payuPayouts.js
// Automated Creator UPI Payouts via PayU Payouts / Disbursal API

/**
 * Execute automated creator payout directly to UPI VPA.
 * Handles production PayU Disburse API with strict credential checking,
 * and controlled test mode for staging/test environments.
 *
 * Result contract:
 *   success: true,  status: 'completed'   PayU confirmed the transfer (UTR present)
 *   success: true,  status: 'processing'  PayU accepted the request; money not confirmed yet
 *   success: false, definitive: true      nothing was sent (safe to refund)
 *   success: false, definitive: false     outcome UNKNOWN (timeout, 5xx): do NOT refund
 */
export const executePayuPayout = async ({
  amount,
  upiId,
  merchantRefId,
  userName = 'Creator'
}) => {
  const mode = (process.env.PAYU_MODE || 'test').toLowerCase();
  const clientId = process.env.PAYU_CLIENT_ID;
  const clientSecret = process.env.PAYU_CLIENT_SECRET;

  const formattedAmount = parseFloat(amount).toFixed(2);
  const cleanUpi = (upiId || '').trim();

  if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
    return {
      success: false,
      definitive: true,
      status: 'failed',
      error: 'Invalid payout amount'
    };
  }

  if (!cleanUpi || !cleanUpi.includes('@')) {
    return {
      success: false,
      definitive: true,
      status: 'failed',
      error: 'Invalid UPI VPA'
    };
  }

  console.log(`[PayU Payouts] Payout request: ₹${formattedAmount} to ${cleanUpi} (Ref: ${merchantRefId}, Mode: ${mode})`);

  // In live production mode, validate required credentials strictly
  if (mode === 'live') {
    if (!clientId || !clientSecret) {
      console.error('[PayU Payouts] Live payout rejected: Missing PAYU_CLIENT_ID or PAYU_CLIENT_SECRET in live mode');
      return {
        success: false,
        definitive: true,
        status: 'failed',
        error: 'PayU payout credentials are not configured for live disbursements'
      };
    }

    // Step 1: OAuth token. Nothing has been sent yet, so any failure here is definitive.
    let accessToken;
    try {
      const tokenRes = await fetch('https://accounts.payu.in/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'client_credentials'
        }),
        signal: AbortSignal.timeout(15000)
      });

      if (!tokenRes.ok) {
        console.error('[PayU Payouts] OAuth token acquisition failed:', tokenRes.status, await tokenRes.text());
        return {
          success: false,
          definitive: true,
          status: 'failed',
          error: 'Failed to authenticate with PayU Disbursal service'
        };
      }

      accessToken = (await tokenRes.json()).access_token;
    } catch (err) {
      console.error('[PayU Payouts] OAuth token network error:', err.message);
      return {
        success: false,
        definitive: true,
        status: 'failed',
        error: 'Could not reach PayU Disbursal service'
      };
    }

    // Step 2: payout request. From here on a network error or 5xx means we
    // don't know whether money moved, so the caller must NOT refund.
    let payoutRes;
    try {
      payoutRes = await fetch('https://content.payu.in/merchant/v1/payout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          merchantRefId,
          purpose: 'Creator Royalty / Tip Payout',
          paymentType: 'UPI',
          amount: parseFloat(formattedAmount),
          beneficiaryDetails: {
            beneficiaryVpa: cleanUpi,
            beneficiaryName: userName
          }
        }),
        signal: AbortSignal.timeout(30000)
      });
    } catch (err) {
      console.error('[PayU Payouts] Payout request outcome unknown:', err.message);
      return {
        success: false,
        definitive: false,
        status: 'unknown',
        error: `PayU payout outcome unknown: ${err.message}`
      };
    }

    const rawText = await payoutRes.text();

    if (payoutRes.status >= 500) {
      console.error('[PayU Payouts] PayU server error, outcome unknown:', payoutRes.status, rawText);
      return {
        success: false,
        definitive: false,
        status: 'unknown',
        error: `PayU payout outcome unknown (HTTP ${payoutRes.status})`
      };
    }

    if (!payoutRes.ok) {
      console.error('[PayU Payouts] Live API payout rejected:', payoutRes.status, rawText);
      return {
        success: false,
        definitive: true,
        status: 'failed',
        error: `PayU payout request rejected (HTTP ${payoutRes.status})`
      };
    }

    let payoutData = {};
    try {
      payoutData = JSON.parse(rawText);
    } catch {
      // Accepted but unparseable: treat as accepted, not confirmed.
    }
    console.log('[PayU Payouts] Live payout accepted:', payoutData);

    // Only call it completed when PayU says so AND gives a bank reference.
    const utr = payoutData.utr || payoutData.bankRefNum || null;
    const reportedStatus = String(payoutData.status || payoutData.txnStatus || '').toLowerCase();
    const confirmed = Boolean(utr) && /success|completed|credited/.test(reportedStatus);

    return {
      success: true,
      status: confirmed ? 'completed' : 'processing',
      utr,
      payoutId: payoutData.payoutId || payoutData.transferId || null,
      amount: formattedAmount,
      upiId: cleanUpi,
      mode: 'live_payu_payout'
    };
  }

  // Non-production test mode disbursal simulation
  const utrNumber = `UTR_TEST_${Date.now().toString().slice(-8)}`;
  const payuPayoutId = `PYU_TEST_${Date.now()}`;

  return {
    success: true,
    status: 'completed',
    utr: utrNumber,
    payoutId: payuPayoutId,
    amount: formattedAmount,
    upiId: cleanUpi,
    mode: 'test_sandbox'
  };
};
