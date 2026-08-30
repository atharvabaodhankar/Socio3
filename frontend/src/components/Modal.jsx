import React from 'react';
import { createPortal } from 'react-dom';

const Modal = ({ isOpen, onClose, title, children, type = 'default' }) => {
  if (!isOpen) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Type-based accent colors (optional top border glow)
  const accentGlow = 
    type === 'success' ? 'bg-gradient-to-r from-emerald-500 to-emerald-300' :
    type === 'error' ? 'bg-gradient-to-r from-red-500 to-red-300' :
    type === 'loading' ? 'bg-gradient-to-r from-white via-white/50 to-white' :
    'bg-white/20';

  return createPortal(
    <div 
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200" 
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-md bg-[#0a0a0a]/95 backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,1)] overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Top Accent Line */}
        <div className={`absolute top-0 left-0 right-0 h-1 ${accentGlow} ${type === 'loading' ? 'animate-pulse' : ''}`}></div>

        <div className="flex items-center justify-between px-8 py-6 border-b border-white/5">
          <h3 className="text-xl font-['Sora'] font-semibold text-white tracking-tight">{title}</h3>
          <button 
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-8">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;