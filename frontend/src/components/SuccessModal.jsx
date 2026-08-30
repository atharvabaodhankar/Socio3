import React from 'react';
import Modal from './Modal';

const SuccessModal = ({ isOpen, onClose, title = "Success!", message, txHash }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} type="success">
      <div className="flex flex-col items-center text-center">
        
        {/* Animated Check Icon */}
        <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
          <div className="absolute inset-0 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-full animate-pulse"></div>
          <svg className="w-10 h-10 text-emerald-400 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <p className="text-lg text-white mb-6 leading-relaxed font-medium">{message}</p>
        
        {txHash && (
          <div className="w-full mb-8 text-left">
            <p className="text-sm font-medium text-white/60 mb-2 uppercase tracking-wider">Transaction Hash</p>
            <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl text-emerald-400 font-mono text-sm break-all">
              {txHash}
            </div>
          </div>
        )}

        <button 
          onClick={onClose}
          className="w-full bg-white hover:bg-white/90 text-black font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)]"
        >
          Continue
        </button>
      </div>
    </Modal>
  );
};

export default SuccessModal;