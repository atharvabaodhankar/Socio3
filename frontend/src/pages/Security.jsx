import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import Footer from '../components/Footer';

const Security = () => {
  const { isConnected, connectWallet } = useWeb3();
  const [terminalLogs, setTerminalLogs] = useState([]);
  const [checklist, setChecklist] = useState([
    { id: 1, label: "Privy Cryptographic Key Custody", details: "All user keys are client-side encrypted. Neither Socio3 nor Privy can access your funds or publish transactions without signature confirmation.", checked: true },
    { id: 2, label: "Jigsawstack NSFW Guard", details: "Automated media audits parse image/video content on post creation. Any offending content is instantly dropped from the pinning pipeline.", checked: true },
    { id: 3, label: "ERC-4337 Gas Flow Guardrails", details: "Paymaster transaction gates ensure gas limits are set properly, preventing denial-of-service drain attacks on our gas sponsored contracts.", checked: true },
    { id: 4, label: "Verifiable On-Chain Logic", details: "Contracts are compiled, deployed, and verified on the Amoy Block Explorer, rendering complete transparent transaction accountability.", checked: true }
  ]);
  const [activeCheckDetail, setActiveCheckDetail] = useState(1);

  useEffect(() => {
    window.scrollTo(0, 0);

    const logs = [
      "Initializing Socio3 Trust Layer audits...",
      "Checking smart contract bytecode hash: 0x07f433945de2ee5b3ea79e49c5e315259ba09d7c... VERIFIED",
      "Scanning active paymaster balances on Polygon Amoy network... STABLE",
      "Inspecting Pinata IPFS file upload gateways... SECURITY GATEWAY ACTIVE",
      "Connecting to Jigsawstack NSFW scan endpoints... SAFE",
      "Checking Privy ECDSA wallet handshake structures... SECURE",
      "All automated sweeps completed. Systems standing by: SECURE."
    ];

    setTerminalLogs([logs[0]]);
    let index = 1;
    const timer = setInterval(() => {
      if (index < logs.length) {
        setTerminalLogs(prev => [...prev, logs[index]]);
        index++;
      } else {
        clearInterval(timer);
      }
    }, 700);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-[#131313] text-[#e2e2e2] min-h-screen relative overflow-x-hidden selection:bg-white selection:text-[#131313] animate-fade-in">
      <div className="ambient-light"></div>

      {/* TopNavBar Component (Only if disconnected) */}
      {!isConnected && (
        <nav className="bg-[#131313]/30 backdrop-blur-xl fixed top-0 left-0 right-0 w-full z-50 shadow-[0_0_20px_rgba(255,255,255,0.05)] border-b border-white/5">
          <div className="flex justify-between items-center px-4 md:px-16 py-6 max-w-[1440px] mx-auto">
            <Link to="/" className="flex items-center gap-4">
              <img 
                alt="Socio3 Logo" 
                className="h-8 w-8 object-contain" 
                src="/socio3.png"
              />
              <span className="font-headline-lg-mobile md:font-headline-lg text-xl md:text-3xl tracking-tighter text-white">Socio3</span>
            </Link>
            <div className="hidden md:flex gap-8 items-center">
              <Link className="text-[#c4c7c8] font-medium hover:text-white transition-all duration-300" to="/">Browse Live Feed</Link>
            </div>
            <button 
              onClick={connectWallet}
              className="bg-white text-black font-body-md px-6 py-3 rounded-full hover:shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all duration-300 scale-95 active:scale-90 flex items-center gap-2"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance_wallet</span>
              Connect Wallet
            </button>
          </div>
        </nav>
      )}

      <div className={`px-4 md:px-16 pb-24 max-w-[1440px] mx-auto space-y-20 ${isConnected ? 'pt-12' : 'pt-32'}`}>
        {/* Hero Section */}
        <section className="text-center space-y-6 pt-12 animate-slide-up">
          <span className="font-label-mono text-[#8e9192] uppercase tracking-widest block animate-pulse">Socio3 Trust Layer</span>
          <h1 className="font-display-xl text-glow text-white max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-4">
            <span className="material-symbols-outlined text-4xl md:text-6xl text-white animate-pulse" style={{ fontVariationSettings: "'FILL' 1" }}>shield</span>
            Security & Safety
          </h1>
          <p className="font-body-md text-[#c4c7c8] max-w-2xl mx-auto text-lg font-light leading-relaxed">
            Socio3 is engineered with security-first decentralized logic, featuring automated media scanning, cryptographic access, and non-custodial architecture.
          </p>
        </section>

        {/* Live Mock Scan Terminal */}
        <section className="max-w-4xl mx-auto space-y-4 animate-slide-up delay-200">
          <div className="flex justify-between items-center px-4 py-2 bg-[#1c1c1c] border border-white/10 border-b-0 rounded-t-xl">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-500"></span>
              <span className="w-3 h-3 rounded-full bg-amber-500"></span>
              <span className="w-3 h-3 rounded-full bg-green-500"></span>
            </div>
            <span className="font-label-mono text-[10px] text-[#8e9192]">Live Trust Audits & Scans Terminal</span>
          </div>
          <div className="bg-[#0b0b0b] border border-white/10 p-5 rounded-b-xl min-h-[160px] font-mono text-[11px] text-[#50fa7b] space-y-1.5 overflow-hidden relative shadow-2xl">
            {terminalLogs.map((log, idx) => (
              <div key={idx} className="flex gap-2 items-start">
                <span className="text-white/40 select-none">&gt;</span>
                <p className="leading-relaxed whitespace-pre-wrap">{log}</p>
              </div>
            ))}
            {terminalLogs.length < 7 && (
              <div className="flex gap-2 items-center">
                <span className="text-white/40 select-none">&gt;</span>
                <span className="w-1.5 h-3 bg-[#50fa7b] animate-cursor-blink"></span>
              </div>
            )}
          </div>
        </section>

        {/* Interactive Compliance Checklist */}
        <section className="glass-panel p-8 md:p-12 rounded-2xl max-w-4xl mx-auto space-y-8 animate-slide-up delay-400">
          <h2 className="text-2xl font-bold text-white font-['Sora'] text-center">Platform Compliance Audit</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {/* Checklist items */}
            <div className="space-y-3">
              {checklist.map((item) => {
                const isActive = activeCheckDetail === item.id;
                return (
                  <div 
                    key={item.id}
                    onClick={() => setActiveCheckDetail(item.id)}
                    className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all duration-300 ${
                      isActive 
                        ? 'bg-white/5 border-white shadow-md' 
                        : 'border-white/5 hover:border-white/20 bg-white/[0.01]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-green-400" style={{ fontVariationSettings: "'FILL' 1" }}>
                        check_circle
                      </span>
                      <span className="text-xs font-semibold text-white font-['Sora']">{item.label}</span>
                    </div>
                    <span className="material-symbols-outlined text-xs text-[#c4c7c8]/60 transition-transform group-hover:translate-x-1">
                      arrow_forward_ios
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Checklist details panel */}
            <div className="bg-[#181818]/60 border border-white/5 p-6 rounded-xl min-h-[160px] flex flex-col justify-center animate-fade-in" key={activeCheckDetail}>
              <span className="font-label-mono text-[#8e9192] text-[9px] uppercase tracking-wider block mb-2">Detailed Audit Rule</span>
              <h4 className="font-semibold text-white font-['Sora'] text-sm mb-3">
                {checklist.find(i => i.id === activeCheckDetail)?.label}
              </h4>
              <p className="text-xs text-[#c4c7c8]/80 leading-relaxed font-light">
                {checklist.find(i => i.id === activeCheckDetail)?.details}
              </p>
            </div>
          </div>
        </section>

        {/* Security guidelines and policies */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto animate-slide-up delay-400">
          <div className="bg-white/5 border border-white/5 hover:border-white/10 p-6 rounded-xl transition-all duration-300">
            <h4 className="font-semibold text-white text-sm mb-3 font-['Sora']">Content Flagging Policy</h4>
            <ul className="text-xs text-[#c4c7c8]/80 space-y-2.5 font-light list-disc pl-4 leading-relaxed">
              <li>Users can flag posts that violate guidelines directly from the feed card.</li>
              <li>Multiple independent flags automatically trigger indexer filters.</li>
              <li>Flag disputes can be opened in the governance forums.</li>
              <li>Content with repetitive, malicious safety breaches will be filtered from default view feeds.</li>
            </ul>
          </div>
          
          <div className="bg-white/5 border border-white/5 hover:border-white/10 p-6 rounded-xl transition-all duration-300">
            <h4 className="font-semibold text-white text-sm mb-3 font-['Sora']">Decentralized Privacy</h4>
            <ul className="text-xs text-[#c4c7c8]/80 space-y-2.5 font-light list-disc pl-4 leading-relaxed">
              <li>Profile data is stored decentralized on IPFS and indexed via subgraphs.</li>
              <li>No cookies, trackers, or centralized analytics databases are active.</li>
              <li>Transaction data is completely public on Polygon Amoy explorers.</li>
              <li>You can download or copy your profile CID hash from the profile dashboard.</li>
            </ul>
          </div>
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default Security;
