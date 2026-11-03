import { useState } from 'react';
import { Coins, Check, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';
import { requestTestPOLAdmin } from '../services/faucetService';

const FaucetButton = ({ userAddress, onSuccess }) => {
  const [isRequesting, setIsRequesting] = useState(false);
  const [result, setResult] = useState(null);

  const handleRequestPOL = async () => {
    if (!userAddress) return;
    
    setIsRequesting(true);
    setResult(null);
    
    try {
      const response = await requestTestPOLAdmin(userAddress);
      setResult(response);
      
      if (response.success && onSuccess) {
        onSuccess(response);
      }
    } catch (error) {
      setResult({
        success: false,
        error: error.message
      });
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <div className="bg-zinc-900/60 rounded-2xl p-4 border border-zinc-800">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white tracking-tight">Polygon Amoy Faucet</h3>
          <p className="text-xs text-zinc-400">Get test POL for on-chain gas operations</p>
        </div>
        <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
          <Coins className="w-4 h-4" />
        </div>
      </div>
      
      {result && (
        <div className={`mb-3 p-3 rounded-xl border text-xs ${
          result.success 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' 
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        }`}>
          {result.success ? (
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Successfully received {result.amount} POL</span>
              </div>
              {result.explorerUrl && (
                <a
                  href={result.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline flex items-center gap-1 shrink-0 font-mono"
                >
                  <span>Txn</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{result.error}</span>
            </div>
          )}
        </div>
      )}
      
      <button
        onClick={handleRequestPOL}
        disabled={isRequesting || !userAddress}
        className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
      >
        {isRequesting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Requesting Test POL...</span>
          </>
        ) : (
          <>
            <Coins className="w-4 h-4" />
            <span>Request 0.5 Test POL</span>
          </>
        )}
      </button>
      
      <p className="text-[11px] text-zinc-500 mt-2 text-center font-mono">
        Polygon Amoy testnet (Chain ID 80002) • 0.5 POL / request
      </p>
    </div>
  );
};

export default FaucetButton;