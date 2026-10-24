import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';

const PRESET_SPARKS = [0, 25, 50, 100, 500];

const UpiQrModal = ({
  isOpen,
  onClose,
  creatorAddress,
  creatorName = 'Creator',
  creatorAvatar = null,
  creatorUsername = ''
}) => {
  const [selectedSparks, setSelectedSparks] = useState(0);
  const [copied, setCopied] = useState(false);
  const qrRef = useRef(null);

  if (!isOpen || !creatorAddress) return null;

  const displayHandle = creatorUsername ? `@${creatorUsername}` : `${creatorAddress.substring(0, 6)}...${creatorAddress.substring(creatorAddress.length - 4)}`;

  // Construct universal deep link for this creator
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://socio3.vercel.app';
  const payUrl = selectedSparks > 0
    ? `${baseUrl}/profile/${creatorAddress}?tip=sparks&amount=${selectedSparks}`
    : `${baseUrl}/profile/${creatorAddress}?tip=sparks`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Copy failed:', err);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Tip ${creatorName} on Socio3`,
          text: `Scan or click to tip ⚡ Sparks to ${creatorName} on Socio3!`,
          url: payUrl
        });
      } catch (err) {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-sm bg-zinc-950 border border-white/10 rounded-3xl p-6 shadow-2xl overflow-hidden text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow Accent */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-amber-500/15 blur-3xl pointer-events-none rounded-full" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4 relative">
          <div className="flex items-center gap-2">
            <span className="text-lg">⚡</span>
            <span className="text-sm font-bold text-white tracking-wide">
              Socio3 Pay Card
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center text-sm transition-colors"
          >
            ✕
          </button>
        </div>

        {/* UPI-Styled Card Container */}
        <div 
          ref={qrRef}
          className="bg-gradient-to-b from-white via-zinc-50 to-zinc-100 rounded-2xl p-5 text-zinc-900 shadow-xl border border-zinc-200 mb-4"
        >
          {/* Card Top Brand & Badge */}
          <div className="flex items-center justify-between mb-4 border-b border-zinc-200/80 pb-3">
            <div className="flex items-center gap-1.5 font-extrabold text-sm tracking-tight text-zinc-900">
              <span className="w-5 h-5 rounded-md bg-amber-500 flex items-center justify-center text-black text-xs">⚡</span>
              <span>Socio<span className="text-amber-600">3</span></span>
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold tracking-wide uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              <span>UPI Ready</span>
            </div>
          </div>

          {/* Creator Profile Summary */}
          <div className="flex items-center gap-3 mb-4 text-left">
            {creatorAvatar ? (
              <img
                src={creatorAvatar}
                alt={creatorName}
                className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm flex-shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-black font-extrabold flex items-center justify-center text-base border-2 border-white shadow-sm flex-shrink-0">
                {creatorName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="overflow-hidden">
              <h4 className="font-bold text-sm text-zinc-900 truncate">
                {creatorName}
              </h4>
              <p className="text-xs text-zinc-500 font-mono truncate">
                {displayHandle}
              </p>
            </div>
          </div>

          {/* QR Code Container */}
          <div className="bg-white p-3.5 rounded-xl border border-zinc-200 shadow-inner flex items-center justify-center mx-auto mb-3">
            <QRCodeSVG
              value={payUrl}
              size={180}
              level="H"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor="#09090b"
            />
          </div>

          {/* Preset Indicator */}
          {selectedSparks > 0 ? (
            <div className="text-xs font-semibold text-amber-600 bg-amber-50 py-1 px-2.5 rounded-lg border border-amber-200/60 inline-flex items-center gap-1">
              ⚡ Requesting {selectedSparks} Sparks (₹{selectedSparks * 0.5})
            </div>
          ) : (
            <div className="text-[11px] text-zinc-500">
              Scan with phone or Socio3 camera to tip instantly
            </div>
          )}
        </div>

        {/* Quick Amount Selector */}
        <div className="mb-4">
          <div className="text-[11px] text-zinc-400 font-medium mb-2 text-left">
            Request Specific Sparks:
          </div>
          <div className="flex items-center justify-between gap-1.5">
            {PRESET_SPARKS.map((amt) => {
              const isSelected = selectedSparks === amt;
              return (
                <button
                  key={amt}
                  onClick={() => setSelectedSparks(amt)}
                  className={`flex-1 py-1.5 px-1 rounded-lg text-xs font-semibold transition-all border ${
                    isSelected
                      ? 'bg-amber-500 text-black border-amber-400 shadow-sm'
                      : 'bg-white/5 text-zinc-400 border-white/10 hover:text-white'
                  }`}
                >
                  {amt === 0 ? 'Any' : `⚡${amt}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCopy}
            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/10 transition-colors flex items-center justify-center gap-1.5"
          >
            <span>{copied ? '✓ Copied' : '🔗 Copy Link'}</span>
          </button>
          <button
            onClick={handleShare}
            className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.25)]"
          >
            <span>📤 Share Card</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default UpiQrModal;
