import React from 'react';
import Modal from './Modal';

const ErrorModal = ({ isOpen, onClose, title = "Oops! Something went wrong", message, onRetry }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} type="error">
      <div className="flex flex-col items-center text-center">
        
        {/* Animated Error Icon */}
        <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
          <div className="absolute inset-0 bg-red-500/10 border-2 border-red-500/30 rounded-full animate-pulse"></div>
          <svg className="w-10 h-10 text-red-500 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>

        <p className="text-lg text-white mb-8 leading-relaxed font-medium">{message}</p>
        
        <div className="flex flex-col sm:flex-row w-full gap-3">
          {onRetry && (
            <button 
              onClick={onRetry}
              className="flex-1 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold py-3.5 rounded-xl transition-all"
            >
              Try Again
            </button>
          )}
          <button 
            onClick={onClose}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(239,68,68,0.2)] hover:shadow-[0_0_30px_rgba(239,68,68,0.4)]"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ErrorModal;