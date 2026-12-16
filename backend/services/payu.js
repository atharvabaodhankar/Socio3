import crypto from 'crypto';

const PAYU_KEY = process.env.PAYU_MERCHANT_KEY || 'uSK2M2';
const PAYU_SALT = process.env.PAYU_MERCHANT_SALT || 'bcZZYm1jTZaVRMtWPf74DjjSOzUc3OTf';
const PAYU_BASE_URL = process.env.PAYU_BASE_URL || 'https://test.payu.in/_payment';

/**
 * Merchant key + salt used for hashing. The fallbacks above are PayU's public
 * sandbox credentials: they are only allowed outside live mode, otherwise anyone
 * could sign a fake "payment successful" callback with them.
 */
const getMerchantCreds = () => {
  const key = process.env.PAYU_MERCHANT_KEY;
  const salt = process.env.PAYU_MERCHANT_SALT;
  if (key && salt) return { key, salt };
  if ((process.env.PAYU_MODE || 'test').toLowerCase() === 'live') {
    throw new Error('PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT must be set when PAYU_MODE=live');
  }
  return { key: key || PAYU_KEY, salt: salt || PAYU_SALT };
};

/**
 * Generate standard PayU payment initiation SHA-512 hash
 * Format: key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||salt
 */
export const generatePayuHash = ({
  txnid,
  amount,
  productinfo,
  firstname,
  email,
  udf1 = '',
  udf2 = '',
  udf3 = '',
  udf4 = '',
  udf5 = ''
}) => {
  const { key, salt } = getMerchantCreds();
  const formattedAmount = parseFloat(amount).toFixed(2);
  const hashString = `${key}|${txnid}|${formattedAmount}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|${udf3}|${udf4}|${udf5}||||||${salt}`;

  const hash = crypto.createHash('sha512').update(hashString).digest('hex');
  return { hash, formattedAmount, key };
};

/**
 * Verify PayU response reverse hash
 * Standard PayU formula:
 * salt|status|udf10|udf9|udf8|udf7|udf6|udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
 */
export const verifyPayuReverseHash = (body) => {
  const {
    status,
    txnid,
    amount,
    productinfo = '',
    firstname = '',
    email = '',
    udf1 = '',
    udf2 = '',
    udf3 = '',
    udf4 = '',
    udf5 = '',
    hash: receivedHash,
    additionalCharges
  } = body;

  const formattedAmount = parseFloat(amount).toFixed(2);
  // Always our own key: never trust the key field sent in the callback body.
  const { key: merchantKey, salt } = getMerchantCreds();

  // 17 fields after salt (udf10..6 empty)
  const fields = [
    salt,
    status,
    '', '', '', '', '', // udf10, udf9, udf8, udf7, udf6
    udf5,
    udf4,
    udf3,
    udf2,
    udf1,
    email,
    firstname,
    productinfo,
    formattedAmount,
    txnid,
    merchantKey
  ];

  let reverseHashString = fields.join('|');

  if (additionalCharges) {
    reverseHashString = `${additionalCharges}|${reverseHashString}`;
  }

  const computedHash = crypto.createHash('sha512').update(reverseHashString).digest('hex');
  const isValid = computedHash.toLowerCase() === (receivedHash || '').toLowerCase();

  return {
    isValid,
    computedHash,
    receivedHash
  };
};

/**
 * Get PayU gateway endpoint and mode
 */
export const getPayuConfig = () => ({
  key: process.env.PAYU_MERCHANT_KEY || PAYU_KEY,
  baseUrl: process.env.PAYU_BASE_URL || PAYU_BASE_URL,
  mode: (process.env.PAYU_MODE || 'test').toLowerCase()
});

/**
 * Ask PayU directly for a transaction's status (server-to-server "verify_payment").
 * This is the source of truth used by the webhook and the reconciliation job, so
 * crediting never depends on the user's browser coming back from the gateway.
 *
 * Returns { ok, status, amount, mihpayid, raw } where status is PayU's lowercase
 * transaction status ('success', 'failure', 'pending', 'not found', ...).
 * ok is false when PayU could not be reached or answered unexpectedly.
 */
export const verifyPaymentWithPayu = async (txnid) => {
  const { mode } = getPayuConfig();
  let key;
  let salt;
  try {
    ({ key, salt } = getMerchantCreds());
  } catch (err) {
    return { ok: false, error: err.message };
  }
  const command = 'verify_payment';
  const defaultUrl = mode === 'live'
    ? 'https://info.payu.in/merchant/postservice?form=2'
    : 'https://test.payu.in/merchant/postservice?form=2';
  const url = process.env.PAYU_VERIFY_URL || defaultUrl;

  const hash = crypto
    .createHash('sha512')
    .update(`${key}|${command}|${txnid}|${salt}`)
    .digest('hex');

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json'
      },
      body: new URLSearchParams({ key, command, var1: txnid, hash }),
      signal: AbortSignal.timeout(10000)
    });

    if (!res.ok) {
      return { ok: false, error: `PayU verify_payment HTTP ${res.status}` };
    }

    const data = await res.json();
    const details = data?.transaction_details?.[txnid];
    if (!details) {
      return { ok: false, error: 'PayU verify_payment returned no transaction details', raw: data };
    }

    return {
      ok: true,
      status: String(details.status || '').trim().toLowerCase(),
      amount: parseFloat(details.amt ?? details.amount ?? details.transaction_amount),
      mihpayid: details.mihpayid || null,
      raw: details
    };
  } catch (err) {
    return { ok: false, error: `PayU verify_payment failed: ${err.message}` };
  }
};
