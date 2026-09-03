import React from 'react';
import { useWeb3 } from '../context/Web3Context';

const ConnectWalletButton = ({ showText = true, forceShowTextOnHover = false }) => {
  const { 
    account, 
    isConnecting, 
    connectWallet, 
    disconnectWallet, 
    switchToCorrectNetwork,
    formatAddress,
    isCorrectNetwork,
    isConnected,
    createWallet,
    isCreatingWallet
  } = useWeb3();

  if (isConnected) {
    return (
      <div className={`flex items-center ${showText ? 'space-x-3 w-full' : 'flex-col space-y-3 group-hover:flex-row group-hover:space-y-0 group-hover:space-x-3 w-full'}`}>
        {!isCorrectNetwork && (showText || forceShowTextOnHover) && (
          <button
            onClick={switchToCorrectNetwork}
            className={`bg-orange-500/20 border border-orange-500/40 text-orange-400 px-3 py-1.5 rounded-xl text-sm font-semibold hover:bg-orange-500/30 transition-all flex items-center gap-2 whitespace-nowrap ${!showText && forceShowTextOnHover ? 'hidden group-hover:flex' : ''}`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            Switch to Amoy
          </button>
        )}
        
        {/* Wallet Status / Address Indicator */}
        <div 
          onClick={() => { if (!account && createWallet) createWallet(); }}
          className={`bg-white/5 border border-white/10 rounded-xl flex items-center transition-all ${!account ? 'cursor-pointer hover:bg-white/10' : ''} ${showText ? 'px-4 py-2 space-x-3 flex-1 justify-center' : 'p-3 group-hover:px-4 group-hover:py-2 group-hover:space-x-3 group-hover:flex-1 group-hover:justify-start'}`}
        >
          <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${account ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-purple-500 animate-pulse shadow-[0_0_10px_rgba(168,85,247,0.5)]'}`}></div>
          {(showText || forceShowTextOnHover) && (
            <span className={`text-sm font-mono text-white/80 font-medium ${!showText && forceShowTextOnHover ? 'hidden group-hover:block' : ''}`}>
              {account ? formatAddress(account) : (isCreatingWallet ? 'Creating Wallet...' : 'Create Wallet')}
            </span>
          )}
        </div>

        {/* Clear Logout Button */}
        <button
          onClick={disconnectWallet}
          className={`rounded-xl text-white/60 hover:text-white hover:bg-red-500/20 hover:border-red-500/30 border border-transparent transition-all duration-200 flex items-center justify-center gap-2 ${
            showText 
              ? 'px-4 py-2 bg-white/5 border-white/10 font-semibold text-sm' 
              : 'p-3 group-hover:px-3 group-hover:py-2 group-hover:bg-white/5 group-hover:border-white/10'
          }`}
          title="Logout / Disconnect"
        >
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          {(showText || forceShowTextOnHover) && (
            <span className={`text-sm font-medium ${!showText && forceShowTextOnHover ? 'hidden group-hover:block' : ''}`}>
              Logout
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={connectWallet}
      disabled={isConnecting}
      className={`${showText ? 'px-6 py-2.5 btn-primary' : 'p-3 bg-white/10 group-hover:px-6 group-hover:py-2.5 group-hover:btn-primary'} rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none transition-all duration-200 hover:bg-white/20 w-full`}
      title={!showText ? "Connect Wallet" : ""}
    >
      <div className="flex items-center justify-center space-x-2">
        <svg className="w-7 h-7 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        {(showText || forceShowTextOnHover) && (
           <span className={`whitespace-nowrap ${!showText && forceShowTextOnHover ? 'hidden group-hover:block' : ''}`}>
             {isConnecting ? 'Connecting...' : 'Connect Wallet'}
           </span>
        )}
      </div>
    </button>
  );
};

export default ConnectWalletButton;