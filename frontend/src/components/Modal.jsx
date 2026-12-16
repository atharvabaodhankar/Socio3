import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  type = 'default',
  maxWidth = 'max-w-md',
  dismissible = true,
}) => {
  const rootRef = useRef(null);

  // Close on Escape. Only the top-most open modal reacts, so a modal opened
  // on top of another (e.g. Get Sparks over Support Creator) closes first.
  useEffect(() => {
    if (!isOpen || !dismissible) return;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      const openModals = document.querySelectorAll('[data-socio3-modal]');
      if (openModals[openModals.length - 1] === rootRef.current) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dismissible, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleBackdropClick = (e) => {
    // The modal is portaled to <body>, but React still bubbles its clicks to
    // the component that rendered it (e.g. a PostCard). Keep them in here.
    e.stopPropagation();
    if (dismissible && e.target === e.currentTarget) {
      onClose?.();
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
      ref={rootRef}
      data-socio3-modal=""
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
      onClick={handleBackdropClick}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div className={`relative w-full ${maxWidth} max-h-[calc(100dvh-2rem)] flex flex-col bg-[#0a0a0a]/95 backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,1)] overflow-hidden animate-in zoom-in-95 duration-300`}>

        {/* Top Accent Line */}
        <div className={`absolute top-0 left-0 right-0 h-1 ${accentGlow} ${type === 'loading' ? 'animate-pulse' : ''}`}></div>

        <div className="flex items-start justify-between gap-4 px-6 py-5 sm:px-8 sm:py-6 border-b border-white/5 shrink-0">
          <div className="min-w-0">
            <h3 className="text-xl font-['Sora'] font-semibold text-white tracking-tight">{title}</h3>
            {subtitle && (
              <p className="text-sm text-white/60 mt-1">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Close"
            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;
