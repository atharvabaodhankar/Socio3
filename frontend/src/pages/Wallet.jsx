import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useWeb3 } from "../context/Web3Context";
import { ethers } from "ethers";
import { 
  getUserTipStats, 
  getRecentTransactions, 
  formatRelativeTime,
  getEtherscanLink,
  copyToClipboard,
  getWelcomeGiftStatus
} from "../services/walletService";
import { requestTestPOLAdmin } from "../services/faucetService";
import { 
  fetchSparksBalance, 
  subscribeToSparks, 
  claimWelcomeSparks, 
  fetchSparksTransactions 
} from "../services/sparksService";
import ConnectWalletButton from "../components/ConnectWalletButton";
import SparksModal from "../components/SparksModal";
import UpiQrModal from "../components/UpiQrModal";
import WithdrawModal from "../components/WithdrawModal";

const Wallet = () => {
  const navigate = useNavigate();
  const { 
    account, 
    provider, 
    signer,
    isConnected, 
    formatAddress, 
    disconnectWallet,
    privyUserAddress,
    smartAccountAddress
  } = useWeb3();
  const [balance, setBalance] = useState("0");
  const [eoaBalance, setEoaBalance] = useState("0");
  const [transferringEoa, setTransferringEoa] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState("");
  const [transferError, setTransferError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tipStats, setTipStats] = useState({
    totalReceived: '0',
    totalSent: '0',
    receivedCount: 0,
    sentCount: 0,
    recentTips: []
  });
  const [transactions, setTransactions] = useState([]);
  const [welcomeGift, setWelcomeGift] = useState({ received: false });
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [requestingFaucet, setRequestingFaucet] = useState(false);
  const [faucetMessage, setFaucetMessage] = useState(null);

  // Sparks & UPI state
  const [sparksData, setSparksData] = useState({
    balance: 0,
    totalEarned: 0,
    totalSpent: 0,
    welcomeClaimed: false
  });
  const [sparksTransactions, setSparksTransactions] = useState([]);
  const [isSparksModalOpen, setIsSparksModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState(null);
  const [activityTab, setActivityTab] = useState('sparks'); // 'sparks' | 'pol'

  useEffect(() => {
    if (isConnected && provider && account) {
      fetchAllData();
    }
    if (account) {
      fetchSparks();
      const unsub = subscribeToSparks(account, (data) => {
        setSparksData(data);
      });
      return () => unsub();
    }
  }, [isConnected, provider, account]);

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([
      fetchBalance(),
      fetchTipStats(),
      fetchTransactions(),
      fetchWelcomeGift(),
      fetchSparks()
    ]);
    setLoading(false);
  };

  const fetchSparks = async () => {
    if (!account) return;
    try {
      const sData = await fetchSparksBalance(account);
      setSparksData(sData);
      const txs = await fetchSparksTransactions(account);
      setSparksTransactions(txs);
    } catch (err) {
      console.warn('[Wallet] fetchSparks error:', err);
    }
  };

  const handleClaimWelcome = async () => {
    if (!account) return;
    setClaimingWelcome(true);
    setWelcomeMessage(null);
    try {
      const result = await claimWelcomeSparks(account);
      setSparksData(prev => ({
        ...prev,
        balance: result.balance,
        welcomeClaimed: true
      }));
      setWelcomeMessage({
        type: 'success',
        text: '🎉 Claimed 50 Free Welcome Sparks (₹25 value)! You can now tip creators instantly with 0 gas.'
      });
      fetchSparks();
    } catch (err) {
      setWelcomeMessage({
        type: 'error',
        text: err.message || 'Failed to claim welcome sparks'
      });
    } finally {
      setClaimingWelcome(false);
    }
  };

  const fetchBalance = async () => {
    try {
      const balance = await provider.getBalance(account);
      setBalance(ethers.formatEther(balance));

      // Fetch EOA balance if Smart Account is active
      if (smartAccountAddress && privyUserAddress) {
        const eoaBal = await provider.getBalance(privyUserAddress);
        setEoaBalance(ethers.formatEther(eoaBal));
      } else {
        setEoaBalance("0");
      }
    } catch (error) {
      console.error("Error fetching balance:", error);
    }
  };

  const fetchTipStats = async () => {
    try {
      const stats = await getUserTipStats(account);
      setTipStats(stats);
    } catch (error) {
      console.error("Error fetching tip stats:", error);
    }
  };

  const fetchTransactions = async () => {
    try {
      const txs = await getRecentTransactions(account, 20);
      setTransactions(txs);
    } catch (error) {
      console.error("Error fetching transactions:", error);
    }
  };

  const fetchWelcomeGift = async () => {
    try {
      const gift = await getWelcomeGiftStatus(account);
      setWelcomeGift(gift);
    } catch (error) {
      console.error("Error fetching welcome gift:", error);
    }
  };

  const handleTransferEoa = async () => {
    if (!signer || !privyUserAddress || !smartAccountAddress) return;

    setTransferringEoa(true);
    setTransferSuccess("");
    setTransferError("");

    try {
      const eoaBalFloat = parseFloat(eoaBalance);
      const amountToTransfer = eoaBalFloat - 0.005;

      if (amountToTransfer <= 0) {
        setTransferError("EOA balance is too low to transfer (must be > 0.005 POL).");
        return;
      }

      console.log(`[EOATransfer] Sending ${amountToTransfer} POL from EOA ${privyUserAddress} to Smart Account ${smartAccountAddress}`);

      const tx = await signer.sendTransaction({
        to: smartAccountAddress,
        value: ethers.parseEther(amountToTransfer.toFixed(6))
      });

      setTransferSuccess("Transfer transaction submitted! Waiting for confirmation...");
      await tx.wait();

      setTransferSuccess("Successfully transferred POL from EOA to Smart Account!");
      await fetchBalance();

      setTimeout(() => setTransferSuccess(""), 5000);
    } catch (error) {
      console.error("[EOATransfer] Failed:", error);
      setTransferError(error.message || "Failed to transfer POL from EOA");
    } finally {
      setTransferringEoa(false);
    }
  };

  const handleCopyAddress = async () => {
    const success = await copyToClipboard(account);
    if (success) {
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    }
  };

  const handleRequestFaucet = async () => {
    setRequestingFaucet(true);
    setFaucetMessage(null);
    
    try {
      const faucetRecipient = privyUserAddress || account;
      const result = await requestTestPOLAdmin(faucetRecipient);
      
      if (result.success) {
        if (privyUserAddress && privyUserAddress !== account) {
          setFaucetMessage({
            type: 'success',
            text: 'Successfully received 0.5 POL in your Privy EOA! Transfer it below to tipping.'
          });
        } else {
          setFaucetMessage({
            type: 'success',
            text: 'Successfully received 0.5 POL! Refreshing balance...'
          });
        }
        setTimeout(() => {
          fetchBalance();
          setFaucetMessage(null);
        }, 5000);
      } else {
        setFaucetMessage({
          type: 'error',
          text: result.error || 'Failed to request POL. Please try again later.'
        });
      }
    } catch (error) {
      setFaucetMessage({
        type: 'error',
        text: error.message || 'Failed to request POL'
      });
    } finally {
      setRequestingFaucet(false);
    }
  };

  const handleRefresh = () => {
    fetchAllData();
  };

  const displayedTransactions = showAllTransactions 
    ? transactions 
    : transactions.slice(0, 5);

  const totalTransactions = tipStats.receivedCount + tipStats.sentCount;
  const netBalance = parseFloat(tipStats.totalReceived) - parseFloat(tipStats.totalSent);

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mb-6">
          <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold mb-4 text-white">
          Connect Wallet to View Details
        </h2>
        <p className="text-white/60 max-w-md mb-8">
          Connect your wallet to view your balance, transaction history, and manage your crypto assets.
        </p>
        <div className="w-full max-w-xs">
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  if (isConnected && !account) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
          <div className="w-16 h-16 bg-orange-500/20 border border-orange-500/30 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <svg className="w-8 h-8 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>

          <h2 className="text-2xl font-bold mb-3 text-white">Wallet Syncing...</h2>
          <p className="text-white/70 mb-6 text-sm leading-relaxed">
            You authenticated successfully! However, your Web3 wallet address is not ready yet.
          </p>

          <button
            onClick={disconnectWallet}
            className="w-full py-3.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg shadow-red-500/20 hover:shadow-red-500/30 flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout / Disconnect Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-2 text-white">Wallet & Balances</h1>
          <p className="text-white/60 text-lg">
            Manage your in-app Sparks (UPI) and on-chain Polygon assets
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-2 rounded-xl font-medium transition-colors flex items-center space-x-2 text-white disabled:opacity-50"
        >
          <svg className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {/* 50 Free Welcome Sparks Banner */}
      {!sparksData.welcomeClaimed && (
        <div className="bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-orange-500/20 border border-amber-500/30 rounded-3xl p-6 mb-8 relative overflow-hidden shadow-xl animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-black text-2xl shadow-lg shadow-amber-500/20 flex-shrink-0 animate-bounce">
                🎁
              </div>
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>Claim 50 Free Welcome Sparks!</span>
                  <span className="text-xs bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full font-mono border border-amber-400/30">
                    ₹25 Value
                  </span>
                </h3>
                <p className="text-white/70 text-sm max-w-xl mt-0.5">
                  Get started with free off-chain tipping credits. Send micro-tips to creators with instant confirmation and zero gas fees!
                </p>
              </div>
            </div>
            <button
              onClick={handleClaimWelcome}
              disabled={claimingWelcome}
              className="px-6 py-3.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-bold rounded-2xl transition-all duration-200 shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 flex-shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {claimingWelcome ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                  <span>Claiming...</span>
                </>
              ) : (
                <>
                  <span>Claim 50 Sparks ⚡</span>
                </>
              )}
            </button>
          </div>
          {welcomeMessage && (
            <div className={`mt-4 p-3 rounded-xl text-xs font-semibold ${
              welcomeMessage.type === 'success' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
            }`}>
              {welcomeMessage.text}
            </div>
          )}
        </div>
      )}

      {/* Primary Balance Cards Grid: Sparks (UPI) + POL (On-Chain) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        
        {/* CARD 1: Socio3 Sparks (PayU UPI & Instant Tipping) */}
        <div className="bg-gradient-to-br from-amber-500/15 via-yellow-500/10 to-orange-500/5 border border-amber-500/30 rounded-3xl p-8 relative overflow-hidden backdrop-blur-xl shadow-2xl flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <span className="text-2xl">⚡</span>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2.5 py-1 rounded-full">
                  In-App Economy • 0 Gas
                </span>
              </div>
              <span className="text-xs text-gray-400 font-mono">100 Sparks = ₹50</span>
            </div>

            <div className="text-white/60 text-sm mb-1">Available Sparks Balance</div>
            <div className="flex items-baseline space-x-3 mb-2">
              <div className="text-5xl font-black text-white tracking-tight">
                {sparksData.balance}
              </div>
              <div className="text-2xl font-bold text-amber-400">⚡ Sparks</div>
            </div>

            <div className="text-lg text-amber-300/80 font-medium mb-6">
              ≈ ₹{(sparksData.balance * 0.5).toFixed(2)} INR
            </div>

            {/* Micro stats */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 bg-white/5 border border-white/10 rounded-2xl">
                <div className="text-xs text-gray-400 mb-0.5">Total Earned</div>
                <div className="text-base font-bold text-amber-400 font-mono">
                  ⚡ {sparksData.totalEarned}
                </div>
              </div>
              <div className="p-3 bg-white/5 border border-white/10 rounded-2xl">
                <div className="text-xs text-gray-400 mb-0.5">Total Tipped</div>
                <div className="text-base font-bold text-gray-300 font-mono">
                  ⚡ {sparksData.totalSpent}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <button
              onClick={() => setIsSparksModalOpen(true)}
              className="py-3 px-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-bold text-xs rounded-2xl transition-all shadow-md shadow-amber-500/20 flex items-center justify-center space-x-1 cursor-pointer"
            >
              <span>⚡ Buy (UPI)</span>
            </button>

            <button
              onClick={() => setIsWithdrawModalOpen(true)}
              className="py-3 px-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs rounded-2xl transition-all flex items-center justify-center space-x-1 cursor-pointer"
            >
              <span>💸 Withdraw</span>
            </button>

            <button
              onClick={() => setIsQrModalOpen(true)}
              className="py-3 px-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs rounded-2xl transition-all flex items-center justify-center space-x-1 cursor-pointer"
            >
              <span>📱 Pay QR</span>
            </button>
          </div>
        </div>

        {/* CARD 2: Main POL Balance Card (On-Chain) */}
        <div className="bg-gradient-to-br from-white/10 to-white/5 border border-white/20 rounded-3xl p-8 relative overflow-hidden backdrop-blur-xl shadow-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <span className="text-2xl">💎</span>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-400 bg-purple-400/10 border border-purple-400/20 px-2.5 py-1 rounded-full">
                  Polygon Amoy • On-Chain
                </span>
              </div>
              <span className="text-xs text-gray-400 font-mono">Testnet POL</span>
            </div>

            <div className="text-white/60 text-sm mb-1">On-Chain Smart Account Balance</div>
            {loading ? (
              <div className="animate-pulse my-3">
                <div className="h-12 bg-white/20 rounded w-48 mb-2"></div>
                <div className="h-6 bg-white/20 rounded w-32"></div>
              </div>
            ) : (
              <>
                <div className="flex items-baseline space-x-3 mb-2">
                  <div className="text-5xl font-black text-white tracking-tight">
                    {parseFloat(balance).toFixed(4)}
                  </div>
                  <div className="text-2xl font-bold text-white/60">POL</div>
                </div>
                <div className="text-lg text-white/60 font-medium mb-6">
                  ≈ ${(parseFloat(balance) * 2000).toFixed(2)} USD
                </div>
              </>
            )}

            {/* Smart Account / EOA info */}
            <div className="p-3 bg-white/5 border border-white/10 rounded-2xl mb-6">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>Privy Owner (EOA):</span>
                <span className="font-mono text-white/80">{parseFloat(eoaBalance).toFixed(4)} POL</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => window.open(getEtherscanLink(account), '_blank')}
              className="py-3 px-4 bg-white hover:bg-white/90 text-black rounded-2xl font-bold text-xs transition-colors flex items-center justify-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              <span>View Explorer</span>
            </button>

            <button
              onClick={handleRequestFaucet}
              disabled={requestingFaucet}
              className="py-3 px-4 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-2xl font-semibold text-xs transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              {requestingFaucet ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Requesting...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                  <span>Request Test POL</span>
                </>
              )}
            </button>
          </div>

          {faucetMessage && (
            <div className={`mt-4 p-3 rounded-xl flex items-center gap-2 ${
              faucetMessage.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            }`}>
              <span className="text-xs font-medium">{faucetMessage.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* EOA Balance Transfer Banner (V2 Privy Smart Account users only) */}
      {smartAccountAddress && privyUserAddress && parseFloat(eoaBalance) > 0.005 && (
        <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-3xl p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
                <svg className="w-5 h-5 text-purple-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Privy EOA Balance Detected</span>
                <span className="text-xs bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full font-mono">
                  Owner Wallet
                </span>
              </h3>
              <p className="text-white/60 text-xs max-w-xl">
                Your Privy account has <span className="text-white font-semibold">{parseFloat(eoaBalance).toFixed(4)} POL</span> deposited in its raw owner wallet. Transfer it to your sponsored Smart Account to use it for on-chain tipping.
              </p>
            </div>
            <button
              onClick={handleTransferEoa}
              disabled={transferringEoa}
              className="bg-white hover:bg-white/90 text-black px-5 py-3 rounded-2xl font-bold text-xs transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 flex-shrink-0"
            >
              {transferringEoa ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                  <span>Transferring...</span>
                </>
              ) : (
                <>
                  <span>Transfer to Smart Account</span>
                </>
              )}
            </button>
          </div>

          {transferSuccess && (
            <div className="mt-4 p-3 bg-green-500/20 text-green-400 text-xs rounded-xl">
              {transferSuccess}
            </div>
          )}
          {transferError && (
            <div className="mt-4 p-3 bg-red-500/20 text-red-400 text-xs rounded-xl">
              {transferError}
            </div>
          )}
        </div>
      )}

      {/* Wallet Address Card */}
      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mb-8">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-white">Your Web3 Address</h3>
          <span className="text-xs text-gray-400 font-mono">Polygon Amoy</span>
        </div>
        <div className="font-mono text-xs bg-black/40 border border-white/10 p-3.5 rounded-2xl mb-4 text-white/90 break-all select-all">
          {account}
        </div>
        <button
          onClick={handleCopyAddress}
          className="bg-white hover:bg-white/90 text-black px-6 py-2.5 rounded-xl text-xs font-bold transition-colors w-full flex items-center justify-center space-x-2 cursor-pointer"
        >
          {copiedAddress ? (
            <>
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Copied!</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>Copy Address</span>
            </>
          )}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="text-xl font-bold text-white mb-1">
            {loading ? '...' : tipStats.totalReceived} POL
          </div>
          <div className="text-xs text-white/60">POL Tips Received</div>
          <div className="text-[11px] text-white/40 mt-1">{tipStats.receivedCount} txs</div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="text-xl font-bold text-white mb-1">
            {loading ? '...' : tipStats.totalSent} POL
          </div>
          <div className="text-xs text-white/60">POL Tips Sent</div>
          <div className="text-[11px] text-white/40 mt-1">{tipStats.sentCount} txs</div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="text-xl font-bold text-amber-400 mb-1">
            ⚡ {sparksData.totalEarned}
          </div>
          <div className="text-xs text-white/60">Sparks Earned</div>
          <div className="text-[11px] text-white/40 mt-1">≈ ₹{(sparksData.totalEarned * 0.5).toFixed(0)} INR</div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="text-xl font-bold text-amber-300 mb-1">
            ⚡ {sparksData.totalSpent}
          </div>
          <div className="text-xs text-white/60">Sparks Tipped</div>
          <div className="text-[11px] text-white/40 mt-1">Instant • 0 Gas</div>
        </div>
      </div>

      {/* Recent Transactions Section with Tab Switcher */}
      <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 mb-5 border-b border-white/10 gap-3">
          <div>
            <h3 className="text-xl font-bold text-white">Transaction History</h3>
            <p className="text-xs text-gray-400">View in-app Sparks activity and on-chain POL transactions</p>
          </div>

          <div className="flex bg-black/40 p-1 rounded-2xl border border-white/10">
            <button
              onClick={() => setActivityTab('sparks')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activityTab === 'sparks'
                  ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              ⚡ Sparks (UPI)
            </button>
            <button
              onClick={() => setActivityTab('pol')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activityTab === 'pol'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              💎 POL (On-Chain)
            </button>
          </div>
        </div>

        {/* ─── SPARKS TRANSACTIONS TAB ─── */}
        {activityTab === 'sparks' && (
          <div>
            {sparksTransactions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-14 h-14 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
                  ⚡
                </div>
                <h4 className="text-base font-bold text-white mb-1">No Sparks Activity Yet</h4>
                <p className="text-xs text-gray-400 mb-4 max-w-sm mx-auto">
                  Buy Sparks via UPI, claim your welcome gift, or tip your favorite creators to see activity here.
                </p>
                <button
                  onClick={() => setIsSparksModalOpen(true)}
                  className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-black text-xs font-bold rounded-xl shadow-md shadow-amber-500/20 hover:from-amber-400 hover:to-yellow-400 transition-all"
                >
                  ⚡ Buy Sparks with UPI
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {sparksTransactions.map((tx, idx) => {
                  const isPositive = (tx.sparksAmount > 0 && tx.type !== 'withdrawal') || tx.toAddress?.toLowerCase() === account?.toLowerCase();
                  return (
                    <div
                      key={tx.txnid || idx}
                      className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center space-x-3.5 min-w-0">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg flex-shrink-0 ${
                          tx.type === 'payu_purchase' ? 'bg-amber-500/20 text-amber-300' :
                          tx.type === 'welcome_gift' ? 'bg-yellow-500/20 text-yellow-300' :
                          tx.type === 'withdrawal' ? 'bg-blue-500/20 text-blue-300' :
                          isPositive ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
                        }`}>
                          {tx.type === 'payu_purchase' ? '💳' :
                           tx.type === 'welcome_gift' ? '🎁' :
                           tx.type === 'withdrawal' ? '💸' :
                           isPositive ? '📥' : '📤'}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white text-sm truncate">
                            {tx.description || (
                              tx.type === 'payu_purchase' ? 'Purchased Sparks (PayU UPI)' :
                              tx.type === 'welcome_gift' ? 'Welcome Sparks Gift' :
                              tx.type === 'withdrawal' ? 'UPI Withdrawal' :
                              isPositive ? `Received Tip from ${tx.fromName || 'Fan'}` :
                              `Sent Tip to ${tx.toName || 'Creator'}`
                            )}
                          </div>
                          <div className="text-xs text-gray-400 font-mono mt-0.5">
                            {tx.timestamp ? formatRelativeTime(Math.floor(Number(tx.timestamp) / 1000)) : 'Recent'}
                            {tx.status && (
                              <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] ${
                                tx.status === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-amber-500/10 text-amber-400'
                              }`}>
                                {tx.status}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0 ml-3">
                        <div className={`font-mono font-bold text-sm ${
                          isPositive ? 'text-green-400' : 'text-amber-400'
                        }`}>
                          {isPositive ? '+' : ''}{tx.sparksAmount} ⚡
                        </div>
                        {tx.inrAmount ? (
                          <div className="text-[11px] text-gray-400">
                            ₹{tx.inrAmount} INR
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── POL ON-CHAIN TRANSACTIONS TAB ─── */}
        {activityTab === 'pol' && (
          <div>
            {transactions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-6 h-6 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <h4 className="text-base font-bold text-white mb-1">No On-Chain POL Tipping Yet</h4>
                <p className="text-xs text-gray-400 mb-4">Start tipping creators with POL on Polygon Amoy to see transactions here</p>
                <button
                  onClick={() => navigate('/explore')}
                  className="bg-white hover:bg-white/90 text-black px-5 py-2.5 rounded-xl text-xs font-bold transition-colors"
                >
                  Explore Posts
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition-colors cursor-pointer"
                    onClick={() => tx.transactionHash && window.open(getEtherscanLink(tx.transactionHash, 'tx'), '_blank')}
                  >
                    <div className="flex items-center space-x-3.5 flex-1 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                          tx.type === "received"
                            ? "bg-green-500/20 text-green-400"
                            : "bg-purple-500/20 text-purple-400"
                        }`}
                      >
                        {tx.type === "received" ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-white text-sm flex items-center space-x-2">
                          <span>{tx.type === "received" ? "Tip Received" : "Tip Sent"}</span>
                        </div>
                        <div className="text-xs text-gray-400 truncate">
                          {tx.type === "received" ? (
                            <>From: {tx.fromName || formatAddress(tx.fromAddress)}</>
                          ) : (
                            <>To: {tx.toName || formatAddress(tx.toAddress)}</>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 ml-4">
                      <div
                        className={`font-semibold text-sm ${
                          tx.type === "received" ? "text-green-400" : "text-purple-400"
                        }`}
                      >
                        {tx.type === "received" ? "+" : "-"}
                        {parseFloat(tx.amount).toFixed(4)} POL
                      </div>
                      <div className="text-xs text-gray-400">
                        {formatRelativeTime(tx.timestamp)}
                      </div>
                    </div>
                  </div>
                ))}

                {transactions.length > 5 && (
                  <div className="text-center pt-2">
                    <button
                      onClick={() => setShowAllTransactions(!showAllTransactions)}
                      className="text-xs text-purple-400 hover:text-purple-300 font-bold"
                    >
                      {showAllTransactions ? 'Show Less' : `View All (${transactions.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sparks Modal (PayU UPI Buy Flow) */}
      <SparksModal
        isOpen={isSparksModalOpen}
        onClose={() => setIsSparksModalOpen(false)}
        userAddress={account}
        onSuccess={fetchSparks}
      />

      {/* UPI QR Modal (Scan & Tip) */}
      <UpiQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        creatorAddress={account}
        creatorName={formatAddress(account)}
      />

      {/* Creator UPI Withdrawal Modal */}
      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        userAddress={account}
        currentSparks={sparksData.balance}
        onSuccess={fetchSparks}
      />
    </div>
  );
};

export default Wallet;

