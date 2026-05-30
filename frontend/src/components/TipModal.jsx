import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import { ethers } from 'ethers';
import { saveTipMessage } from '../services/tipService';
import { getUserProfile, getDisplayName } from '../services/profileService';

const TipModal = ({ isOpen, onClose, recipientAddress, recipientName }) => {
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

  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [balance, setBalance] = useState('0');
  const [eoaBalance, setEoaBalance] = useState('0');

  const predefinedAmounts = ['0.001', '0.005', '0.01', '0.05', '0.1'];

  // Load balances when modal opens
  React.useEffect(() => {
    if (isOpen && isConnected && provider && account) {
      loadBalances();
    }
  }, [isOpen, isConnected, provider, account]);

  const loadBalances = async () => {
    try {
      // account == Smart Account address (or EOA for MetaMask users)
      const bal = await provider.getBalance(account);
      setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));

      // For Privy/Smart Account users, also load EOA balance
      if (isSmartAccountUser && privyUserAddress) {
        const eoaBal = await provider.getBalance(privyUserAddress);
        setEoaBalance(parseFloat(ethers.formatEther(eoaBal)).toFixed(4));
      }
    } catch (err) {
      console.error('Error loading balances:', err);
      setBalance('0');
    }
  };

  const handleTip = async () => {
    if (!amount || !recipientAddress) return;

    const amountNum = parseFloat(amount);
    if (amountNum <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    // For Smart Account users, we check Smart Account balance
    // For MetaMask users, we check EOA balance via provider.getBalance(account)
    const spendableBalance = parseFloat(balance);
    if (amountNum > spendableBalance) {
      setError('Insufficient balance');
      return;
    }

    try {
      setLoading(true);
      setError('');

      let txHash;

      if (smartAccountClient) {
        // ─── Privy Smart Account path ───────────────────────────────────
        // Gas is sponsored by Pimlico paymaster; user pays the tip value
        // Direct ETH transfer so no contract postId is needed for profile tips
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
        // ─── MetaMask / external wallet path ──────────────────────────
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
        } catch (_) {
          // Use address as fallback
        }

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

      setSuccess(true);
      setTimeout(() => {
        onClose();
        setSuccess(false);
        setAmount('');
        setMessage('');
      }, 2500);
    } catch (err) {
      console.error('Tip error:', err);
      // Friendly message for common revert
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
      setMessage('');
      setError('');
      setSuccess(false);
    }
  };

  const smartAccountBalance = parseFloat(balance);
  const eoaHasFunds = parseFloat(eoaBalance) > 0.005;
  const showBridgeBanner = isSmartAccountUser && smartAccountBalance === 0 && eoaHasFunds;
  const showEmptyBanner = isSmartAccountUser && smartAccountBalance === 0 && !eoaHasFunds;

  if (!isOpen) return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 z-[999]"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
        <div
          className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {success ? (
            <div className="p-8 text-center">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Tip Sent! 🎉</h3>
              <p className="text-gray-400">Your tip of {amount} POL has been sent successfully.</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-700">
                <h2 className="text-xl font-semibold text-white">Send Tip</h2>
                <button
                  onClick={handleClose}
                  className="p-2 hover:bg-gray-700 rounded-full transition-colors"
                  disabled={loading}
                >
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {!isConnected ? (
                  <div className="text-center py-8">
                    <h3 className="text-xl font-semibold text-white mb-2">Wallet Not Connected</h3>
                    <p className="text-gray-400 mb-4">Please connect your wallet to send tips.</p>
                    <button onClick={handleClose} className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-medium transition-colors">
                      Close
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Recipient Info */}
                    <div className="text-center mb-4">
                      <p className="text-gray-400 mb-1">Sending tip to</p>
                      <p className="text-white font-semibold">{recipientName}</p>
                      <p className="text-gray-500 text-sm">{recipientAddress?.slice(0, 6)}...{recipientAddress?.slice(-4)}</p>
                    </div>

                    {/* Bridge banner: EOA has funds but Smart Account is empty */}
                    {showBridgeBanner && (
                      <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                        <p className="text-amber-400 text-sm font-medium mb-1">⚡ Fund Your Tipping Wallet</p>
                        <p className="text-amber-300/80 text-xs mb-2">
                          Your Smart Account (tipping wallet) has no POL, but your Privy owner wallet has <strong>{eoaBalance} POL</strong>. Bridge it to start tipping!
                        </p>
                        <button
                          onClick={() => { handleClose(); navigate('/wallet'); }}
                          className="text-xs bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 px-3 py-1.5 rounded-lg transition-colors font-medium"
                        >
                          Go to Wallet → Bridge POL
                        </button>
                      </div>
                    )}

                    {/* Empty wallet banner: both EOA and Smart Account are empty */}
                    {showEmptyBanner && (
                      <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                        <p className="text-blue-400 text-sm font-medium mb-1">🪙 Get Test POL</p>
                        <p className="text-blue-300/80 text-xs mb-2">
                          You need test POL to send tips. Go to the Wallet page to request some from the faucet.
                        </p>
                        <button
                          onClick={() => { handleClose(); navigate('/wallet'); }}
                          className="text-xs bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 px-3 py-1.5 rounded-lg transition-colors font-medium"
                        >
                          Get Test POL from Faucet
                        </button>
                      </div>
                    )}

                    {/* Amount Selection */}
                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-3">
                        <label className="block text-sm font-medium text-gray-300">Amount (POL)</label>
                        <div className="text-right">
                          <span className="text-sm text-gray-400">
                            Balance: <span className={smartAccountBalance === 0 ? 'text-red-400' : 'text-green-400'}>{balance} POL</span>
                          </span>
                          {isSmartAccountUser && privyUserAddress && (
                            <p className="text-xs text-gray-500 mt-0.5">Smart Account (tipping wallet)</p>
                          )}
                        </div>
                      </div>

                      {/* Predefined amounts */}
                      <div className="grid grid-cols-5 gap-2 mb-4">
                        {predefinedAmounts.map((preAmount) => (
                          <button
                            key={preAmount}
                            onClick={() => setAmount(preAmount)}
                            className={`p-2 rounded-lg text-sm font-medium transition-colors ${
                              amount === preAmount
                                ? 'bg-purple-500 text-white'
                                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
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
                        placeholder="Custom amount"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full bg-gray-800 text-white placeholder-gray-400 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 border border-gray-600"
                        disabled={loading}
                      />
                    </div>

                    {/* Message */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-300 mb-2">Message (optional)</label>
                      <textarea
                        placeholder="Add a message with your tip..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        rows={3}
                        className="w-full bg-gray-800 text-white placeholder-gray-400 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 border border-gray-600 resize-none"
                        disabled={loading}
                      />
                    </div>

                    {/* Error */}
                    {error && (
                      <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                        <p className="text-red-400 text-sm">{error}</p>
                        {(error.toLowerCase().includes('insufficient') || error.toLowerCase().includes('smart account')) && (
                          <p className="text-xs text-gray-400 mt-2">
                            💡 Go to the{' '}
                            <button
                              onClick={() => { handleClose(); navigate('/wallet'); }}
                              className="text-purple-400 hover:underline"
                            >
                              Wallet page
                            </button>{' '}
                            to bridge POL from your owner wallet to your Smart Account.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex space-x-3">
                      <button
                        onClick={handleClose}
                        className="flex-1 px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-xl font-medium transition-colors"
                        disabled={loading}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleTip}
                        disabled={!amount || loading || !recipientAddress || smartAccountBalance === 0}
                        className="flex-1 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-xl font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                      >
                        {loading ? (
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          `Send ${amount || '0'} POL`
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>,
    document.body
  );
};

export default TipModal;