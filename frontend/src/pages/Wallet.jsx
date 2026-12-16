import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useWeb3 } from "../context/Web3Context";
import { ethers } from "ethers";
import { 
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
  Clock,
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
import SparksAmount, { SparksIcon } from "../components/SparksAmount";
import { formatInr, sparksToInr } from "../utils/sparks";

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
      fetchSparks(true);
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
    } else if (paymentStatus === 'pending') {
      setPaymentFeedback({
        type: 'pending',
        title: 'Confirming Payment',
        message: msg ? decodeURIComponent(msg) : 'We are confirming your payment with PayU. Your Sparks will appear here once it clears.',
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
    } else if (account) {
      fetchSparks();
    }
    if (account) {
      const unsub = subscribeToSparks(account, (data) => {
        setSparksData(data);
      });
      return () => unsub();
    }
  }, [isConnected, provider, account]);

  const fetchAllData = async (force = false) => {
    setLoading(true);
    await Promise.all([
      fetchBalance(),
      fetchTipStats(),
      fetchTransactions(),
      fetchWelcomeGift(),
      fetchSparks(force)
    ]);
    setLoading(false);
  };

  // force: skip the short shared cache, e.g. right after a tip or purchase
  const fetchSparks = async (force = false) => {
    if (!account) return;
    try {
      const sData = await fetchSparksBalance(account, { force });
      setSparksData(sData);
      const txs = await fetchSparksTransactions(account, { force });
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
      fetchSparks(true);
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
    fetchAllData(true);
  };

  const displayedTransactions = showAllTransactions 
    ? transactions 
    : transactions.slice(0, 5);

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mb-5 text-white/60">
          <WalletIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-white tracking-tight">
          Connect Wallet to View Account
        </h2>
        <p className="text-white/60 max-w-sm mb-6 text-sm leading-relaxed">
          Connect your Web3 smart account or Privy login to view balances, in-app Sparks, and transaction history.
        </p>
        <div className="w-full max-w-xs">
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  const primaryButtonClass = 'bg-white hover:bg-white/90 text-black font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const secondaryButtonClass = 'bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const cardClass = 'bg-white/5 border border-white/10 rounded-2xl';
  const rowClass = 'flex items-center justify-between gap-3 p-4 rounded-xl bg-white/5 border border-white/10 transition-colors';
  const tabClass = (active) => `px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
    active ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
  }`;
  const statusPill = (status) => {
    if (status === 'success' || status === 'completed') {
      return { label: 'Completed', className: 'text-emerald-400 bg-emerald-500/10' };
    }
    if (status === 'failed' || status === 'rejected') {
      return { label: 'Failed', className: 'text-red-400 bg-red-500/10' };
    }
    if (status === 'pending' || status === 'processing' || status === 'pending_review') {
      return { label: 'Processing', className: 'text-white/60 bg-white/10' };
    }
    return { label: status, className: 'text-white/60 bg-white/10' };
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 mb-8 pb-6 border-b border-white/10">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Account &amp; Balances</h1>
          <p className="text-white/60 text-sm mt-1">
            Manage your in-app Sparks and Polygon Amoy on-chain balances
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className={`${secondaryButtonClass} px-4 py-2 shrink-0`}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* PayU Payment Feedback Banner */}
      {paymentFeedback && (
        <div className={`p-4 rounded-2xl border mb-6 flex items-start justify-between gap-3 ${
          paymentFeedback.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/20'
            : paymentFeedback.type === 'pending'
            ? 'bg-white/5 border-white/10'
            : 'bg-red-500/10 border-red-500/20'
        }`}>
          <div className="flex items-start gap-3">
            {paymentFeedback.type === 'success' ? (
              <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : paymentFeedback.type === 'pending' ? (
              <Clock className="w-5 h-5 text-white/60 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-sm font-semibold text-white">{paymentFeedback.title}</div>
              <div className="text-sm text-white/80 mt-0.5">{paymentFeedback.message}</div>
              {paymentFeedback.txnid && (
                <div className="text-xs font-mono text-white/60 mt-1">
                  Txn ID: {paymentFeedback.txnid}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setPaymentFeedback(null)}
            className="text-sm text-white/60 hover:text-white shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Welcome Gift Banner */}
      {!sparksData.welcomeClaimed && (
        <div className={`${cardClass} p-5 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4`}>
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-white">Claim 50 Welcome Sparks</h3>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                  {formatInr(sparksToInr(50))} value
                </span>
              </div>
              <p className="text-sm text-white/60 mt-1 max-w-xl">
                Free tipping credits to get you started. Tip creators instantly with zero gas fees.
              </p>
            </div>
          </div>
          <button
            onClick={handleClaimWelcome}
            disabled={claimingWelcome}
            className={`${primaryButtonClass} px-5 py-3 shrink-0`}
          >
            {claimingWelcome ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Claiming...</span>
              </>
            ) : (
              <span>Claim 50 Sparks</span>
            )}
          </button>
          {welcomeMessage && (
            <div className={`mt-2 text-sm font-medium ${
              welcomeMessage.type === 'success' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {welcomeMessage.text}
            </div>
          )}
        </div>
      )}

      {/* Balance Cards: Sparks + POL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">

        {/* CARD 1: Sparks */}
        <div className={`${cardClass} p-6 flex flex-col justify-between`}>
          <div>
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white">
                  <SparksIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Sparks Balance</div>
                  <div className="text-xs text-white/40">In-app tipping credits</div>
                </div>
              </div>
              <span className="text-xs text-white/60 bg-white/5 px-2 py-1 rounded-lg border border-white/10 shrink-0">
                100 Sparks = ₹50
              </span>
            </div>

            <div className="text-4xl font-bold text-white tracking-tight">
              {sparksData.balance.toLocaleString()} <span className="text-base font-medium text-white/60">Sparks</span>
            </div>

            <div className="text-sm text-white/60 mt-1 mb-6">
              ≈ {formatInr(sparksToInr(sparksData.balance))}
            </div>

            {/* Sub-metrics */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                <div className="text-xs text-white/60 mb-1">Total earned</div>
                <div className="text-base font-semibold text-white">
                  {sparksData.totalEarned.toLocaleString()} Sparks
                </div>
              </div>
              <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                <div className="text-xs text-white/60 mb-1">Total spent</div>
                <div className="text-base font-semibold text-white">
                  {sparksData.totalSpent.toLocaleString()} Sparks
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setIsSparksModalOpen(true)}
              className={`${primaryButtonClass} py-3 px-2`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Buy</span>
            </button>

            <button
              onClick={() => setIsWithdrawModalOpen(true)}
              className={`${secondaryButtonClass} py-3 px-2`}
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span>Withdraw</span>
            </button>

            <button
              onClick={() => setIsQrModalOpen(true)}
              className={`${secondaryButtonClass} py-3 px-2`}
            >
              <QrCode className="w-4 h-4" />
              <span>Pay QR</span>
            </button>
          </div>
        </div>

        {/* CARD 2: POL */}
        <div className={`${cardClass} p-6 flex flex-col justify-between`}>
          <div>
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">POL Balance</div>
                  <div className="text-xs text-white/40">Polygon Amoy (Chain ID 80002)</div>
                </div>
              </div>
              <span className="text-xs text-white/60 bg-white/5 px-2 py-1 rounded-lg border border-white/10 shrink-0">
                Testnet token
              </span>
            </div>

            <div className="text-4xl font-bold text-white tracking-tight">
              {parseFloat(balance).toFixed(4)} <span className="text-base font-medium text-white/60">POL</span>
            </div>

            <div className="text-sm text-white/60 mt-1 mb-6">
              Smart account (gasless) balance
            </div>

            {/* Privy EOA */}
            <div className="p-4 bg-white/5 border border-white/10 rounded-xl mb-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-white/60">Privy owner wallet (EOA)</span>
                <span className="text-sm font-medium text-white">{parseFloat(eoaBalance).toFixed(4)} POL</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => window.open(getEtherscanLink(account), '_blank')}
              className={`${secondaryButtonClass} py-3 px-3`}
            >
              <ExternalLink className="w-4 h-4" />
              <span>Explorer</span>
            </button>

            <button
              onClick={handleRequestFaucet}
              disabled={requestingFaucet}
              className={`${primaryButtonClass} py-3 px-3`}
            >
              {requestingFaucet ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Requesting...</span>
                </>
              ) : (
                <span>Request 0.5 POL</span>
              )}
            </button>
          </div>
          {faucetMessage && (
            <div className={`mt-2 text-sm font-medium ${
              faucetMessage.type === 'success' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {faucetMessage.text}
            </div>
          )}
        </div>
      </div>

      {/* EOA Balance Transfer Banner */}
      {smartAccountAddress && privyUserAddress && parseFloat(eoaBalance) > 0.005 && (
        <div className={`${cardClass} p-5 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-3`}>
          <div>
            <div className="text-sm font-semibold text-white">
              Owner wallet has {parseFloat(eoaBalance).toFixed(4)} POL
            </div>
            <p className="text-white/60 text-sm mt-0.5">
              Move it into your smart account to use it for gasless actions.
            </p>
          </div>
          <button
            onClick={handleTransferEoa}
            disabled={transferringEoa}
            className={`${primaryButtonClass} px-4 py-2.5 shrink-0`}
          >
            {transferringEoa ? "Transferring..." : "Move to Smart Account"}
          </button>
          {transferSuccess && <div className="text-sm text-emerald-400">{transferSuccess}</div>}
          {transferError && <div className="text-sm text-red-400">{transferError}</div>}
        </div>
      )}

      {/* Address Card */}
      <div className={`${cardClass} p-5 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="min-w-0">
          <div className="text-sm font-medium text-white/60">Smart Account Address</div>
          <div className="font-mono text-sm text-white select-all break-all mt-1">
            {account}
          </div>
        </div>
        <button
          onClick={handleCopyAddress}
          className={`${secondaryButtonClass} px-4 py-2 shrink-0`}
        >
          {copiedAddress ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copy Address</span>
            </>
          )}
        </button>
      </div>

      {/* Transaction History */}
      <div className={`${cardClass} p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 mb-5 border-b border-white/10 gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white tracking-tight">Transaction History</h3>
            <p className="text-sm text-white/60">In-app Sparks and on-chain POL transfers</p>
          </div>

          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 self-start sm:self-auto">
            <button
              onClick={() => setActivityTab('sparks')}
              className={tabClass(activityTab === 'sparks')}
            >
              Sparks
            </button>
            <button
              onClick={() => setActivityTab('pol')}
              className={tabClass(activityTab === 'pol')}
            >
              POL
            </button>
          </div>
        </div>

        {/* ─── TAB: SPARKS ─── */}
        {activityTab === 'sparks' && (
          <div>
            {sparksTransactions.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3 text-white/40">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="text-sm font-semibold text-white mb-1">No Sparks activity yet</div>
                <p className="text-sm text-white/60 mb-4 max-w-xs mx-auto">
                  Buy Sparks with UPI or claim your welcome gift to see transactions here.
                </p>
                <div className="flex justify-center">
                  <button
                    onClick={() => setIsSparksModalOpen(true)}
                    className={`${primaryButtonClass} px-4 py-2.5`}
                  >
                    Buy Sparks
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {sparksTransactions.map((tx, idx) => {
                  const isTip = tx.type === 'tip';
                  const isWithdrawal = tx.type === 'withdrawal' || tx.type === 'upi_withdrawal' || tx.type === 'withdraw';
                  const isPurchase = tx.type === 'payu_purchase' || tx.type === 'payu_upi' || tx.type === 'payu_sandbox_simulation';
                  const isPositive = isTip
                    ? (tx.toAddress?.toLowerCase() === account?.toLowerCase())
                    : isWithdrawal
                      ? false
                      : (Number(tx.sparksAmount) > 0);
                  const displaySparks = Math.abs(Number(tx.sparksAmount) || 0);
                  const pill = tx.status ? statusPill(tx.status) : null;

                  const defaultDescription = () => {
                    if (isPurchase) {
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
                      className={`${rowClass} ${
                        isWithdrawal ? 'cursor-pointer hover:bg-white/10 hover:border-white/20' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/80 shrink-0">
                          {isPurchase ? <CreditCard className="w-4 h-4" /> :
                           tx.type === 'welcome_gift' ? <Sparkles className="w-4 h-4" /> :
                           isWithdrawal ? <ArrowDownToLine className="w-4 h-4" /> :
                           isPositive ? <ArrowDownLeft className="w-4 h-4" /> :
                           <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white flex items-center gap-2 min-w-0">
                            <span className="truncate">{tx.description || defaultDescription()}</span>
                            {isWithdrawal && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/80 border border-white/10 shrink-0">
                                <Receipt className="w-3 h-3" />
                                <span>Receipt</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-white/40 mt-1 flex items-center gap-2">
                            <span>{tx.timestamp ? formatRelativeTime(Math.floor(Number(tx.timestamp) / 1000)) : 'Recent'}</span>
                            {pill && (
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${pill.className}`}>
                                {pill.label}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 ml-3">
                        <SparksAmount
                          value={displaySparks}
                          prefix={isPositive ? '+' : '-'}
                          className={`text-sm font-semibold ${isPositive ? 'text-emerald-400' : 'text-white'}`}
                        />
                        {tx.inrAmount ? (
                          <div className="text-xs text-white/40 mt-0.5">
                            {formatInr(Math.abs(Number(tx.inrAmount)))}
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
                <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3 text-white/40">
                  <Coins className="w-6 h-6" />
                </div>
                <div className="text-sm font-semibold text-white mb-1">No POL transactions yet</div>
                <p className="text-sm text-white/60">
                  On-chain POL tips and transfers will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {displayedTransactions.map((tx) => (
                  <div
                    key={tx.id || tx.hash}
                    className={rowClass}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/80 shrink-0">
                        {tx.type === 'received' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {tx.type === 'received' ? `Received from ${tx.from}` : `Sent to ${tx.to}`}
                        </div>
                        <div className="text-xs text-white/40 mt-1">
                          {formatRelativeTime(tx.timestamp)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <div className={`text-sm font-semibold ${
                        tx.type === 'received' ? 'text-emerald-400' : 'text-white'
                      }`}>
                        {tx.type === 'received' ? '+' : '-'}{tx.amount} POL
                      </div>
                      {tx.hash && (
                        <a
                          href={getEtherscanLink(tx.hash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-white/60 hover:text-white flex items-center gap-1 justify-end mt-0.5"
                        >
                          <span>View</span>
                          <ExternalLink className="w-3 h-3" />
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
          fetchSparks(true);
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
          fetchSparks(true);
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
