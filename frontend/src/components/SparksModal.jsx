import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Zap, 
  Sparkles, 
  ShieldCheck, 
  CreditCard, 
  Check, 
  X, 
  Loader2, 
  ArrowRight,
  TestTube2
} from 'lucide-react';
import { initiatePayuPayment, simulatePayuSuccess } from '../services/sparksService';

const SPARK_PACKS = [
  {
    id: 'starter',
    sparks: 100,
    priceInr: 49,
    bonus: 0,
    label: 'Starter Pack',
    perSpark: '₹0.49',
    badge: null
  },
  {
    id: 'popular',
    sparks: 500,
    priceInr: 199,
    bonus: 50,
    label: 'Popular Pack',
    perSpark: '₹0.36',
    badge: 'Popular'
  },
  {
    id: 'creator',
    sparks: 1500,
    priceInr: 499,
    bonus: 200,
    label: 'Creator Value',
    perSpark: '₹0.29',
    badge: 'Best Value'
  },
  {
    id: 'patron',
    sparks: 3500,
    priceInr: 999,
    bonus: 500,
    label: 'Patron Pro',
    perSpark: '₹0.25',
    badge: 'Max Tier'
  }
];

const SparksModal = ({ isOpen, onClose, userAddress, currentSparks = 0, onSparksUpdated }) => {
  const [selectedPack, setSelectedPack] = useState(SPARK_PACKS[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handlePayUPayment = async () => {
    if (!userAddress) {
      setError('Please connect your Web3 account first');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      const totalSparks = selectedPack.sparks + selectedPack.bonus;
      const res = await initiatePayuPayment({
        userAddress,
        sparksCount: totalSparks,
        inrAmount: selectedPack.priceInr,
        firstname: 'Socio3 User',
        email: 'user@socio3.app'
      });

      if (!res.success || !res.params) {
        throw new Error('Payment gateway error. Please try again.');
      }

      // Create and submit standard form to PayU checkout
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = res.actionUrl;
      form.style.display = 'none';

      for (const [key, value] of Object.entries(res.params)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
      }

      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      console.error('[SparksModal] Payment initiation error:', err);
      setError(err.message || 'Payment initiation failed. Please check network connection.');
      setLoading(false);
    }
  };

  const handleSandboxSimulate = async () => {
    if (!userAddress) {
      setError('Please connect your Web3 account first');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      const totalSparks = selectedPack.sparks + selectedPack.bonus;
      const res = await simulatePayuSuccess({
        userAddress,
        sparksCount: totalSparks,
        inrAmount: selectedPack.priceInr
      });

      setSuccessMsg(`Credited ${totalSparks} Sparks to your account (Sandbox Simulation)`);
      if (onSparksUpdated) {
        onSparksUpdated(res.newBalance);
      }
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1800);
    } catch (err) {
      setError(err.message || 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div 
        className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">Buy Sparks</h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                  Instant UPI
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                In-app micro-tipping credits with 0 gas fees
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

        {/* Balance Status */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 mb-5 text-xs">
          <span className="text-zinc-400 font-medium">Current Balance</span>
          <span className="font-mono font-bold text-amber-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            <span>{currentSparks.toLocaleString()} Sparks</span>
          </span>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2 font-medium">
            <Check className="w-4 h-4" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Pack Selection Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {SPARK_PACKS.map((pack) => {
            const isSelected = selectedPack.id === pack.id;
            const total = pack.sparks + pack.bonus;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPack(pack)}
                className={`relative flex flex-col p-4 rounded-2xl text-left transition-all border cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-900 border-amber-500/80 shadow-md ring-1 ring-amber-500/50'
                    : 'bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                {pack.badge && (
                  <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-500 text-black">
                    {pack.badge}
                  </span>
                )}

                <div className="text-xs font-semibold text-zinc-400 mb-1">{pack.label}</div>
                <div className="text-xl font-bold text-white tracking-tight font-mono flex items-baseline gap-1.5">
                  <span>{total.toLocaleString()}</span>
                  <span className="text-xs font-normal text-amber-400">Sparks</span>
                </div>

                {pack.bonus > 0 ? (
                  <div className="text-[10px] text-amber-400/90 font-medium mt-0.5">
                    +{pack.bonus} Bonus Included
                  </div>
                ) : (
                  <div className="text-[10px] text-zinc-500 font-medium mt-0.5">
                    Standard Pack
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-white">
                  <span className="font-mono">₹{pack.priceInr}</span>
                  <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    isSelected ? 'border-amber-400 bg-amber-400 text-black' : 'border-zinc-700'
                  }`}>
                    {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Action Controls */}
        <div className="space-y-2.5">
          <button
            onClick={handlePayUPayment}
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs tracking-wide transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Redirecting to PayU UPI...</span>
              </>
            ) : (
              <>
                <span>Pay ₹{selectedPack.priceInr} with UPI</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          {/* Sandbox direct simulator for local developer testing */}
          <button
            onClick={handleSandboxSimulate}
            disabled={loading}
            className="w-full py-2.5 px-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs border border-zinc-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <TestTube2 className="w-3.5 h-3.5 text-zinc-500" />
            <span>Sandbox Mode: Instant Test Credit ({selectedPack.sparks + selectedPack.bonus} Sparks)</span>
          </button>
        </div>

        {/* Footer Security Badges */}
        <div className="mt-4 pt-3 border-t border-zinc-900 flex items-center justify-between text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>256-Bit SSL Encrypted</span>
          </span>
          <span className="flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-zinc-400" />
            <span>PayU Payments Gateway</span>
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SparksModal;
