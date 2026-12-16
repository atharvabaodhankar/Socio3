import React, { useState } from 'react';
import {
  ShieldCheck,
  Check,
  Loader2,
  ArrowRight,
  TestTube2,
  AlertCircle
} from 'lucide-react';
import Modal from './Modal';
import SparksAmount from './SparksAmount';
import { initiatePayuPayment, simulatePayuSuccess } from '../services/sparksService';
import { formatInr } from '../utils/sparks';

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
        packId: selectedPack.id,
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
        packId: selectedPack.id,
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

  const handleClose = () => {
    if (!loading) onClose();
  };

  const selectedTotal = selectedPack.sparks + selectedPack.bonus;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      dismissible={!loading}
      title="Get Sparks"
      subtitle="Instant tipping credits with zero gas fees"
    >
      <div className="space-y-5">
        {/* Current Balance */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
          <span className="text-sm text-white/60">Your balance</span>
          <SparksAmount value={currentSparks} className="text-white font-semibold" />
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Packs */}
        <div className="space-y-2" role="radiogroup" aria-label="Sparks packs">
          {SPARK_PACKS.map((pack) => {
            const isSelected = selectedPack.id === pack.id;
            const total = pack.sparks + pack.bonus;
            return (
              <button
                key={pack.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedPack(pack)}
                className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white/10 border-white/30'
                    : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected ? 'border-white bg-white text-black' : 'border-white/30'
                  }`}>
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white">
                        {total.toLocaleString()} Sparks
                      </span>
                      {pack.badge && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/80 border border-white/10">
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-white/60 mt-0.5">
                      {pack.bonus > 0 ? `Includes +${pack.bonus} bonus` : `${pack.label} pack`}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-semibold text-white">{formatInr(pack.priceInr)}</div>
                  <div className="text-xs text-white/40">{pack.perSpark} / Spark</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Primary CTA */}
        <button
          onClick={handlePayUPayment}
          disabled={loading}
          className="w-full bg-white hover:bg-white/90 text-black font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Redirecting to PayU...</span>
            </>
          ) : (
            <>
              <span>Pay {formatInr(selectedPack.priceInr)} with UPI</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Developer test credit */}
        <div className="text-center">
          <button
            onClick={handleSandboxSimulate}
            disabled={loading}
            className="text-xs text-white/40 hover:text-white/70 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <TestTube2 className="w-3.5 h-3.5" />
            <span>Developer test: credit {selectedTotal.toLocaleString()} Sparks instantly</span>
          </button>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-white/40">
          <ShieldCheck className="w-4 h-4" />
          <span>Payments processed securely by PayU</span>
        </div>
      </div>
    </Modal>
  );
};

export default SparksModal;
