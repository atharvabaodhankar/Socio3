import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { Check, AlertCircle } from 'lucide-react';

const NetworkChecker = () => {
  const { provider, chainId, isConnected } = useWeb3();
  const [networkInfo, setNetworkInfo] = useState(null);

  useEffect(() => {
    const checkNetwork = async () => {
      if (provider) {
        try {
          const network = await provider.getNetwork();
          setNetworkInfo({
            chainId: Number(network.chainId),
            name: network.name,
            isCorrect: Number(network.chainId) === 80002
          });
        } catch (error) {
          console.error('Error checking network:', error);
        }
      }
    };

    checkNetwork();
  }, [provider, chainId]);

  if (!isConnected) {
    return (
      <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-400">
        <strong className="text-white block mb-0.5">Wallet not connected</strong>
        <p>Please connect your wallet to use profile features.</p>
      </div>
    );
  }

  if (!networkInfo) {
    return (
      <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-400">
        Checking network...
      </div>
    );
  }

  return (
    <div className={`p-3 rounded-xl border text-xs ${
      networkInfo.isCorrect
        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
        : 'bg-red-500/10 border-red-500/20 text-red-300'
    }`}>
      <div className="font-semibold text-white mb-0.5">Network Status</div>
      <p className="text-zinc-400 mb-1 font-mono">
        Connected: {networkInfo.name} (Chain ID: {networkInfo.chainId})
      </p>
      {networkInfo.isCorrect ? (
        <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
          <Check className="w-3.5 h-3.5" />
          <span>Connected to Polygon Amoy Testnet</span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-red-400 font-medium">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Please switch to Polygon Amoy Testnet (Chain ID: 80002)</span>
        </div>
      )}
    </div>
  );
};

export default NetworkChecker;