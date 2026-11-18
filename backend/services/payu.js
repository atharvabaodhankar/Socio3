import crypto from 'crypto';

const PAYU_KEY = process.env.PAYU_MERCHANT_KEY || 'uSK2M2';
const PAYU_SALT = process.env.PAYU_MERCHANT_SALT || 'bcZZYm1jTZaVRMtWPf74DjjSOzUc3OTf';
const PAYU_BASE_URL = process.env.PAYU_BASE_URL || 'https://test.payu.in/_payment';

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
  const formattedAmount = parseFloat(amount).toFixed(2);
  const hashString = `${PAYU_KEY}|${txnid}|${formattedAmount}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|${udf3}|${udf4}|${udf5}||||||${PAYU_SALT}`;
  
  const hash = crypto.createHash('sha512').update(hashString).digest('hex');
  return { hash, formattedAmount, key: PAYU_KEY };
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
    key,
    hash: receivedHash,
    additionalCharges
  } = body;

  const formattedAmount = parseFloat(amount).toFixed(2);
  const salt = process.env.PAYU_MERCHANT_SALT || PAYU_SALT;
  const merchantKey = key || process.env.PAYU_MERCHANT_KEY || PAYU_KEY;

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
