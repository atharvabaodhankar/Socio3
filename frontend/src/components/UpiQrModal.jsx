import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Copy, 
  Check, 
  Share2, 
  Download
} from 'lucide-react';
import Modal from './Modal';
import { SparksIcon } from './SparksAmount';
import { formatInr, sparksToInr } from '../utils/sparks';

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
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 400, 400);
      ctx.drawImage(img, 20, 20, 360, 360);
      const a = document.createElement('a');
      a.download = `Socio3_PayQR_${creatorName.replace(/\s+/g, '_')}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const chipClass = (selected) => `py-2 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
    selected
      ? 'bg-white/10 border-white/30 text-white'
      : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
  }`;
  const secondaryButtonClass = 'py-3 px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pay QR"
      subtitle={`Scan to tip ${creatorName} with Sparks`}
    >
      <div className="space-y-5">
        {/* Printable QR Card (kept light for scanning and saving) */}
        <div 
          ref={qrRef}
          className="bg-white rounded-2xl p-5 text-black"
        >
          {/* Card Top */}
          <div className="flex items-center justify-between mb-4 border-b border-black/10 pb-3">
            <div className="flex items-center gap-2 font-bold text-sm tracking-tight">
              <span className="w-6 h-6 rounded-md bg-black flex items-center justify-center">
                <img src="/socio3.png" alt="" className="w-4 h-4" />
              </span>
              <span>Socio3 Pay</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/5 text-black/60 text-xs font-medium border border-black/10">
              <SparksIcon className="w-3 h-3" />
              <span>Sparks</span>
            </span>
          </div>

          {/* Creator */}
          <div className="flex items-center gap-3 mb-4 text-left">
            {creatorAvatar ? (
              <img
                src={creatorAvatar}
                alt={creatorName}
                className="w-10 h-10 rounded-full object-cover border border-black/10 flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-black text-white font-bold flex items-center justify-center text-sm flex-shrink-0">
                {creatorName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h4 className="font-semibold text-sm truncate">
                {creatorName}
              </h4>
              <p className="text-xs text-black/60 truncate">
                {displayHandle}
              </p>
            </div>
          </div>

          {/* QR Code */}
          <div className="p-3 rounded-xl border border-black/10 flex items-center justify-center mx-auto mb-3">
            <QRCodeSVG
              value={payUrl}
              size={180}
              level="H"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor="#000000"
            />
          </div>

          <p className="text-center text-xs text-black/60">
            {selectedSparks > 0
              ? `Requests ${selectedSparks} Sparks (${formatInr(sparksToInr(selectedSparks))})`
              : 'Scan with your camera to tip instantly'}
          </p>
        </div>

        {/* Amount Selector */}
        <div>
          <div className="text-sm font-medium text-white/60 mb-2">
            Request a specific amount
          </div>
          <div className="grid grid-cols-6 gap-2">
            {PRESET_SPARKS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setSelectedSparks(amt)}
                className={chipClass(selectedSparks === amt)}
              >
                {amt === 0 ? 'Any' : amt}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-2">
          <button onClick={handleCopy} className={secondaryButtonClass}>
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button onClick={handleDownloadQr} className={secondaryButtonClass}>
            <Download className="w-4 h-4" />
            <span>Save</span>
          </button>

          <button
            onClick={handleShare}
            className="py-3 px-2 rounded-xl bg-white hover:bg-white/90 text-black font-semibold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default UpiQrModal;
