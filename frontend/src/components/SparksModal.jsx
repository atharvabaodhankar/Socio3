import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Zap, 
  ShieldCheck, 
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
    label: 'Starter',
    perSpark: '₹0.49',
    badge: null
  },
  {
    id: 'popular',
    sparks: 500,
    priceInr: 199,
    bonus: 50,
    label: 'Popular',
    perSpark: '₹0.36',
    badge: 'Most Popular'
  },
  {
    id: 'creator',
    sparks: 1500,
    priceInr: 499,
    bonus: 200,
    label: 'Creator',
    perSpark: '₹0.29',
    badge: 'Best Value'
  },
  {
    id: 'patron',
    sparks: 3500,
    priceInr: 999,
    bonus: 500,
    label: 'Pro Patron',
    perSpark: '₹0.25',
    badge: 'Top Tier'
  }
];

const SparksModal = ({ isOpen, onClose, userAddress, currentSparks = 0, onSparksUpdated }) => {
  const [selectedPack, setSelectedPack] = useState(SPARK_PACKS[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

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

      setSuccessMsg(`Credited ${totalSparks.toLocaleString()} Sparks to your balance`);
      if (onSparksUpdated) {
        onSparksUpdated(res.newBalance);
      }
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1500);
    } catch (err) {
      setError(err.message || 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  const selectedTotal = selectedPack.sparks + selectedPack.bonus;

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
              Get Sparks
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Instant off-chain tipping credits with zero gas fees
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Current Balance Bar */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] mb-4 text-xs">
          <span className="text-zinc-400 font-medium">Your Balance</span>
          <span className="font-semibold text-white flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>{currentSparks.toLocaleString()} Sparks</span>
          </span>
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="mb-3.5 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-3.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2 font-medium">
            <Check className="w-4 h-4" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Vertical Tiers List */}
        <div className="space-y-2 mb-5">
          {SPARK_PACKS.map((pack) => {
            const isSelected = selectedPack.id === pack.id;
            const total = pack.sparks + pack.bonus;
            return (
              <div
                key={pack.id}
                onClick={() => setSelectedPack(pack)}
                className={`group flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.08] border-white/30 text-white shadow-sm ring-1 ring-white/15'
                    : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04] hover:border-white/15 text-zinc-300'
                }`}
              >
                {/* Radio indicator + Sparks & Bonus */}
                <div className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                    isSelected ? 'border-white bg-white text-black' : 'border-zinc-700'
                  }`}>
                    {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-white">
                        {total.toLocaleString()} Sparks
                      </span>
                      {pack.badge && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20">
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {pack.bonus > 0 ? `Includes +${pack.bonus} bonus` : `${pack.label} Pack`}
                    </div>
                  </div>
                </div>

                {/* Pricing info */}
                <div className="text-right">
                  <div className="font-semibold text-sm text-white">₹{pack.priceInr}</div>
                  <div className="text-[10px] text-zinc-500 font-mono">{pack.perSpark}/spark</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Primary CTA */}
        <button
          onClick={handlePayUPayment}
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-xs tracking-wide transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99]"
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

        {/* Secondary Developer Simulation Helper */}
        <div className="mt-3 text-center">
          <button
            onClick={handleSandboxSimulate}
            disabled={loading}
            className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <TestTube2 className="w-3 h-3 text-zinc-500" />
            <span>Developer Test: Instant credit {selectedTotal.toLocaleString()} Sparks</span>
          </button>
        </div>

        {/* Footer Security Badges */}
        <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-center gap-3 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>PayU Payments • 256-Bit SSL • Instant UPI</span>
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SparksModal;
