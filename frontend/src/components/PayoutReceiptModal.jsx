import React, { useState } from 'react';
import {
  Check,
  Copy,
  Clock,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import Modal from './Modal';
import SparksAmount from './SparksAmount';
import { formatInr, sparksToInr } from '../utils/sparks';

const NOT_AVAILABLE = 'Not available';

const PayoutReceiptModal = ({ isOpen, onClose, transaction }) => {
  const [copiedUtr, setCopiedUtr] = useState(false);
  const [copiedTxn, setCopiedTxn] = useState(false);

  if (!isOpen || !transaction) return null;

  // Only show references the payout actually returned. Never synthesize a
  // UTR: users quote it to their bank, so a made-up one is worse than none.
  const utrReference = transaction.utr || transaction.bankRefNum || null;

  const upiId = transaction.upiId ||
    transaction.beneficiaryVpa ||
    transaction.vpa ||
    transaction.description?.match(/([a-zA-Z0-9.\-_]+@[a-zA-Z0-9.\-_]+)/)?.[1] ||
    null;

  const txnReference = transaction.txnid || transaction.withdrawId || null;

  // Amount formatting
  const sparksAbs = Math.abs(Number(transaction.sparksAmount) || 0);
  const inrAmount = transaction.inrAmount
    ? Math.abs(Number(transaction.inrAmount))
    : sparksToInr(sparksAbs);

  // Safe timestamp parser
  const getTimestampMs = (ts) => {
    if (!ts) return null;
    if (typeof ts === 'number') return ts;
    if (ts instanceof Date) return ts.getTime();
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    if (ts.seconds) return ts.seconds * 1000;
    const num = Number(ts);
    if (!isNaN(num) && num > 0) return num;
    const parsed = Date.parse(ts);
    if (!isNaN(parsed)) return parsed;
    return null;
  };

  const parsedMs = getTimestampMs(transaction.timestamp);
  const dateFormatted = parsedMs
    ? new Date(parsedMs).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : NOT_AVAILABLE;

  // Status handling
  const isFailed = transaction.status === 'failed' || transaction.status === 'rejected';
  const isPending = ['pending', 'processing', 'pending_review'].includes(transaction.status);
  const status = isFailed
    ? { label: 'Failed', icon: XCircle, className: 'bg-red-500/10 border-red-500/20 text-red-400' }
    : isPending
    ? { label: 'Processing', icon: Clock, className: 'bg-white/5 border-white/10 text-white/80' }
    : { label: 'Completed', icon: ShieldCheck, className: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' };
  const StatusIcon = status.icon;

  // Safe clipboard helper
  const copyText = async (text, onSuccess) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        onSuccess(true);
        setTimeout(() => onSuccess(false), 2000);
        return;
      }
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      onSuccess(true);
      setTimeout(() => onSuccess(false), 2000);
    } catch (err) {
      console.warn('Copy failed:', err);
    }
  };

  const CopyButton = ({ value, copied, onCopy, label }) => (
    <button
      type="button"
      onClick={() => copyText(value, onCopy)}
      className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      title={label}
      aria-label={label}
    >
      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      type={isFailed ? 'error' : isPending ? 'default' : 'success'}
      title="Payout Receipt"
      subtitle="UPI cash out"
    >
      <div className="space-y-6">
        {/* Status */}
        <div className="flex justify-center">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-medium ${status.className}`}>
            <StatusIcon className="w-4 h-4" />
            <span>{status.label}</span>
          </span>
        </div>

        {/* Amount */}
        <div className="text-center">
          <div className="text-4xl font-bold text-white tracking-tight">
            {formatInr(inrAmount)}
          </div>
          <div className="text-sm text-white/60 mt-2 flex items-center justify-center gap-2 flex-wrap">
            <SparksAmount value={sparksAbs} prefix="-" />
            <span className="text-white/20">•</span>
            <span className="text-white/40">100 Sparks = ₹50</span>
          </div>
        </div>

        {/* Details */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-white/60 text-sm shrink-0">Bank ref (UTR)</span>
            {utrReference ? (
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-white font-mono text-sm truncate select-all">{utrReference}</span>
                <CopyButton value={utrReference} copied={copiedUtr} onCopy={setCopiedUtr} label="Copy UTR" />
              </span>
            ) : (
              <span className="text-white/40 text-sm">{NOT_AVAILABLE}</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-white/60 text-sm shrink-0">UPI ID</span>
            <span className={`text-sm truncate ${upiId ? 'text-white font-medium select-all' : 'text-white/40'}`}>
              {upiId || NOT_AVAILABLE}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-white/60 text-sm shrink-0">Date</span>
            <span className="text-white text-sm">{dateFormatted}</span>
          </div>

          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-white/60 text-sm shrink-0">Transaction ID</span>
            {txnReference ? (
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-white/80 font-mono text-sm truncate">{txnReference}</span>
                <CopyButton value={txnReference} copied={copiedTxn} onCopy={setCopiedTxn} label="Copy transaction ID" />
              </span>
            ) : (
              <span className="text-white/40 text-sm">{NOT_AVAILABLE}</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-white/60 text-sm shrink-0">Method</span>
            <span className="text-white text-sm">UPI (PayU Payouts)</span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {utrReference && (
            <button
              onClick={() => copyText(utrReference, setCopiedUtr)}
              className="w-full bg-white hover:bg-white/90 text-black font-semibold py-3.5 rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedUtr ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedUtr ? 'UTR copied' : 'Copy bank UTR'}</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="w-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold py-3.5 rounded-xl transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default PayoutReceiptModal;
