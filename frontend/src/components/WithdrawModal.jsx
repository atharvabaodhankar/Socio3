import React, { useState } from 'react';
import {
  Check,
  Loader2,
  Copy,
  AlertCircle
} from 'lucide-react';
import Modal from './Modal';
import SparksAmount from './SparksAmount';
import { requestWithdrawalToUpi } from '../services/sparksService';
import { formatInr, sparksToInr } from '../utils/sparks';

const WithdrawModal = ({
  isOpen,
  onClose,
  userAddress,
  currentSparks = 0,
  userName = '',
  onWithdrawSuccess
}) => {
  const [sparksAmount, setSparksAmount] = useState('100');
  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [copiedUtr, setCopiedUtr] = useState(false);

  if (!isOpen) return null;

  const parsedAmount = parseInt(sparksAmount, 10) || 0;
  const inrValue = formatInr(sparksToInr(parsedAmount));
  const maxSparks = currentSparks;

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');

    if (parsedAmount < 100) {
      setError('Minimum withdrawal is 100 Sparks (₹50)');
      return;
    }
    if (parsedAmount > maxSparks) {
      setError(`Insufficient balance. Maximum available is ${maxSparks} Sparks`);
      return;
    }
    const cleanUpi = upiId.trim();
    if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
      setError('Please enter a valid UPI ID (e.g. username@okhdfcbank or phone@paytm)');
      return;
    }

    try {
      setLoading(true);
      const res = await requestWithdrawalToUpi({
        userAddress,
        sparksAmount: parsedAmount,
        upiId: cleanUpi,
        userName
      });

      setSuccessData(res);
      if (onWithdrawSuccess) {
        onWithdrawSuccess(res.remainingBalance);
      }
    } catch (err) {
      setError(err.message || 'Withdrawal request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUtr = async () => {
    if (successData?.utr) {
      await navigator.clipboard.writeText(successData.utr);
      setCopiedUtr(true);
      setTimeout(() => setCopiedUtr(false), 2000);
    }
  };

  const handleClose = () => {
    if (!loading) onClose();
  };

  const inputClass = 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all';
  const primaryButtonClass = 'w-full bg-white hover:bg-white/90 text-black font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      dismissible={!loading}
      type={successData ? 'success' : 'default'}
      title={successData ? 'Payout Sent' : 'Creator Payout'}
      subtitle={successData ? null : 'Cash out to your bank account via UPI'}
    >
      {successData ? (
        /* Payout Success */
        <div className="flex flex-col items-center text-center">
          <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
            <div className="absolute inset-0 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-full animate-pulse"></div>
            <Check className="w-10 h-10 text-emerald-400 relative z-10" strokeWidth={3} />
          </div>

          <p className="text-lg text-white mb-6 leading-relaxed font-medium">
            {successData.status === 'completed'
              ? `${formatInr(successData.inrAmount)} sent to your bank account`
              : `${formatInr(successData.inrAmount)} payout is processing`}
          </p>
          {successData.status !== 'completed' && (
            <p className="text-sm text-white/60 -mt-4 mb-6">
              {successData.message || 'Your bank will confirm the transfer shortly. You can track it in your wallet history.'}
            </p>
          )}

          {/* Receipt */}
          <div className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-left mb-6">
            <div className="flex items-center justify-between gap-3 py-2">
              <span className="text-white/60 text-sm">UPI ID</span>
              <span className="text-white font-medium truncate">{successData.upiId}</span>
            </div>
            {successData.utr && (
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-white/60 text-sm">Bank ref (UTR)</span>
                <button
                  type="button"
                  onClick={handleCopyUtr}
                  className="inline-flex items-center gap-1.5 text-white/80 hover:text-white font-mono text-sm cursor-pointer"
                  title="Copy UTR"
                >
                  <span>{successData.utr}</span>
                  {copiedUtr ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-white/40" />
                  )}
                </button>
              </div>
            )}
            <div className="flex items-center justify-between py-2">
              <span className="text-white/60 text-sm">Sparks redeemed</span>
              <SparksAmount value={parsedAmount} className="text-white font-medium" />
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-white/60 text-sm">Method</span>
              <span className="text-white font-medium">UPI (PayU Payouts)</span>
            </div>
            <div className="flex items-center justify-between pt-3 mt-1 border-t border-white/10">
              <span className="text-white font-medium">Net amount</span>
              <span className="text-white font-semibold">{formatInr(successData.inrAmount)}</span>
            </div>
          </div>

          <button onClick={onClose} className={primaryButtonClass}>
            Done
          </button>
        </div>
      ) : (
        /* Withdrawal Form */
        <form onSubmit={handleWithdraw} className="space-y-5">
          {/* Balance */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
            <span className="text-sm text-white/60">Available to cash out</span>
            <span className="text-right">
              <SparksAmount value={currentSparks} className="text-white font-semibold" />
              <span className="block text-sm text-white/40">≈ {formatInr(sparksToInr(currentSparks))}</span>
            </span>
          </div>

          {currentSparks < 100 && (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-white/80 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-white/60" />
              <span>Minimum cash out is 100 Sparks (₹50).</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Sparks Amount */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="withdraw-sparks" className="text-sm font-medium text-white/60">Sparks to convert</label>
              <span className="text-xs text-white/40">100 Sparks = ₹50</span>
            </div>
            <div className="relative">
              <input
                id="withdraw-sparks"
                type="number"
                min="100"
                max={maxSparks}
                value={sparksAmount}
                onChange={(e) => setSparksAmount(e.target.value)}
                placeholder="100"
                className={`${inputClass} font-semibold pr-24`}
                required
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-white/60 pointer-events-none">
                = {inrValue}
              </div>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-4 gap-2 mt-2">
              {[100, 250, 500, maxSparks].filter((v, i, a) => a.indexOf(v) === i && v > 0).map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSparksAmount(String(amt))}
                  className={`py-2 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                    String(amt) === sparksAmount
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {amt === maxSparks ? 'Max' : amt}
                </button>
              ))}
            </div>
          </div>

          {/* UPI ID */}
          <div>
            <label htmlFor="withdraw-upi" className="block text-sm font-medium text-white/60 mb-2">
              Your UPI ID
            </label>
            <input
              id="withdraw-upi"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="name@okhdfcbank or phone@paytm"
              className={inputClass}
              required
            />
            <p className="text-xs text-white/40 mt-2">
              Works with Google Pay, PhonePe, Paytm, BHIM or any bank UPI
            </p>
          </div>

          {/* Breakdown */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between py-1.5">
              <span className="text-white/60 text-sm">Gross value</span>
              <span className="text-white font-medium">{inrValue}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-white/60 text-sm">Payout fee</span>
              <span className="text-white font-medium">₹0</span>
            </div>
            <div className="flex items-center justify-between pt-3 mt-1.5 border-t border-white/10">
              <span className="text-white font-medium">You receive</span>
              <span className="text-white font-semibold">{inrValue}</span>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || parsedAmount < 100 || parsedAmount > maxSparks || currentSparks < 100}
            className={primaryButtonClass}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending to UPI...</span>
              </>
            ) : currentSparks < 100 ? (
              <span>Minimum 100 Sparks required</span>
            ) : (
              <span>Transfer {inrValue} to UPI</span>
            )}
          </button>
        </form>
      )}
    </Modal>
  );
};

export default WithdrawModal;
