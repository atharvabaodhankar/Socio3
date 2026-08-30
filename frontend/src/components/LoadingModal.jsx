import React from 'react';
import Modal from './Modal';

const LoadingModal = ({ isOpen, title = "Processing Transaction", message = "Please wait while your transaction is being processed..." }) => {
  return (
    <Modal isOpen={isOpen} onClose={() => {}} title={title} type="loading">
      <div className="flex flex-col items-center text-center px-4 py-6">
        
        {/* Minimalist Spinner */}
        <div className="relative w-16 h-16 mb-8">
          <svg className="animate-spin w-full h-full text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-10" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3"></circle>
            <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>

        <div className="space-y-3 w-full">
          <h4 className="text-xl font-semibold text-white tracking-tight">{message}</h4>
          <p className="text-sm text-white/50 font-medium">Please do not close this window</p>
        </div>

        <div className="w-full mt-8 pt-6 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-white/40">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <p>Secured by Ethereum</p>
        </div>
      </div>
    </Modal>
  );
};

export default LoadingModal;