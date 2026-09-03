import React from 'react';
import Modal from './Modal';
import VideoLoader from './VideoLoader';

const LoadingModal = ({ isOpen, title = "Processing Transaction", message = "Please wait while your transaction is being processed..." }) => {
  return (
    <Modal isOpen={isOpen} onClose={() => {}} title={title} type="loading">
      <div className="flex flex-col items-center text-center px-4 py-4">
        
        {/* Square Video Loader */}
        <div className="mb-6 flex justify-center">
          <VideoLoader size="lg" />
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