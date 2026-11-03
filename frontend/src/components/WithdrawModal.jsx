import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowDownToLine, 
  Check, 
  X, 
  Loader2, 
  Zap,
  ShieldCheck,
  Copy,
  ExternalLink,
  AlertCircle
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
  const [copiedUtr, setCopiedUtr] = useState(false);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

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

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xl">
      <div 
        className="relative w-full max-w-[420px] bg-[#0c0c0e] border border-white/10 border-t-white/20 rounded-2xl p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/5 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Creator Payout
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Direct cash out to your Indian bank account via UPI
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {successData ? (
          /* Automated Payout Success Screen */
          <div className="py-2 space-y-4">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3">
                <Check className="w-6 h-6" strokeWidth={2.5} />
              </div>
              <h4 className="text-lg font-semibold text-white tracking-tight">
                Payout Transferred Successfully
              </h4>
              <p className="text-xs text-zinc-400 mt-0.5">
                ₹{successData.inrAmount} sent directly to your bank account
              </p>
            </div>

            {/* Receipt Card */}
            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Destination UPI</span>
                <span className="text-white font-medium">{successData.upiId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Bank Ref (UTR)</span>
                <button
                  type="button"
                  onClick={handleCopyUtr}
                  className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white font-mono text-[11px] cursor-pointer"
                >
                  <span>{successData.utr}</span>
                  {copiedUtr ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 text-zinc-500" />
                  )}
                </button>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Sparks Redeemed</span>
                <span className="text-zinc-300 font-medium">{parsedAmount} Sparks</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Disbursal Method</span>
                <span className="text-zinc-300">Instant UPI (PayU Payouts)</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-white/5">
                <span className="text-zinc-400 font-medium">Net Amount</span>
                <span className="text-emerald-400 font-bold text-sm">₹{successData.inrAmount} INR</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Transfer Status</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Completed</span>
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-xs transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          /* Withdrawal Input Form */
          <form onSubmit={handleWithdraw} className="space-y-4">
            {/* Balance Overview */}
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs">
              <span className="text-zinc-400 font-medium">Available to Cash Out</span>
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>{currentSparks.toLocaleString()} Sparks (₹{(currentSparks * 0.5).toFixed(2)})</span>
              </span>
            </div>

            {currentSparks < 100 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Minimum cash out is 100 Sparks (₹50).</span>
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
              <div className="flex justify-between text-xs text-zinc-400 mb-1.5 font-medium">
                <span>Sparks to Convert</span>
                <span className="text-[11px] text-zinc-500">100 Sparks = ₹50</span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="100"
                  max={maxSparks}
                  value={sparksAmount}
                  onChange={(e) => setSparksAmount(e.target.value)}
                  placeholder="100"
                  className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5 text-white font-semibold text-sm focus:outline-none focus:border-white/30 pr-24 transition-colors"
                  required
                />
                <div className="absolute right-3.5 top-2.5 text-xs font-semibold text-emerald-400">
                  = ₹{inrValue}
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {[100, 250, 500, maxSparks].filter((v, i, a) => a.indexOf(v) === i && v > 0).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSparksAmount(String(amt))}
                    className="py-1.5 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {amt === maxSparks ? 'Max' : `${amt}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Destination UPI ID */}
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Your UPI ID (VPA)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@okhdfcbank or phone@paytm"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-white/30 transition-colors"
                required
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Supports Google Pay, PhonePe, Paytm, BHIM, or any bank UPI
              </p>
            </div>

            {/* Financial Breakdown */}
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs space-y-1.5 text-zinc-400">
              <div className="flex justify-between">
                <span>Gross Value</span>
                <span className="text-white font-medium">₹{inrValue}</span>
              </div>
              <div className="flex justify-between">
                <span>Platform Payout Fee</span>
                <span className="text-emerald-400 font-medium">₹0.00 (Zero Fee)</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-white/5 font-semibold text-white">
                <span>Net Transfer Amount</span>
                <span className="text-emerald-400 font-bold">₹{inrValue} INR</span>
              </div>
            </div>

            {/* Submit Transfer Button */}
            <button
              type="submit"
              disabled={loading || parsedAmount < 100 || parsedAmount > maxSparks || currentSparks < 100}
              className="w-full py-3 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-xs tracking-wide transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing instant UPI transfer...</span>
                </>
              ) : currentSparks < 100 ? (
                <span>Minimum 100 Sparks Required</span>
              ) : (
                <span>Transfer ₹{inrValue} to UPI</span>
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
