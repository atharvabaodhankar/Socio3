import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useWeb3 } from "../context/Web3Context";
import { ethers } from "ethers";
import { 
  Zap, 
  Coins, 
  QrCode, 
  ArrowDownToLine, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Wallet as WalletIcon, 
  ExternalLink, 
  Copy, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  AlertCircle, 
  RefreshCw, 
  CreditCard, 
  ArrowRight,
  TrendingUp,
  Receipt,
  Layers
} from "lucide-react";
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
  fetchSparksTransactions,
  notifySparksUpdated
} from "../services/sparksService";
import ConnectWalletButton from "../components/ConnectWalletButton";
import SparksModal from "../components/SparksModal";
import UpiQrModal from "../components/UpiQrModal";
import WithdrawModal from "../components/WithdrawModal";
import PayoutReceiptModal from "../components/PayoutReceiptModal";

const Wallet = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
  const [selectedReceiptTx, setSelectedReceiptTx] = useState(null);
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState(null);
  const [activityTab, setActivityTab] = useState('sparks'); // 'sparks' | 'pol'

  // Payment feedback banner from PayU return
  const [paymentFeedback, setPaymentFeedback] = useState(null);

  // Handle PayU redirect query params
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    const sparksCount = searchParams.get('sparks');
    const txnid = searchParams.get('txnid');
    const msg = searchParams.get('msg');

    if (paymentStatus === 'success') {
      setPaymentFeedback({
        type: 'success',
        title: 'Payment Successful',
        message: `Successfully purchased and credited ${sparksCount || ''} Sparks via PayU UPI.`,
        txnid
      });
      notifySparksUpdated();
      fetchSparks();
      // Clean query params from URL
      window.history.replaceState({}, '', '/wallet');
    } else if (paymentStatus === 'failed') {
      setPaymentFeedback({
        type: 'error',
        title: 'Payment Failed',
        message: msg ? decodeURIComponent(msg) : 'PayU payment was declined or cancelled.',
        txnid
      });
      window.history.replaceState({}, '', '/wallet');
    } else if (paymentStatus === 'error') {
      setPaymentFeedback({
        type: 'error',
        title: 'Payment Error',
        message: msg ? decodeURIComponent(msg) : 'An error occurred during payment processing.',
      });
      window.history.replaceState({}, '', '/wallet');
    }
  }, [searchParams]);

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
        text: 'Claimed 50 Free Welcome Sparks (₹25 value). You can now tip creators instantly with 0 gas.'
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

      const tx = await signer.sendTransaction({
        to: smartAccountAddress,
        value: ethers.parseEther(amountToTransfer.toFixed(6))
      });

      setTransferSuccess("Transfer transaction submitted. Waiting for confirmation...");
      await tx.wait();

      setTransferSuccess("Successfully transferred POL from EOA to Smart Account.");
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
        setFaucetMessage({
          type: 'success',
          text: 'Received 0.5 test POL on Polygon Amoy. Refreshing balance...'
        });
        setTimeout(() => {
          fetchBalance();
          setFaucetMessage(null);
        }, 5000);
      } else {
        setFaucetMessage({
          type: 'error',
          text: result.error || 'Failed to request test POL. Please try again later.'
        });
      }
    } catch (error) {
      setFaucetMessage({
        type: 'error',
        text: error.message || 'Failed to request test POL'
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

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center mb-5 text-zinc-400">
          <WalletIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-white tracking-tight">
          Connect Wallet to View Account
        </h2>
        <p className="text-zinc-400 max-w-sm mb-6 text-xs leading-relaxed">
          Connect your Web3 smart account or Privy login to view balances, in-app Sparks, and transaction history.
        </p>
        <div className="w-full max-w-xs">
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-zinc-900">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Account &amp; Balances</h1>
          <p className="text-zinc-400 text-xs mt-0.5">
            Manage your in-app Sparks (UPI) and Polygon Amoy on-chain balances
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 text-zinc-300 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* PayU Payment Feedback Banner */}
      {paymentFeedback && (
        <div className={`p-4 rounded-2xl border mb-6 flex items-start justify-between gap-3 ${
          paymentFeedback.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
            : 'bg-red-500/10 border-red-500/20 text-red-300'
        }`}>
          <div className="flex items-start gap-3">
            {paymentFeedback.type === 'success' ? (
              <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-xs font-bold text-white">{paymentFeedback.title}</div>
              <div className="text-xs text-zinc-300 mt-0.5">{paymentFeedback.message}</div>
              {paymentFeedback.txnid && (
                <div className="text-[11px] font-mono text-zinc-400 mt-1">
                  Txn ID: {paymentFeedback.txnid}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setPaymentFeedback(null)}
            className="text-xs text-zinc-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Welcome Gift Banner */}
      {!sparksData.welcomeClaimed && (
        <div className="bg-zinc-900/80 border border-amber-500/30 rounded-2xl p-5 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Claim 50 Welcome Sparks</h3>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  ₹25 Value
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1 max-w-xl">
                Get started with free off-chain tipping credits. Send micro-tips to creators with instant confirmation and zero gas fees.
              </p>
            </div>
          </div>
          <button
            onClick={handleClaimWelcome}
            disabled={claimingWelcome}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl transition-all shrink-0 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {claimingWelcome ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Claiming...</span>
              </>
            ) : (
              <span>Claim 50 Sparks</span>
            )}
          </button>
          {welcomeMessage && (
            <div className={`mt-2 text-xs font-medium ${
              welcomeMessage.type === 'success' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {welcomeMessage.text}
            </div>
          )}
        </div>
      )}

      {/* Primary Balance Cards Grid: Sparks (UPI) + POL (On-Chain) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
        
        {/* CARD 1: Socio3 Sparks */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white tracking-tight">Sparks Balance</div>
                  <div className="text-[10px] text-zinc-500">In-App Off-Chain Economy</div>
                </div>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-lg border border-zinc-700/60">
                100 Sparks = ₹50
              </span>
            </div>

            <div className="text-3xl font-extrabold text-white tracking-tight font-mono mb-1">
              {sparksData.balance.toLocaleString()} <span className="text-sm font-semibold text-amber-400">Sparks</span>
            </div>

            <div className="text-xs text-zinc-400 font-mono mb-5">
              ≈ ₹{(sparksData.balance * 0.5).toFixed(2)} INR
            </div>

            {/* Sub-metrics */}
            <div className="grid grid-cols-2 gap-2.5 mb-6">
              <div className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl">
                <div className="text-[11px] text-zinc-500 mb-0.5">Total Earned</div>
                <div className="text-sm font-bold text-amber-400 font-mono">
                  {sparksData.totalEarned.toLocaleString()} Sparks
                </div>
              </div>
              <div className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl">
                <div className="text-[11px] text-zinc-500 mb-0.5">Total Spent</div>
                <div className="text-sm font-bold text-zinc-300 font-mono">
                  {sparksData.totalSpent.toLocaleString()} Sparks
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setIsSparksModalOpen(true)}
              className="py-2.5 px-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Buy (UPI)</span>
            </button>

            <button
              onClick={() => setIsWithdrawModalOpen(true)}
              className="py-2.5 px-2 bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>Withdraw</span>
            </button>

            <button
              onClick={() => setIsQrModalOpen(true)}
              className="py-2.5 px-2 bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Pay QR</span>
            </button>
          </div>
        </div>

        {/* CARD 2: Polygon Amoy POL */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white tracking-tight">POL Balance</div>
                  <div className="text-[10px] text-zinc-500">Polygon Amoy (Chain ID 80002)</div>
                </div>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-lg border border-zinc-700/60">
                Testnet Token
              </span>
            </div>

            <div className="text-3xl font-extrabold text-white tracking-tight font-mono mb-1">
              {parseFloat(balance).toFixed(4)} <span className="text-sm font-semibold text-purple-400">POL</span>
            </div>

            <div className="text-xs text-zinc-400 font-mono mb-5">
              Smart Account Gasless Balance
            </div>

            {/* Privy EOA Indicator */}
            <div className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl mb-6">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500">Privy Owner (EOA):</span>
                <span className="font-mono text-zinc-200">{parseFloat(eoaBalance).toFixed(4)} POL</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => window.open(getEtherscanLink(account), '_blank')}
              className="py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Explorer</span>
            </button>

            <button
              onClick={handleRequestFaucet}
              disabled={requestingFaucet}
              className="py-2.5 px-3 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {requestingFaucet ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Requesting...</span>
                </>
              ) : (
                <span>Request 0.5 POL</span>
              )}
            </button>
          </div>
          {faucetMessage && (
            <div className={`mt-2 text-xs font-medium ${
              faucetMessage.type === 'success' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {faucetMessage.text}
            </div>
          )}
        </div>
      </div>

      {/* EOA Balance Transfer Banner */}
      {smartAccountAddress && privyUserAddress && parseFloat(eoaBalance) > 0.005 && (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>Owner EOA Balance Available ({parseFloat(eoaBalance).toFixed(4)} POL)</span>
            </div>
            <p className="text-zinc-400 text-xs mt-0.5">
              Transfer funds from raw Privy owner wallet into your Smart Account for gasless operations.
            </p>
          </div>
          <button
            onClick={handleTransferEoa}
            disabled={transferringEoa}
            className="px-3.5 py-2 bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs rounded-xl transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            {transferringEoa ? "Transferring..." : "Move to Smart Account"}
          </button>
          {transferSuccess && <div className="text-xs text-emerald-400">{transferSuccess}</div>}
          {transferError && <div className="text-xs text-red-400">{transferError}</div>}
        </div>
      )}

      {/* Web3 Address Card */}
      <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-4 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-zinc-400">Smart Account Address</div>
          <div className="font-mono text-xs text-zinc-200 select-all break-all mt-0.5">
            {account}
          </div>
        </div>
        <button
          onClick={handleCopyAddress}
          className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          {copiedAddress ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Address</span>
            </>
          )}
        </button>
      </div>

      {/* Activity & Transaction History */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-zinc-800 gap-3">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Transaction History</h3>
            <p className="text-xs text-zinc-400">View in-app Sparks and on-chain POL transfers</p>
          </div>

          <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800/80">
            <button
              onClick={() => setActivityTab('sparks')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activityTab === 'sparks'
                  ? 'bg-zinc-800 text-amber-400 shadow-sm border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sparks Activity
            </button>
            <button
              onClick={() => setActivityTab('pol')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activityTab === 'pol'
                  ? 'bg-zinc-800 text-purple-400 shadow-sm border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              POL Activity
            </button>
          </div>
        </div>

        {/* ─── TAB: SPARKS ─── */}
        {activityTab === 'sparks' && (
          <div>
            {sparksTransactions.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center mx-auto mb-2 text-zinc-500">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="text-xs font-semibold text-white mb-1">No Sparks Activity</div>
                <p className="text-[11px] text-zinc-500 mb-3 max-w-xs mx-auto">
                  Buy Sparks with UPI or claim your welcome gift to see transactions here.
                </p>
                <button
                  onClick={() => setIsSparksModalOpen(true)}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Buy Sparks
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {sparksTransactions.map((tx, idx) => {
                  const isTip = tx.type === 'tip';
                  const isWithdrawal = tx.type === 'withdrawal' || tx.type === 'upi_withdrawal' || tx.type === 'withdraw';
                  const isPositive = isTip
                    ? (tx.toAddress?.toLowerCase() === account?.toLowerCase())
                    : isWithdrawal
                      ? false
                      : (Number(tx.sparksAmount) > 0);
                  const displaySparks = Math.abs(Number(tx.sparksAmount) || 0);

                  const defaultDescription = () => {
                    if (tx.type === 'payu_purchase' || tx.type === 'payu_upi' || tx.type === 'payu_sandbox_simulation') {
                      return 'Purchased Sparks (PayU UPI)';
                    }
                    if (tx.type === 'welcome_gift') {
                      return 'Welcome Sparks Gift';
                    }
                    if (isWithdrawal) {
                      return `UPI Withdrawal (${tx.upiId || 'Bank'})`;
                    }
                    if (isTip) {
                      return isPositive
                        ? `Received Tip from ${tx.fromName || 'Fan'}`
                        : `Sent Tip to ${tx.toName || 'Creator'}`;
                    }
                    return 'Sparks Transaction';
                  };

                  return (
                    <div
                      key={tx.txnid || tx.withdrawId || `tx-${idx}`}
                      role={isWithdrawal ? "button" : undefined}
                      tabIndex={isWithdrawal ? 0 : undefined}
                      onKeyDown={(e) => {
                        if (isWithdrawal && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setSelectedReceiptTx(tx);
                        }
                      }}
                      onClick={() => {
                        if (isWithdrawal) {
                          setSelectedReceiptTx(tx);
                        }
                      }}
                      className={`flex items-center justify-between p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/60 hover:border-zinc-700 transition-all ${
                        isWithdrawal ? 'cursor-pointer hover:bg-zinc-900/70 hover:border-blue-500/30 group' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0 ${
                          tx.type === 'payu_purchase' || tx.type === 'payu_upi' || tx.type === 'payu_sandbox_simulation' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                          tx.type === 'welcome_gift' ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20' :
                          isWithdrawal ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20' :
                          isPositive ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                          'bg-zinc-800 text-zinc-300 border border-zinc-700/60'
                        }`}>
                          {tx.type === 'payu_purchase' || tx.type === 'payu_upi' || tx.type === 'payu_sandbox_simulation' ? <CreditCard className="w-4 h-4" /> :
                           tx.type === 'welcome_gift' ? <Sparkles className="w-4 h-4" /> :
                           isWithdrawal ? <ArrowDownToLine className="w-4 h-4" /> :
                           isPositive ? <ArrowDownLeft className="w-4 h-4" /> : 
                           <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white text-xs truncate flex items-center gap-2">
                            <span>{tx.description || defaultDescription()}</span>
                            {isWithdrawal && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-sans font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20 transition-colors">
                                <Receipt className="w-2.5 h-2.5" />
                                <span>Receipt</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                            {tx.timestamp ? formatRelativeTime(Math.floor(Number(tx.timestamp) / 1000)) : 'Recent'}
                            {tx.status && (
                              <span className={`ml-2 px-1.5 py-0.2 rounded text-[10px] uppercase font-bold ${
                                tx.status === 'success' || tx.status === 'completed' ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'
                              }`}>
                                {tx.status === 'completed' ? 'COMPLETED' : tx.status}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 ml-3 font-mono">
                        <div className={`font-bold text-xs ${
                          isPositive ? 'text-emerald-400' : 'text-zinc-300'
                        }`}>
                          {isPositive ? '+' : '-'}{displaySparks} Sparks
                        </div>
                        {tx.inrAmount ? (
                          <div className="text-[10px] text-zinc-500">
                            ₹{Math.abs(Number(tx.inrAmount))} INR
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

        {/* ─── TAB: POL ─── */}
        {activityTab === 'pol' && (
          <div>
            {transactions.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center mx-auto mb-2 text-zinc-500">
                  <Coins className="w-6 h-6" />
                </div>
                <div className="text-xs font-semibold text-white mb-1">No POL Transactions</div>
                <p className="text-[11px] text-zinc-500">
                  On-chain POL tips and transfers will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {displayedTransactions.map((tx) => (
                  <div
                    key={tx.id || tx.hash}
                    className="flex items-center justify-between p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/60 hover:border-zinc-700 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0 ${
                        tx.type === 'received' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-zinc-800 text-zinc-300'
                      }`}>
                        {tx.type === 'received' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-white text-xs truncate">
                          {tx.type === 'received' ? `Received from ${tx.from}` : `Sent to ${tx.to}`}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                          {formatRelativeTime(tx.timestamp)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3 font-mono">
                      <div className={`font-bold text-xs ${
                        tx.type === 'received' ? 'text-emerald-400' : 'text-zinc-300'
                      }`}>
                        {tx.type === 'received' ? '+' : '-'}{tx.amount} POL
                      </div>
                      {tx.hash && (
                        <a
                          href={getEtherscanLink(tx.hash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-purple-400 hover:underline flex items-center gap-1 justify-end"
                        >
                          <span>Scan</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <SparksModal
        isOpen={isSparksModalOpen}
        onClose={() => setIsSparksModalOpen(false)}
        userAddress={account}
        currentSparks={sparksData.balance}
        onSparksUpdated={(newBal) => {
          setSparksData(prev => ({ ...prev, balance: newBal }));
          fetchSparks();
        }}
      />

      <UpiQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        creatorAddress={account}
        creatorName="My Account"
      />

      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        userAddress={account}
        currentSparks={sparksData.balance}
        onWithdrawSuccess={(newBal) => {
          setSparksData(prev => ({ ...prev, balance: newBal }));
          fetchSparks();
        }}
      />

      <PayoutReceiptModal
        isOpen={Boolean(selectedReceiptTx)}
        onClose={() => setSelectedReceiptTx(null)}
        transaction={selectedReceiptTx}
      />
    </div>
  );
};

export default Wallet;
