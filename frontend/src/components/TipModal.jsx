import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Coins, 
  Check, 
  AlertCircle, 
  ArrowRight,
  Plus,
  Loader2
} from 'lucide-react';
import { useWeb3 } from '../context/Web3Context';
import { ethers } from 'ethers';
import { saveTipMessage } from '../services/tipService';
import { getUserProfile, getDisplayName } from '../services/profileService';
import { fetchSparksBalance, tipWithSparks, subscribeToSparks } from '../services/sparksService';
import Modal from './Modal';
import SparksModal from './SparksModal';
import SparksAmount, { SparksIcon } from './SparksAmount';
import { formatInr, sparksToInr } from '../utils/sparks';

const PREDEFINED_SPARKS = [
  { value: '10', inr: '5' },
  { value: '25', inr: '12.5' },
  { value: '50', inr: '25' },
  { value: '100', inr: '50' },
  { value: '250', inr: '125' },
  { value: '500', inr: '250' },
];

const PREDEFINED_POL = ['0.005', '0.01', '0.05', '0.1', '0.5'];

const TipModal = ({ 
  isOpen, 
  onClose, 
  recipientAddress, 
  recipientName, 
  postId = null,
  initialAmount = null,
  defaultMode = 'sparks'
}) => {
  const navigate = useNavigate();
  const {
    account,
    provider,
    signer,
    isConnected,
    smartAccountClient,
    privyUserAddress,
    isSmartAccountUser,
  } = useWeb3();

  // Mode: 'sparks' | 'pol'
  const [tipMode, setTipMode] = useState(defaultMode || 'sparks');

  // Sparks state
  const [sparkAmount, setSparkAmount] = useState(initialAmount ? String(initialAmount) : '25');
  const [sparksData, setSparksData] = useState({ balance: 0, totalEarned: 0, totalSpent: 0 });
  const [isSparksModalOpen, setIsSparksModalOpen] = useState(false);

  // POL state
  const [amount, setAmount] = useState('');
  const [balance, setBalance] = useState('0');
  const [eoaBalance, setEoaBalance] = useState('0');

  // Common state
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successDetails, setSuccessDetails] = useState(null);
  const [error, setError] = useState('');

  // Update initial amount & mode if passed
  useEffect(() => {
    if (initialAmount) {
      setSparkAmount(String(initialAmount));
    }
  }, [initialAmount]);

  useEffect(() => {
    if (isOpen && defaultMode) {
      setTipMode(defaultMode);
    }
  }, [isOpen, defaultMode]);

  // Load balances and subscribe
  useEffect(() => {
    if (isOpen && account) {
      loadBalances();
      const unsub = subscribeToSparks(account, (data) => {
        setSparksData(data);
      });
      return () => unsub();
    }
  }, [isOpen, account, provider, isConnected]);

  const loadBalances = async () => {
    try {
      if (account) {
        const sData = await fetchSparksBalance(account);
        setSparksData(sData);
      }

      if (isConnected && provider && account) {
        const bal = await provider.getBalance(account);
        setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));

        if (isSmartAccountUser && privyUserAddress) {
          const eoaBal = await provider.getBalance(privyUserAddress);
          setEoaBalance(parseFloat(ethers.formatEther(eoaBal)).toFixed(4));
        }
      }
    } catch (err) {
      console.warn('Error loading balances:', err);
    }
  };

  // Sparks tip handler
  const handleSparksTip = async () => {
    if (!recipientAddress || !account) return;

    const tipCount = parseInt(sparkAmount, 10);
    if (!tipCount || tipCount <= 0) {
      setError('Please select or enter a valid number of Sparks.');
      return;
    }

    if (sparksData.balance < tipCount) {
      setError(`Insufficient Sparks. You have ${sparksData.balance} Sparks, but need ${tipCount} Sparks.`);
      return;
    }

    try {
      setLoading(true);
      setError('');

      let senderDisplayName = account;
      try {
        const senderProfile = await getUserProfile(provider, account);
        if (senderProfile?.exists) {
          senderDisplayName = getDisplayName(senderProfile, account);
        }
      } catch (_) {}

      const res = await tipWithSparks({
        fromAddress: account,
        toAddress: recipientAddress,
        amount: tipCount,
        postId,
        message: message.trim(),
        fromName: senderDisplayName,
        toName: recipientName || 'Creator'
      });

      setSparksData(prev => ({ ...prev, balance: Math.max(0, prev.balance - tipCount) }));
      setSuccessDetails({
        amount: `${tipCount} Sparks`,
        fiat: formatInr(sparksToInr(tipCount)),
        recipient: recipientName || recipientAddress.substring(0, 8),
        mode: 'Sparks',
        txId: res.txId
      });
      setSuccess(true);

      setTimeout(() => {
        handleClose();
      }, 2200);
    } catch (err) {
      console.error('[TipModal] Sparks tip error:', err);
      setError(err.message || 'Failed to send Sparks tip');
    } finally {
      setLoading(false);
    }
  };

  // POL tip handler
  const handlePolTip = async () => {
    if (!amount || !recipientAddress) return;

    const amountNum = parseFloat(amount);
    if (amountNum <= 0) {
      setError('Please enter a valid POL amount');
      return;
    }

    const spendableBalance = parseFloat(balance);
    if (amountNum > spendableBalance) {
      setError('Insufficient POL balance in your Smart Account');
      return;
    }

    try {
      setLoading(true);
      setError('');

      let txHash;

      if (smartAccountClient) {
        const { parseEther } = await import('viem');
        const { waitForTransactionReceipt } = await import('viem/actions');
        const { createPublicClient, http } = await import('viem');
        const { polygonAmoy } = await import('viem/chains');

        const rpcUrl = import.meta.env.VITE_RPC_URL || 'https://rpc-amoy.polygon.technology';
        const localPublicClient = createPublicClient({ chain: polygonAmoy, transport: http(rpcUrl) });

        const hash = await smartAccountClient.sendTransaction({
          to: recipientAddress,
          value: parseEther(amount.toString()),
        });

        await waitForTransactionReceipt(localPublicClient, { hash, timeout: 120_000 });
        txHash = hash;
      } else {
        if (!signer) throw new Error('No signer available');
        const tx = await signer.sendTransaction({
          to: recipientAddress,
          value: ethers.parseEther(amount),
        });
        const receipt = await tx.wait();
        txHash = receipt.hash;
      }

      try {
        let senderName = account;
        try {
          const senderProfile = await getUserProfile(provider, account);
          if (senderProfile?.exists) {
            senderName = getDisplayName(senderProfile, account);
          }
        } catch (_) {}

        // Field names must match saveTipMessage (fromAddress, toAddress, ...);
        // with the old names it threw and the tip never reached the inbox.
        await saveTipMessage({
          fromAddress: account,
          fromName: senderName,
          toAddress: recipientAddress,
          toName: recipientName || 'Creator',
          amount,
          message: message.trim(),
          transactionHash: txHash,
          postId: postId ? String(postId) : null,
        });
      } catch (saveErr) {
        console.warn('Tip notification save error:', saveErr);
      }

      setSuccessDetails({
        amount: `${amount} POL`,
        recipient: recipientName || recipientAddress.substring(0, 8),
        mode: 'POL On-Chain',
        txId: txHash
      });
      setSuccess(true);
      loadBalances();

      setTimeout(() => {
        handleClose();
      }, 2200);
    } catch (err) {
      console.error('[TipModal] POL tip error:', err);
      setError(err.message || 'Failed to process on-chain POL tip');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
      setAmount('');
      setSparkAmount('25');
      setMessage('');
      setError('');
      setSuccess(false);
      setSuccessDetails(null);
    }
  };

  if (!isOpen) return null;

  const currentSparkInt = parseInt(sparkAmount, 10) || 0;
  const hasEnoughSparks = sparksData.balance >= currentSparkInt && currentSparkInt > 0;
  const currentSparkInr = formatInr(sparksToInr(currentSparkInt));
  const shortAddress = recipientAddress
    ? `${recipientAddress.slice(0, 6)}...${recipientAddress.slice(-4)}`
    : '';

  const inputClass = 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all disabled:opacity-50';
  const chipClass = (selected) => `rounded-xl border text-center transition-all cursor-pointer ${
    selected
      ? 'bg-white/10 border-white/30 text-white'
      : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10 hover:border-white/20'
  }`;
  const tabClass = (active) => `flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
    active ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
  }`;
  const primaryButtonClass = 'w-full bg-white hover:bg-white/90 text-black font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer';
  const secondaryButtonClass = 'w-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold py-3.5 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer';

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        dismissible={!loading}
        type={success ? 'success' : 'default'}
        title={success ? 'Tip Sent' : 'Support Creator'}
        subtitle={
          success
            ? null
            : tipMode === 'sparks'
              ? 'Instant tip with zero gas fees'
              : 'On-chain tip on Polygon Amoy'
        }
      >
        {success ? (
          /* Success State */
          <div className="flex flex-col items-center text-center">
            <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
              <div className="absolute inset-0 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-full animate-pulse"></div>
              <Check className="w-10 h-10 text-emerald-400 relative z-10" strokeWidth={3} />
            </div>

            <p className="text-lg text-white mb-6 leading-relaxed font-medium">
              Sent {successDetails?.amount} to {successDetails?.recipient}
            </p>

            <div className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-left">
              <div className="flex items-center justify-between py-2">
                <span className="text-white/60 text-sm">Method</span>
                <span className="text-white font-medium">{successDetails?.mode}</span>
              </div>
              {successDetails?.fiat && (
                <div className="flex items-center justify-between py-2">
                  <span className="text-white/60 text-sm">Value</span>
                  <span className="text-white font-medium">{successDetails.fiat}</span>
                </div>
              )}
              {successDetails?.txId && (
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-white/60 text-sm shrink-0">Reference</span>
                  <span className="text-white/80 font-mono text-sm truncate">{successDetails.txId}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => { setTipMode('sparks'); setError(''); }}
                className={tabClass(tipMode === 'sparks')}
              >
                <SparksIcon className="w-4 h-4" />
                <span>Sparks</span>
              </button>
              <button
                type="button"
                onClick={() => { setTipMode('pol'); setError(''); }}
                className={tabClass(tipMode === 'pol')}
              >
                <Coins className="w-4 h-4" />
                <span>POL</span>
              </button>
            </div>

            {/* Recipient */}
            <div className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0">
                {recipientName?.slice(0, 2).toUpperCase() || 'CR'}
              </div>
              <div className="min-w-0">
                <div className="font-medium text-white truncate">
                  {recipientName || 'Creator'}
                </div>
                <div className="text-sm text-white/60 font-mono truncate">
                  {shortAddress}
                </div>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {tipMode === 'sparks' ? (
              /* ─── SPARKS ─── */
              <div className="space-y-5">
                {/* Balance */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="min-w-0">
                    <div className="text-sm text-white/60">Available balance</div>
                    <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                      <SparksAmount value={sparksData.balance} className="text-white font-semibold" />
                      <span className="text-sm text-white/40">
                        ≈ {formatInr(sparksToInr(sparksData.balance))}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSparksModalOpen(true)}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-medium rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Presets */}
                <div>
                  <div className="text-sm font-medium text-white/60 mb-2">Select amount</div>
                  <div className="grid grid-cols-3 gap-2">
                    {PREDEFINED_SPARKS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setSparkAmount(preset.value)}
                        className={`p-3 ${chipClass(sparkAmount === preset.value)}`}
                      >
                        <div className="text-sm font-semibold">{preset.value} Sparks</div>
                        <div className="text-xs text-white/40 mt-0.5">
                          {formatInr(sparksToInr(preset.value))}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Amount */}
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={sparkAmount}
                    onChange={(e) => setSparkAmount(e.target.value)}
                    placeholder="Custom amount"
                    aria-label="Custom Sparks amount"
                    className={`${inputClass} pr-24`}
                    disabled={loading}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-white/40 pointer-events-none">
                    ≈ {currentSparkInr}
                  </div>
                </div>

                {/* Optional Message */}
                <input
                  type="text"
                  maxLength={140}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Add a note (optional)"
                  aria-label="Note to creator"
                  className={inputClass}
                  disabled={loading}
                />

                {/* Action */}
                <button
                  type="button"
                  onClick={hasEnoughSparks ? handleSparksTip : () => setIsSparksModalOpen(true)}
                  disabled={loading || currentSparkInt <= 0}
                  className={hasEnoughSparks || loading ? primaryButtonClass : secondaryButtonClass}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending tip...</span>
                    </>
                  ) : !hasEnoughSparks ? (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add {Math.max(1, currentSparkInt - sparksData.balance).toLocaleString()} more Sparks to send</span>
                    </>
                  ) : (
                    <>
                      <span>Send {currentSparkInt.toLocaleString()} Sparks ({currentSparkInr})</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* ─── POL ─── */
              <div className="space-y-5">
                {/* Balance */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
                  <div>
                    <div className="text-sm text-white/60">Smart account balance</div>
                    <div className="mt-1 text-white font-semibold">
                      {parseFloat(balance).toFixed(4)} POL
                    </div>
                  </div>
                  <span className="text-sm text-white/40">Polygon Amoy</span>
                </div>

                {/* Presets */}
                <div>
                  <div className="text-sm font-medium text-white/60 mb-2">Select amount</div>
                  <div className="grid grid-cols-5 gap-2">
                    {PREDEFINED_POL.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmount(amt)}
                        className={`py-2.5 text-sm font-medium ${chipClass(amount === amt)}`}
                      >
                        {amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Amount */}
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Custom POL amount"
                  aria-label="Custom POL amount"
                  className={inputClass}
                  disabled={loading}
                />

                {/* Optional Message */}
                <input
                  type="text"
                  maxLength={140}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Add a note (optional)"
                  aria-label="Note to creator"
                  className={inputClass}
                  disabled={loading}
                />

                {/* Action */}
                <button
                  type="button"
                  onClick={handlePolTip}
                  disabled={loading || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > parseFloat(balance)}
                  className={primaryButtonClass}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending transaction...</span>
                    </>
                  ) : (
                    <>
                      <span>Send {amount || '0'} POL</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Nested Sparks Purchase Modal (opens on top of this one) */}
      <SparksModal
        isOpen={isSparksModalOpen}
        onClose={() => setIsSparksModalOpen(false)}
        userAddress={account}
        currentSparks={sparksData.balance}
        onSparksUpdated={(newBal) => {
          setSparksData(prev => ({ ...prev, balance: newBal }));
        }}
      />
    </>
  );
};

export default TipModal;
