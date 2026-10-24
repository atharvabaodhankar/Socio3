import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { requestWithdrawalToUpi } from '../services/sparksService';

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

  if (!isOpen) return null;

  const parsedAmount = parseInt(sparksAmount, 10) || 0;
  const inrValue = (parsedAmount * 0.50).toFixed(2);
  const maxSparks = currentSparks;

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');

    if (parsedAmount < 100) {
      setError('Minimum withdrawal is ⚡ 100 Sparks (₹50)');
      return;
    }
    if (parsedAmount > maxSparks) {
      setError(`Insufficient balance. Maximum available is ⚡ ${maxSparks}`);
      return;
    }
    const cleanUpi = upiId.trim();
    if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
      setError('Please enter a valid UPI ID (e.g. username@okhdfcbank)');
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

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-md bg-zinc-950 border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow Accent */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-28 bg-emerald-500/15 blur-3xl pointer-events-none rounded-full" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10 mb-5 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-xl shadow-[0_0_15px_rgba(16,185,129,0.3)]">
              💸
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                Withdraw to UPI
              </h3>
              <p className="text-xs text-zinc-400">
                Instant creator payout directly to your bank account
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>

        {successData ? (
          /* Success Screen */
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto text-3xl shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              ✓
            </div>
            <div>
              <h4 className="text-xl font-bold text-white mb-1">
                Withdrawal Initiated!
              </h4>
              <p className="text-sm text-zinc-400">
                ₹{successData.inrAmount} will be transferred to your UPI ID
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-left text-xs space-y-2 font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-500">Ticket ID:</span>
                <span className="text-white">{successData.withdrawId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Destination:</span>
                <span className="text-emerald-400">{successData.upiId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Sparks Deducted:</span>
                <span className="text-amber-400">⚡ {parsedAmount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Payout Amount:</span>
                <span className="text-white font-bold">₹{successData.inrAmount}</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-white text-black font-bold text-sm hover:bg-white/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          /* Input Form */
          <form onSubmit={handleWithdraw} className="space-y-4">
            {/* Balance Card */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/5 border border-white/5 text-sm">
              <span className="text-zinc-400">Available Balance</span>
              <span className="font-bold text-white flex items-center gap-1.5">
                <span className="text-amber-400">⚡ {currentSparks.toLocaleString()}</span>
                <span className="text-xs text-zinc-500 font-normal">
                  (≈ ₹{(currentSparks * 0.5).toFixed(2)})
                </span>
              </span>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                {error}
              </div>
            )}

            {/* Sparks Amount Input */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-zinc-400 mb-1.5">
                <span>Sparks to Cashout</span>
                <span>Rate: 100 Sparks = ₹50</span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="100"
                  max={maxSparks}
                  value={sparksAmount}
                  onChange={(e) => setSparksAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white font-bold text-base focus:outline-none focus:border-emerald-500/50 pl-10"
                />
                <span className="absolute left-3.5 top-3.5 text-amber-400">⚡</span>
                <div className="absolute right-3.5 top-3 text-xs font-bold text-emerald-400">
                  = ₹{inrValue}
                </div>
              </div>

              {/* Quick Select Buttons */}
              <div className="flex gap-2 mt-2">
                {[100, 250, 500, maxSparks].filter((v, i, a) => a.indexOf(v) === i && v > 0).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSparksAmount(String(amt))}
                    className="flex-1 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-[11px] font-semibold text-zinc-300 transition-colors"
                  >
                    {amt === maxSparks ? 'MAX' : `⚡${amt}`}
                  </button>
                ))}
              </div>
            </div>

            {/* UPI ID Input */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Your UPI ID (VPA)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. yourname@okhdfcbank"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50 pl-10"
                  required
                />
                <span className="absolute left-3.5 top-3.5 text-zinc-500 text-sm">@</span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                Works with Google Pay, PhonePe, Paytm, or BHIM UPI
              </p>
            </div>

            {/* Fee Breakdown */}
            <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 text-xs space-y-1.5 text-zinc-400">
              <div className="flex justify-between">
                <span>Gross Value:</span>
                <span className="text-white font-medium">₹{inrValue}</span>
              </div>
              <div className="flex justify-between">
                <span>Platform Payout Fee:</span>
                <span className="text-emerald-400 font-medium">₹0.00 (Zero Fee)</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-white/5 font-semibold text-white">
                <span>You will receive:</span>
                <span className="text-emerald-400">₹{inrValue}</span>
              </div>
            </div>

            {/* Submit Action */}
            <button
              type="submit"
              disabled={loading || parsedAmount < 100 || parsedAmount > maxSparks}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-bold text-sm tracking-wide transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>Processing Payout...</span>
                </>
              ) : (
                <span>Request ₹{inrValue} UPI Payout</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default WithdrawModal;
