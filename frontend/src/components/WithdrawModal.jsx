import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowDownToLine, 
  Building2, 
  CreditCard, 
  AlertCircle, 
  Check, 
  X, 
  Loader2, 
  Zap,
  ShieldCheck
} from 'lucide-react';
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
      setError('Minimum withdrawal is 100 Sparks (₹50)');
      return;
    }
    if (parsedAmount > maxSparks) {
      setError(`Insufficient balance. Maximum available is ${maxSparks} Sparks`);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div 
        className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-zinc-800 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ArrowDownToLine className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Withdraw to Bank (UPI)
              </h3>
              <p className="text-xs text-zinc-400">
                Direct creator payout to your Indian bank account
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {successData ? (
          /* Payout Receipt Confirmation Screen */
          <div className="text-center py-3 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto">
              <Check className="w-7 h-7" strokeWidth={2.5} />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white tracking-tight">
                Withdrawal Ticket Created
              </h4>
              <p className="text-xs text-zinc-400 mt-1">
                ₹{successData.inrAmount} will be transferred to your UPI ID
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-left text-xs space-y-2.5 font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-500">Ticket Ref</span>
                <span className="text-zinc-200">{successData.withdrawId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Destination VPA</span>
                <span className="text-emerald-400 font-semibold">{successData.upiId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Sparks Deducted</span>
                <span className="text-amber-400 font-bold">{parsedAmount} Sparks</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-zinc-800">
                <span className="text-zinc-500">Payout Amount</span>
                <span className="text-white font-bold">₹{successData.inrAmount} INR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Status</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] uppercase font-bold border border-amber-500/20">
                  Pending Payout
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          /* Withdrawal Input Form */
          <form onSubmit={handleWithdraw} className="space-y-4">
            {/* Balance Overview Card */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-xs">
              <span className="text-zinc-400 font-medium">Available Balance</span>
              <span className="font-bold text-white flex items-center gap-1.5 font-mono">
                <span className="text-amber-400">{currentSparks.toLocaleString()} Sparks</span>
                <span className="text-zinc-500 font-normal">
                  (≈ ₹{(currentSparks * 0.5).toFixed(2)})
                </span>
              </span>
            </div>

            {currentSparks < 100 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Minimum withdrawal threshold is 100 Sparks (₹50). Earn more Sparks through fan tips to cash out.</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Sparks Amount Input */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-zinc-400 mb-1.5">
                <span>Sparks to Cashout</span>
                <span className="text-[11px] text-zinc-500 font-normal">Rate: 100 Sparks = ₹50</span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="100"
                  max={maxSparks}
                  value={sparksAmount}
                  onChange={(e) => setSparksAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white font-mono font-bold text-sm focus:outline-none focus:border-emerald-500/60 pr-24"
                  required
                />
                <div className="absolute right-3.5 top-2.5 text-xs font-bold text-emerald-400 font-mono">
                  = ₹{inrValue} INR
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {[100, 250, 500, maxSparks].filter((v, i, a) => a.indexOf(v) === i && v > 0).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSparksAmount(String(amt))}
                    className="py-1.5 rounded-lg bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-300 transition-colors cursor-pointer"
                  >
                    {amt === maxSparks ? 'MAX' : amt}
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
                  placeholder="name@oksbi or phone@paytm"
                  className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-500/60 font-mono"
                  required
                />
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                Supports Google Pay, PhonePe, Paytm, or BHIM UPI
              </p>
            </div>

            {/* Transparent Financial Breakdown */}
            <div className="p-3 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 text-xs space-y-1.5 text-zinc-400">
              <div className="flex justify-between">
                <span>Gross Value</span>
                <span className="text-white font-mono font-medium">₹{inrValue}</span>
              </div>
              <div className="flex justify-between">
                <span>Platform Payout Fee</span>
                <span className="text-emerald-400 font-medium">₹0.00 (Zero Fee)</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-zinc-800/80 font-semibold text-white">
                <span>Net Transfer Amount</span>
                <span className="text-emerald-400 font-mono">₹{inrValue} INR</span>
              </div>
            </div>

            {/* Submit Payout Request */}
            <button
              type="submit"
              disabled={loading || parsedAmount < 100 || parsedAmount > maxSparks || currentSparks < 100}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs tracking-wide transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Payout Request...</span>
                </>
              ) : currentSparks < 100 ? (
                <span>Minimum 100 Sparks Required</span>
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
