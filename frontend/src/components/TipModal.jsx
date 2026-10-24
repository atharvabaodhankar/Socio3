import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import { ethers } from 'ethers';
import { saveTipMessage } from '../services/tipService';
import { getUserProfile, getDisplayName } from '../services/profileService';
import { fetchSparksBalance, tipWithSparks, subscribeToSparks } from '../services/sparksService';
import SparksModal from './SparksModal';

const TipModal = ({ isOpen, onClose, recipientAddress, recipientName, postId = null }) => {
  const navigate = useNavigate();
  const {
    account,
    provider,
    signer,
    isConnected,
    smartAccountClient,
    smartAccountAddress,
    privyUserAddress,
    isSmartAccountUser,
  } = useWeb3();

  // Mode: 'sparks' | 'pol'
  const [tipMode, setTipMode] = useState('sparks');

  // Sparks state
  const [sparkAmount, setSparkAmount] = useState('25');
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
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');

  const predefinedPolAmounts = ['0.001', '0.005', '0.01', '0.05', '0.1'];
  const predefinedSparks = [
    { value: '10', label: '10', emoji: '👏' },
    { value: '25', label: '25', emoji: '🙌' },
    { value: '50', label: '50', emoji: '🔥' },
    { value: '100', label: '100', emoji: '🚀' },
    { value: '500', label: '500', emoji: '💎' },
  ];

  // Load balances when modal opens
  useEffect(() => {
    if (isOpen && account) {
      loadBalances();
      // Real-time listener for Sparks
      const unsub = subscribeToSparks(account, (data) => {
        setSparksData(data);
      });
      return () => unsub();
    }
  }, [isOpen, account, provider, isConnected]);

  const loadBalances = async () => {
    try {
      // 1. Fetch Sparks Balance
      if (account) {
        const sData = await fetchSparksBalance(account);
        setSparksData(sData);
      }

      // 2. Fetch POL Balances if provider is available
      if (isConnected && provider && account) {
        const bal = await provider.getBalance(account);
        setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));

        if (isSmartAccountUser && privyUserAddress) {
          const eoaBal = await provider.getBalance(privyUserAddress);
          setEoaBalance(parseFloat(ethers.formatEther(eoaBal)).toFixed(4));
        }
      }
    } catch (err) {
      console.error('Error loading balances:', err);
    }
  };

  // ─── Sparks Tip Handler (Instant Off-Chain, 0 Gas) ─────────────────
  const handleSparksTip = async () => {
    if (!recipientAddress || !account) return;

    const tipCount = parseInt(sparkAmount, 10);
    if (!tipCount || tipCount <= 0) {
      setError('Please select or enter a valid number of Sparks.');
      return;
    }

    if (sparksData.balance < tipCount) {
      setError(`Insufficient Sparks. You have ⚡ ${sparksData.balance}, but need ⚡ ${tipCount}.`);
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

      await tipWithSparks({
        fromAddress: account,
        toAddress: recipientAddress,
        amount: tipCount,
        postId,
        message: message.trim(),
        fromName: senderDisplayName,
        toName: recipientName || 'Creator'
      });

      // Update local Sparks count
      setSparksData(prev => ({ ...prev, balance: Math.max(0, prev.balance - tipCount) }));
      setSuccessMessage(`⚡ ${tipCount} Sparks sent to ${recipientName || 'creator'}!`);
      setSuccess(true);

      setTimeout(() => {
        handleClose();
      }, 2400);
    } catch (err) {
      console.error('[TipModal] Sparks tip error:', err);
      setError(err.message || 'Failed to send Sparks tip');
    } finally {
      setLoading(false);
    }
  };

  // ─── On-Chain POL Tip Handler (Contract/Viem/Ethers) ───────────────
  const handlePolTip = async () => {
    if (!amount || !recipientAddress) return;

    const amountNum = parseFloat(amount);
    if (amountNum <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    const spendableBalance = parseFloat(balance);
    if (amountNum > spendableBalance) {
      setError('Insufficient POL balance');
      return;
    }

    try {
      setLoading(true);
      setError('');

      let txHash;

      if (smartAccountClient) {
        console.log('[TipModal] Tipping via Smart Account sendTransaction (gasless)');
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
        console.log('[TipModal] Tipping via EOA signer (MetaMask)');

        const tx = await signer.sendTransaction({
          to: recipientAddress,
          value: ethers.parseEther(amount),
        });
        const receipt = await tx.wait();
        txHash = receipt.hash;
      }

      // Save tip notification to Firebase
      try {
        let senderName = account;
        try {
          const senderProfile = await getUserProfile(provider, account);
          if (senderProfile?.exists) {
            senderName = getDisplayName(senderProfile, account);
          }
        } catch (_) {}

        await saveTipMessage({
          fromAddress: account,
          toAddress: recipientAddress,
          amount,
          message: message.trim(),
          transactionHash: txHash || 'unknown',
          fromName: senderName,
          toName: recipientName,
        });
      } catch (firebaseErr) {
        console.error('Error saving tip to Firebase (non-fatal):', firebaseErr);
      }

      setSuccessMessage(`${amount} POL sent successfully to ${recipientName}!`);
      setSuccess(true);
      setTimeout(() => {
        handleClose();
      }, 2500);
    } catch (err) {
      console.error('Tip error:', err);
      if (err?.message?.includes('UserOperation reverted') || err?.message?.includes('0x')) {
        setError('Transaction failed. Make sure your Smart Account has enough POL to cover the tip amount.');
      } else {
        setError(err.message || 'Failed to send tip');
      }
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
      setSuccessMessage('');
    }
  };

  const smartAccountBalance = parseFloat(balance);
  const eoaHasFunds = parseFloat(eoaBalance) > 0.005;
  const showBridgeBanner = isSmartAccountUser && smartAccountBalance === 0 && eoaHasFunds;
  const showEmptyBanner = isSmartAccountUser && smartAccountBalance === 0 && !eoaHasFunds;

  const currentSparkInt = parseInt(sparkAmount, 10) || 0;
  const hasEnoughSparks = sparksData.balance >= currentSparkInt && currentSparkInt > 0;

  if (!isOpen) return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[999] transition-opacity"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
        <div
          className="bg-gray-950 border border-white/10 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {success ? (
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-gradient-to-tr from-amber-500/20 to-yellow-500/30 border border-amber-500/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                <span className="text-4xl">{tipMode === 'sparks' ? '⚡' : '💎'}</span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Tip Sent! 🎉</h3>
              <p className="text-gray-300 text-sm leading-relaxed max-w-xs mx-auto">
                {successMessage || `Your tip has been sent successfully.`}
              </p>
              {tipMode === 'sparks' && (
                <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-xs text-amber-300 font-medium">
                  <span>⚡ Off-Chain Instant • 0 Gas Fees</span>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-white/[0.02]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold">
                    ⚡
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Tip Creator</h2>
                    <p className="text-xs text-gray-400">Support your favorite creators</p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  disabled={loading}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Mode Selector Tabs */}
              <div className="p-4 bg-white/[0.01] border-b border-white/5">
                <div className="grid grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/5">
                  <button
                    type="button"
                    onClick={() => { setTipMode('sparks'); setError(''); }}
                    className={`flex items-center justify-center space-x-2 py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 ${
                      tipMode === 'sparks'
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>⚡ Sparks</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                      tipMode === 'sparks' ? 'bg-black/20 text-black' : 'bg-white/10 text-amber-400'
                    }`}>
                      UPI • 0 Gas
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setTipMode('pol'); setError(''); }}
                    className={`flex items-center justify-center space-x-2 py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 ${
                      tipMode === 'pol'
                        ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/20'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>💎 POL Token</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md font-mono bg-white/10 text-purple-300">
                      On-Chain
                    </span>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-6">
                {!isConnected ? (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3">
                      <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-white mb-1">Wallet Not Connected</h3>
                    <p className="text-gray-400 text-xs mb-4">Please connect your wallet or sign in with Privy to tip.</p>
                    <button onClick={handleClose} className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors">
                      Close
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Recipient Info Card */}
                    <div className="flex items-center justify-between p-3.5 bg-white/5 border border-white/10 rounded-2xl mb-5">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-500 to-amber-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                          {recipientName?.slice(0, 2).toUpperCase() || 'CR'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-white text-sm font-semibold truncate">{recipientName || 'Creator'}</p>
                          <p className="text-gray-400 text-xs font-mono truncate">
                            {recipientAddress?.slice(0, 6)}...{recipientAddress?.slice(-4)}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
                        Verified Creator
                      </span>
                    </div>

                    {/* ══════════════════════════════════════════════════
                        SPARKS TAB CONTENT
                       ══════════════════════════════════════════════════ */}
                    {tipMode === 'sparks' && (
                      <div>
                        {/* Sparks Balance Bar */}
                        <div className="flex items-center justify-between p-3 bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-transparent border border-amber-500/20 rounded-2xl mb-5">
                          <div className="flex items-center space-x-2">
                            <span className="text-lg">⚡</span>
                            <div>
                              <div className="text-[11px] text-gray-400 uppercase font-medium">Your Sparks Balance</div>
                              <div className="text-base font-bold text-white flex items-center gap-1.5">
                                <span>{sparksData.balance} Sparks</span>
                                <span className="text-xs text-gray-400 font-normal">
                                  (≈ ₹{(sparksData.balance * 0.5).toFixed(1)})
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsSparksModalOpen(true)}
                            className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black text-xs font-bold rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center gap-1"
                          >
                            <span>+ Buy Sparks</span>
                          </button>
                        </div>

                        {/* Preset Chips */}
                        <div className="mb-4">
                          <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                            Choose Tip Amount
                          </label>
                          <div className="grid grid-cols-5 gap-2">
                            {predefinedSparks.map((preset) => {
                              const isSelected = sparkAmount === preset.value;
                              return (
                                <button
                                  key={preset.value}
                                  type="button"
                                  onClick={() => setSparkAmount(preset.value)}
                                  className={`p-2.5 rounded-2xl border text-center transition-all duration-150 flex flex-col items-center justify-center ${
                                    isSelected
                                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-lg shadow-amber-500/10 scale-105'
                                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:border-white/20'
                                  }`}
                                >
                                  <span className="text-base mb-0.5">{preset.emoji}</span>
                                  <span className="text-xs font-bold font-mono">⚡{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Custom Sparks Input */}
                        <div className="mb-4">
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-amber-400 font-bold text-sm">
                              ⚡
                            </div>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              placeholder="Or enter custom Sparks..."
                              value={sparkAmount}
                              onChange={(e) => setSparkAmount(e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-2xl pl-9 pr-14 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/80 focus:ring-1 focus:ring-amber-400/80 font-mono"
                              disabled={loading}
                            />
                            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-xs text-gray-400">
                              Sparks
                            </div>
                          </div>
                        </div>

                        {/* Optional Message */}
                        <div className="mb-5">
                          <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                            Tip Message <span className="text-gray-500 font-normal lowercase">(optional)</span>
                          </label>
                          <textarea
                            placeholder="Write an encouraging note..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            rows={2}
                            maxLength={160}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/80 focus:ring-1 focus:ring-amber-400/80 resize-none"
                            disabled={loading}
                          />
                        </div>

                        {/* Error Message */}
                        {error && (
                          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-2xl">
                            <p className="text-red-400 text-xs font-medium">{error}</p>
                            {!hasEnoughSparks && (
                              <button
                                type="button"
                                onClick={() => setIsSparksModalOpen(true)}
                                className="mt-2 text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                              >
                                <span>⚡ Top up Sparks via UPI instantly →</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Bottom Actions */}
                        <div className="flex space-x-3">
                          <button
                            type="button"
                            onClick={handleClose}
                            className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl text-xs font-semibold transition-colors"
                            disabled={loading}
                          >
                            Cancel
                          </button>

                          {hasEnoughSparks ? (
                            <button
                              type="button"
                              onClick={handleSparksTip}
                              disabled={loading || !currentSparkInt}
                              className="flex-[2] px-4 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black rounded-2xl text-xs font-bold transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
                            >
                              {loading ? (
                                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <span>Send ⚡ {currentSparkInt} Sparks (Instant)</span>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setIsSparksModalOpen(true)}
                              className="flex-[2] px-4 py-3 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-black rounded-2xl text-xs font-bold transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-1.5 cursor-pointer"
                            >
                              <span>⚡ Buy Sparks to Tip (₹49)</span>
                            </button>
                          )}
                        </div>

                        <div className="mt-3 text-center text-[11px] text-gray-500 flex items-center justify-center gap-1">
                          <svg className="w-3.5 h-3.5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Powered by PayU UPI • Zero gas fee micro-tipping</span>
                        </div>
                      </div>
                    )}

                    {/* ══════════════════════════════════════════════════
                        POL TOKEN TAB CONTENT (PRESERVED WEB3)
                       ══════════════════════════════════════════════════ */}
                    {tipMode === 'pol' && (
                      <div>
                        {/* Bridge banner: EOA has funds but Smart Account is empty */}
                        {showBridgeBanner && (
                          <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl">
                            <p className="text-amber-400 text-xs font-bold mb-1">⚡ Fund Your Tipping Wallet</p>
                            <p className="text-amber-300/80 text-xs mb-2">
                              Your Smart Account has no POL, but your Privy owner wallet has <strong>{eoaBalance} POL</strong>.
                            </p>
                            <button
                              onClick={() => { handleClose(); navigate('/wallet'); }}
                              className="text-xs bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 px-3 py-1.5 rounded-xl transition-colors font-semibold"
                            >
                              Go to Wallet → Bridge POL
                            </button>
                          </div>
                        )}

                        {/* Empty wallet banner: both EOA and Smart Account are empty */}
                        {showEmptyBanner && (
                          <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl">
                            <p className="text-blue-400 text-xs font-bold mb-1">🪙 Get Test POL</p>
                            <p className="text-blue-300/80 text-xs mb-2">
                              You need test POL to send on-chain tips.
                            </p>
                            <button
                              onClick={() => { handleClose(); navigate('/wallet'); }}
                              className="text-xs bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 px-3 py-1.5 rounded-xl transition-colors font-semibold"
                            >
                              Get Test POL from Faucet
                            </button>
                          </div>
                        )}

                        {/* Amount Selection */}
                        <div className="mb-4">
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider">
                              Amount (POL)
                            </label>
                            <div className="text-right text-xs">
                              <span className="text-gray-400">Balance: </span>
                              <span className={smartAccountBalance === 0 ? 'text-red-400 font-bold' : 'text-green-400 font-bold'}>
                                {balance} POL
                              </span>
                            </div>
                          </div>

                          {/* Predefined amounts */}
                          <div className="grid grid-cols-5 gap-2 mb-3">
                            {predefinedPolAmounts.map((preAmount) => (
                              <button
                                key={preAmount}
                                type="button"
                                onClick={() => setAmount(preAmount)}
                                className={`p-2 rounded-xl text-xs font-mono font-bold transition-all ${
                                  amount === preAmount
                                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30 scale-105'
                                    : 'bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10'
                                }`}
                                disabled={loading}
                              >
                                {preAmount}
                              </button>
                            ))}
                          </div>

                          {/* Custom amount input */}
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            placeholder="Custom POL amount"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 px-4 py-2.5 rounded-2xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500 font-mono"
                            disabled={loading}
                          />
                        </div>

                        {/* Message */}
                        <div className="mb-4">
                          <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                            Message (optional)
                          </label>
                          <textarea
                            placeholder="Add a message with your tip..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            rows={2}
                            maxLength={160}
                            className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 px-4 py-2.5 rounded-2xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500 resize-none"
                            disabled={loading}
                          />
                        </div>

                        {/* Error */}
                        {error && (
                          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-2xl">
                            <p className="text-red-400 text-xs font-medium">{error}</p>
                            {(error.toLowerCase().includes('insufficient') || error.toLowerCase().includes('smart account')) && (
                              <p className="text-[11px] text-gray-400 mt-1">
                                💡 Go to the{' '}
                                <button
                                  type="button"
                                  onClick={() => { handleClose(); navigate('/wallet'); }}
                                  className="text-purple-400 hover:underline font-bold"
                                >
                                  Wallet page
                                </button>{' '}
                                to bridge POL.
                              </p>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex space-x-3">
                          <button
                            type="button"
                            onClick={handleClose}
                            className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl text-xs font-semibold transition-colors"
                            disabled={loading}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handlePolTip}
                            disabled={!amount || loading || !recipientAddress || smartAccountBalance === 0}
                            className="flex-[2] px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-2xl text-xs font-bold transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                          >
                            {loading ? (
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                              `Send ${amount || '0'} POL`
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Embedded SparksModal to buy Sparks via UPI on demand */}
      <SparksModal
        isOpen={isSparksModalOpen}
        onClose={() => setIsSparksModalOpen(false)}
        userAddress={account}
        onSuccess={() => {
          // Refresh user balance when bought
          if (account) {
            fetchSparksBalance(account).then(setSparksData);
          }
        }}
      />
    </>,
    document.body
  );
};

export default TipModal;