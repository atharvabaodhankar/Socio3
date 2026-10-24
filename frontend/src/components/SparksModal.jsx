import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { initiatePayuPayment, simulatePayuSuccess } from '../services/sparksService';

const SPARK_PACKS = [
  {
    id: 'starter',
    sparks: 100,
    priceInr: 49,
    bonus: 0,
    label: 'Starter Pack',
    popular: false,
    icon: '⚡'
  },
  {
    id: 'popular',
    sparks: 500,
    priceInr: 199,
    bonus: 50,
    label: 'Popular Pack',
    popular: true,
    badge: 'POPULAR',
    icon: '🔥'
  },
  {
    id: 'creator',
    sparks: 1500,
    priceInr: 499,
    bonus: 200,
    label: 'Best Value',
    popular: false,
    badge: 'BEST VALUE',
    icon: '🌟'
  },
  {
    id: 'vip',
    sparks: 3500,
    priceInr: 999,
    bonus: 500,
    label: 'VIP Patron',
    popular: false,
    badge: 'MAX VALUE',
    icon: '👑'
  }
];

const SparksModal = ({ isOpen, onClose, userAddress, currentSparks = 0, onSparksUpdated }) => {
  const [selectedPack, setSelectedPack] = useState(SPARK_PACKS[1]); // default to Popular
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handlePayUPayment = async () => {
    if (!userAddress) {
      setError('Please connect your account first');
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
        throw new Error('Invalid response from payment gateway');
      }

      // Dynamically create and submit a form targeting PayU actionUrl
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
      setError(err.message || 'Payment initiation failed. Please try again.');
      setLoading(false);
    }
  };

  const handleSandboxSimulate = async () => {
    if (!userAddress) {
      setError('Please connect your account first');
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

      setSuccessMsg(`⚡ +${totalSparks} Sparks credited instantly to your account!`);
      if (onSparksUpdated) {
        onSparksUpdated(res.newBalance);
      }
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 2000);
    } catch (err) {
      setError(err.message || 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-lg bg-zinc-950 border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow Accent */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-32 bg-amber-500/15 blur-3xl pointer-events-none rounded-full" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-xl shadow-[0_0_15px_rgba(245,158,11,0.3)]">
              ⚡
            </div>
            <div>
              <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                Buy Sparks
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Instant UPI
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Support creators with 0 gas fees &amp; instant reactions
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

        {/* Current Balance Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white/5 border border-white/5 mb-5 text-sm">
          <span className="text-zinc-400">Current Balance</span>
          <span className="font-bold text-amber-400 flex items-center gap-1">
            ⚡ {currentSparks.toLocaleString()} Sparks
          </span>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2 font-medium">
            <span>✓</span> {successMsg}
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
                className={`relative flex flex-col p-4 rounded-2xl text-left transition-all duration-200 border ${
                  isSelected
                    ? 'bg-amber-500/10 border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                    : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/20'
                }`}
              >
                {pack.badge && (
                  <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-amber-500 text-black shadow-md">
                    {pack.badge}
                  </span>
                )}

                <div className="text-2xl mb-1">{pack.icon}</div>
                <div className="text-lg font-bold text-white tracking-tight flex items-baseline gap-1">
                  ⚡ {total.toLocaleString()}
                  {pack.bonus > 0 && (
                    <span className="text-[10px] text-amber-400 font-normal">
                      (+{pack.bonus})
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-400 mb-2">{pack.label}</div>
                <div className="mt-auto pt-2 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-white">
                  <span>₹{pack.priceInr}</span>
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                    isSelected ? 'border-amber-400 bg-amber-400 text-black text-[9px]' : 'border-zinc-600'
                  }`}>
                    {isSelected && '✓'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Summary & Pay Action */}
        <div className="space-y-3">
          <button
            onClick={handlePayUPayment}
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-bold text-sm tracking-wide transition-all shadow-[0_0_25px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>Redirecting to PayU UPI...</span>
              </>
            ) : (
              <>
                <span>Pay ₹{selectedPack.priceInr} with UPI</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-black/15 font-semibold">
                  PayU
                </span>
              </>
            )}
          </button>

          {/* Sandbox Direct Credit Button for instant local dev testing */}
          <button
            onClick={handleSandboxSimulate}
            disabled={loading}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-xs border border-white/5 transition-colors flex items-center justify-center gap-1.5"
          >
            <span>⚡ Test Sandbox: Instant Free Credit</span>
          </button>
        </div>

        {/* Secure Footer Info */}
        <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-500">
          <span className="flex items-center gap-1">
            🔒 256-Bit SSL Encrypted
          </span>
          <span className="flex items-center gap-1">
            ⚡ Powered by PayU Payments
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SparksModal;
