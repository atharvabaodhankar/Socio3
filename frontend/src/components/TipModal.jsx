import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { 
  Zap, 
  Coins, 
  Check, 
  X, 
  ExternalLink, 
  ShieldCheck, 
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
import SparksModal from './SparksModal';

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
        fiat: `₹${(tipCount * 0.5).toFixed(1)}`,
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

        await saveTipMessage({
          senderAddress: account,
          senderName,
          recipientAddress,
          recipientName: recipientName || 'Creator',
          amount,
          message: message.trim(),
          txHash,
          postId: postId ? String(postId) : null,
          token: 'POL'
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
  if (typeof document === 'undefined') return null;

  const currentSparkInt = parseInt(sparkAmount, 10) || 0;
  const hasEnoughSparks = sparksData.balance >= currentSparkInt && currentSparkInt > 0;
  const currentSparkInr = (currentSparkInt * 0.5).toFixed(1);

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md z-[999] transition-opacity duration-200"
        onClick={handleClose}
      />

      {/* Modal Card */}
      <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
        <div
          className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl transition-all"
          onClick={(e) => e.stopPropagation()}
        >
          {success ? (
            /* Success State */
            <div className="p-8 text-center space-y-4">
              <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto text-emerald-400">
                <Check className="w-7 h-7" strokeWidth={2.5} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">Tip Sent Successfully</h3>
                <p className="text-zinc-400 text-xs mt-1">
                  Sent {successDetails?.amount} to {successDetails?.recipient}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-xs text-left space-y-2 font-mono">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Method</span>
                  <span className="text-zinc-200">{successDetails?.mode}</span>
                </div>
                {successDetails?.fiat && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Valuation</span>
                    <span className="text-amber-400 font-semibold">{successDetails?.fiat} INR</span>
                  </div>
                )}
                {successDetails?.txId && (
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-zinc-500">Reference</span>
                    <span className="text-zinc-300 truncate max-w-[180px]">{successDetails?.txId}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white tracking-tight">Support Creator</h2>
                    <p className="text-[11px] text-zinc-400">Send an instant tip to support their work</p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors"
                  disabled={loading}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Segmented Mode Switcher */}
              <div className="p-4 pb-2 bg-zinc-900/20 border-b border-zinc-900">
                <div className="grid grid-cols-2 gap-1.5 bg-zinc-900/80 p-1 rounded-xl border border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => { setTipMode('sparks'); setError(''); }}
                    className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                      tipMode === 'sparks'
                        ? 'bg-zinc-800 text-amber-400 shadow-sm border border-zinc-700/60'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Sparks (UPI • 0 Gas)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setTipMode('pol'); setError(''); }}
                    className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                      tipMode === 'pol'
                        ? 'bg-zinc-800 text-purple-400 shadow-sm border border-zinc-700/60'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>POL (Polygon)</span>
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4">
                {/* Recipient Identity Card */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-900/50 border border-zinc-800/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-bold text-zinc-200">
                      {recipientName?.slice(0, 2).toUpperCase() || 'CR'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {recipientName || 'Creator'}
                      </div>
                      <div className="text-[11px] text-zinc-500 font-mono truncate">
                        {recipientAddress?.slice(0, 6)}...{recipientAddress?.slice(-4)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 text-[10px] text-zinc-400 border border-zinc-700/60 font-medium">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>Verified</span>
                  </div>
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* ─── TAB 1: SPARKS ─── */}
                {tipMode === 'sparks' ? (
                  <div className="space-y-4">
                    {/* Sparks Balance Bar */}
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-900/70 border border-zinc-800">
                      <div>
                        <div className="text-[11px] text-zinc-400">Available Sparks</div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5 font-mono">
                          <span>{sparksData.balance} Sparks</span>
                          <span className="text-[11px] text-zinc-500 font-normal">
                            (≈ ₹{(sparksData.balance * 0.5).toFixed(1)})
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsSparksModalOpen(true)}
                        className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Sparks</span>
                      </button>
                    </div>

                    {/* Preset Chips */}
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 mb-2">Select Amount</div>
                      <div className="grid grid-cols-3 gap-2">
                        {PREDEFINED_SPARKS.map((preset) => {
                          const isSelected = sparkAmount === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() => setSparkAmount(preset.value)}
                              className={`p-2.5 rounded-xl border text-center transition-all ${
                                isSelected
                                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                              }`}
                            >
                              <div className="text-xs font-bold font-mono">{preset.value} Sparks</div>
                              <div className="text-[10px] text-zinc-500 font-medium">₹{preset.inr}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom Input */}
                    <div>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={sparkAmount}
                          onChange={(e) => setSparkAmount(e.target.value)}
                          placeholder="Or enter custom amount..."
                          className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 font-mono pr-24"
                          disabled={loading}
                        />
                        <div className="absolute right-3 top-2.5 text-xs text-zinc-500 font-mono">
                          ≈ ₹{currentSparkInr} INR
                        </div>
                      </div>
                    </div>

                    {/* Optional Message */}
                    <div>
                      <input
                        type="text"
                        maxLength={140}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Add a kind note (optional)..."
                        className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-700"
                        disabled={loading}
                      />
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={hasEnoughSparks ? handleSparksTip : () => setIsSparksModalOpen(true)}
                      disabled={loading || currentSparkInt <= 0}
                      className={`w-full py-3 rounded-xl font-bold text-xs tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        loading ? 'bg-amber-500/50 text-black cursor-wait' :
                        !hasEnoughSparks
                          ? 'bg-zinc-800 hover:bg-zinc-700 text-amber-400 border border-amber-500/30'
                          : 'bg-amber-500 hover:bg-amber-400 text-black shadow-sm'
                      }`}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Tip...</span>
                        </>
                      ) : !hasEnoughSparks ? (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>Add Sparks to Send Tip (Need {Math.max(1, currentSparkInt - sparksData.balance)} more)</span>
                        </>
                      ) : (
                        <>
                          <span>Send {currentSparkInt} Sparks (₹{currentSparkInr})</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  /* ─── TAB 2: POL ─── */
                  <div className="space-y-4">
                    {/* POL Balance Bar */}
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-900/70 border border-zinc-800">
                      <div>
                        <div className="text-[11px] text-zinc-400">Smart Account Balance</div>
                        <div className="text-sm font-bold text-white font-mono">
                          {parseFloat(balance).toFixed(4)} POL
                        </div>
                      </div>
                      <span className="text-[11px] text-zinc-500 font-mono">Polygon Amoy</span>
                    </div>

                    {/* Presets */}
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 mb-2">Select Amount</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {PREDEFINED_POL.map((amt) => {
                          const isSelected = amount === amt;
                          return (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setAmount(amt)}
                              className={`py-2 rounded-xl border text-center text-xs font-mono font-medium transition-all ${
                                isSelected
                                  ? 'bg-purple-500/20 border-purple-500/60 text-purple-300'
                                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                              }`}
                            >
                              {amt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom POL Input */}
                    <div>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Custom POL amount..."
                        className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500/60 font-mono"
                        disabled={loading}
                      />
                    </div>

                    {/* Optional Note */}
                    <div>
                      <input
                        type="text"
                        maxLength={140}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Add a kind note (optional)..."
                        className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-700"
                        disabled={loading}
                      />
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={handlePolTip}
                      disabled={loading || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > parseFloat(balance)}
                      className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs tracking-wide transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Transaction...</span>
                        </>
                      ) : (
                        <>
                          <span>Send {amount || '0'} POL Tip</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Nested Sparks Purchase Modal */}
      <SparksModal
        isOpen={isSparksModalOpen}
        onClose={() => setIsSparksModalOpen(false)}
        userAddress={account}
        currentSparks={sparksData.balance}
        onSparksUpdated={(newBal) => {
          setSparksData(prev => ({ ...prev, balance: newBal }));
        }}
      />
    </>,
    document.body
  );
};

export default TipModal;