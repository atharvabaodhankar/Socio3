import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { 
  QrCode, 
  Copy, 
  Check, 
  Share2, 
  X, 
  Zap, 
  ShieldCheck,
  User,
  Download
} from 'lucide-react';

const PRESET_SPARKS = [0, 25, 50, 100, 250, 500];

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

  const displayHandle = creatorUsername 
    ? `@${creatorUsername}` 
    : `${creatorAddress.substring(0, 6)}...${creatorAddress.substring(creatorAddress.length - 4)}`;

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
          text: `Scan or click to tip Sparks to ${creatorName} on Socio3`,
          url: payUrl
        });
      } catch (err) {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  const handleDownloadQr = () => {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = 400;
      canvas.height = 400;
      ctx.fillStyle = '#f4f4f5';
      ctx.fillRect(0, 0, 400, 400);
      ctx.drawImage(img, 20, 20, 360, 360);
      const a = document.createElement('a');
      a.download = `Socio3_PayQR_${creatorName.replace(/\s+/g, '_')}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div 
        className="relative w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl overflow-hidden text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <QrCode className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white tracking-wide">
              Socio3 Creator Pay QR
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* High-Contrast Card */}
        <div 
          ref={qrRef}
          className="bg-white rounded-2xl p-5 text-zinc-950 shadow-lg border border-zinc-200 mb-4"
        >
          {/* Card Top Brand */}
          <div className="flex items-center justify-between mb-4 border-b border-zinc-100 pb-3">
            <div className="flex items-center gap-1.5 font-bold text-xs tracking-tight text-zinc-900">
              <div className="w-5 h-5 rounded-md bg-zinc-950 flex items-center justify-center text-amber-400">
                <Zap className="w-3 h-3 fill-amber-400" />
              </div>
              <span>Socio3 Pay</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold tracking-wide border border-emerald-200/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>UPI &amp; Gasless</span>
            </div>
          </div>

          {/* Creator Info */}
          <div className="flex items-center gap-2.5 mb-4 text-left">
            {creatorAvatar ? (
              <img
                src={creatorAvatar}
                alt={creatorName}
                className="w-10 h-10 rounded-full object-cover border border-zinc-200 flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-zinc-950 text-white font-bold flex items-center justify-center text-xs border border-zinc-300 flex-shrink-0">
                {creatorName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="overflow-hidden">
              <h4 className="font-bold text-xs text-zinc-900 truncate">
                {creatorName}
              </h4>
              <p className="text-[11px] text-zinc-500 font-mono truncate">
                {displayHandle}
              </p>
            </div>
          </div>

          {/* QR Code */}
          <div className="bg-zinc-50 p-3 rounded-xl border border-zinc-200 flex items-center justify-center mx-auto mb-3">
            <QRCodeSVG
              value={payUrl}
              size={170}
              level="H"
              includeMargin={false}
              bgColor="#f4f4f5"
              fgColor="#09090b"
            />
          </div>

          {/* Preset Indicator */}
          {selectedSparks > 0 ? (
            <div className="text-[11px] font-semibold text-amber-700 bg-amber-50 py-1 px-2.5 rounded-lg border border-amber-200 inline-flex items-center gap-1 font-mono">
              Requesting {selectedSparks} Sparks (₹{selectedSparks * 0.5})
            </div>
          ) : (
            <div className="text-[11px] text-zinc-500">
              Scan with camera to open instant tipping
            </div>
          )}
        </div>

        {/* Quick Amount Selector */}
        <div className="mb-4 text-left">
          <div className="text-[11px] text-zinc-400 font-medium mb-1.5">
            Embed Specific Amount:
          </div>
          <div className="grid grid-cols-6 gap-1">
            {PRESET_SPARKS.map((amt) => {
              const isSelected = selectedSparks === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSelectedSparks(amt)}
                  className={`py-1.5 px-0.5 rounded-lg text-xs font-mono font-medium transition-all border cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-black border-amber-400 font-bold'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  {amt === 0 ? 'Any' : amt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={handleCopy}
            className="py-2.5 px-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs border border-zinc-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            onClick={handleDownloadQr}
            className="py-2.5 px-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs border border-zinc-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-zinc-300" />
            <span>Save QR</span>
          </button>

          <button
            onClick={handleShare}
            className="py-2.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default UpiQrModal;
