import React from 'react';
import Modal from './Modal';

const LoadingModal = ({ isOpen, title = "Processing Transaction", message = "Please wait while your transaction is being processed..." }) => {
  return (
    <Modal isOpen={isOpen} onClose={() => {}} title={title} type="loading">
      <div className="flex flex-col items-center text-center space-y-6">
        
        {/* Beautiful Tailwind Spinner */}
        <div className="relative w-20 h-20 flex items-center justify-center">
          <div className="absolute inset-0 border-4 border-white/10 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-t-white border-r-white/50 border-b-transparent border-l-transparent rounded-full animate-spin"></div>
          <div className="w-4 h-4 bg-white rounded-full animate-pulse shadow-[0_0_15px_rgba(255,255,255,0.8)]"></div>
        </div>

        <div className="space-y-2">
          <h4 className="text-lg font-medium text-white">{message}</h4>
          <p className="text-sm text-white/50 font-body">This may take a few moments. Please don't close this window.</p>
        </div>

        <div className="w-full mt-4 p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-3 text-sm text-white/80 backdrop-blur-md">
          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 text-yellow-400">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          </div>
          <p className="text-left leading-relaxed">Your transaction is being confirmed securely on the Ethereum blockchain</p>
        </div>
      </div>
    </Modal>
  );
};

export default LoadingModal;