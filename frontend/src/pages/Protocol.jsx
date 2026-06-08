import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import Footer from '../components/Footer';

const Protocol = () => {
  const { isConnected, connectWallet } = useWeb3();
  const [hoveredStep, setHoveredStep] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const steps = [
    {
      id: 1,
      title: "AI Suggestion Engine",
      short: "Groq LLM Enrichment",
      desc: "Captions and tags are scanned in real-time. The Groq API analyzes content context to recommend relevant tags, optimize captions, and write description metadata.",
      icon: "psychology",
      badge: "Step 1"
    },
    {
      id: 2,
      title: "Content Safety Scanner",
      short: "Jigsawstack NSFW Audit",
      desc: "Uploaded images and media are routed through Jigsawstack's advanced NSFW detection models to check compliance before files touch the decentralized web.",
      icon: "verified_user",
      badge: "Step 2"
    },
    {
      id: 3,
      title: "Immutable Storage Gating",
      short: "Pinata IPFS Pinning",
      desc: "Validated media is permanently pinned on Pinata's global IPFS nodes. The cryptographic CID hash is returned, preventing server tampering or censorship.",
      icon: "cloud_done",
      badge: "Step 3"
    },
    {
      id: 4,
      title: "Blockchain Integration",
      short: "Gasless ERC-4337 Mint",
      desc: "The IPFS CID hash is anchored on the Polygon Amoy blockchain. Gas is sponsored by our paymaster client via ERC-4337 Account Abstraction wallets.",
      icon: "gavel",
      badge: "Step 4"
    },
    {
      id: 5,
      title: "Graph Indexing Protocol",
      short: "GraphQL Feed Sync",
      desc: "The Graph's decentralized indexing network listens to smart contract events. It indexes records immediately, providing high-performance query feeds.",
      icon: "hub",
      badge: "Step 5"
    }
  ];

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

      <div className={`px-4 md:px-16 pb-24 max-w-[1440px] mx-auto space-y-24 ${isConnected ? 'pt-12' : 'pt-32'}`}>
        {/* Hero Section */}
        <section className="text-center space-y-6 pt-12 animate-slide-up">
          <span className="font-label-mono text-[#8e9192] uppercase tracking-widest block animate-pulse">Socio3 Core Technology</span>
          <h1 className="font-display-xl text-white text-glow max-w-4xl mx-auto">
            Protocol Architecture
          </h1>
          <p className="font-body-md text-[#c4c7c8] max-w-2xl mx-auto text-lg font-light leading-relaxed">
            Socio3 is built on a stack of decentralized protocols, leveraging Account Abstraction, immutable storage, and high-performance graph indexing.
          </p>
        </section>

        {/* Visual Workflow/Flowchart */}
        <section className="glass-panel p-8 md:p-12 rounded-2xl max-w-5xl mx-auto space-y-12 animate-slide-up delay-200 relative">
          <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
            <span className="font-label-mono text-[10px] text-[#8e9192]">Interactive Flow</span>
          </div>

          <h2 className="font-headline-lg-mobile md:font-headline-lg text-white text-center">Decentralized Content Pipeline</h2>
          
          {/* Desktop flow connector line */}
          <div className="relative">
            {/* SVG Connector Path */}
            <div className="hidden lg:block absolute top-[45px] left-[10%] right-[10%] h-[2px] z-0">
              <svg className="w-full h-full" overflow="visible">
                <line 
                  x1="0%" 
                  y1="0" 
                  x2="100%" 
                  y2="0" 
                  stroke="rgba(255,255,255,0.08)" 
                  strokeWidth="2"
                />
                <line 
                  x1="0%" 
                  y1="0" 
                  x2="100%" 
                  y2="0" 
                  stroke="rgba(255,255,255,0.4)" 
                  strokeWidth="2"
                  className="animate-path-flow"
                />
              </svg>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 relative z-10">
              {steps.map((step, idx) => {
                const isHovered = hoveredStep === idx;
                return (
                  <div 
                    key={step.id}
                    onMouseEnter={() => setHoveredStep(idx)}
                    onMouseLeave={() => setHoveredStep(null)}
                    className={`bg-[#131313]/80 border p-6 rounded-2xl text-center cursor-pointer transition-all duration-300 ${
                      isHovered 
                        ? 'border-white bg-[#1a1a1a] shadow-[0_0_25px_rgba(255,255,255,0.1)] scale-105' 
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-4 transition-all duration-300 ${
                      isHovered ? 'bg-white text-black' : 'bg-white/5 text-white'
                    }`}>
                      <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: isHovered ? "'FILL' 1" : "'FILL' 0" }}>
                        {step.icon}
                      </span>
                    </div>
                    <span className="font-label-mono text-[10px] text-[#8e9192] block mb-1">{step.badge}</span>
                    <h4 className="font-semibold text-white text-sm mb-1">{step.title}</h4>
                    <p className="text-xs text-[#c4c7c8]/60 font-light line-clamp-2">{step.short}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed Info Panel below Flowchart */}
          <div className="border-t border-white/5 pt-8 min-h-[120px] transition-all duration-300">
            {hoveredStep !== null ? (
              <div className="text-center space-y-2 animate-fade-in">
                <span className="font-label-mono text-[#8e9192] text-xs uppercase tracking-wider">
                  {steps[hoveredStep].badge} Detail: {steps[hoveredStep].short}
                </span>
                <h3 className="text-xl font-semibold text-white font-['Sora']">{steps[hoveredStep].title}</h3>
                <p className="text-sm text-[#c4c7c8] font-light max-w-3xl mx-auto leading-relaxed">
                  {steps[hoveredStep].desc}
                </p>
              </div>
            ) : (
              <div className="text-center text-[#c4c7c8]/40 text-sm font-light italic flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-lg">touch_app</span>
                Hover over the pipeline steps above to inspect architectural mechanics.
              </div>
            )}
          </div>
        </section>

        {/* Detailed Breakdown Bento Grid */}
        <section className="space-y-8 max-w-5xl mx-auto animate-slide-up delay-400">
          <div className="text-center space-y-2">
            <span className="font-label-mono text-[#8e9192] uppercase tracking-widest text-xs">Deep Dive</span>
            <h2 className="font-headline-lg-mobile md:font-headline-lg text-white">Under the Hood</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Card 1 */}
            <div className="glass-panel p-8 rounded-2xl space-y-4 hover:bg-white/5 transition-all duration-300 border border-white/5 hover:border-white/10 group">
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>account_circle</span>
              </div>
              <h3 className="text-xl font-semibold text-white font-['Sora']">ERC-4337 Account Abstraction</h3>
              <p className="text-sm text-[#c4c7c8] font-light leading-relaxed">
                We leverage smart contract wallets (Biconomy SA Client) to provide a completely gas-sponsored user experience. User operations are verified and handled by an Amoy paymaster, bypassing the traditional need for users to acquire and hold native tokens for basic platform activities.
              </p>
            </div>

            {/* Card 2 */}
            <div className="glass-panel p-8 rounded-2xl space-y-4 hover:bg-white/5 transition-all duration-300 border border-white/5 hover:border-white/10 group">
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>cloud_upload</span>
              </div>
              <h3 className="text-xl font-semibold text-white font-['Sora']">IPFS Decentralized Media</h3>
              <p className="text-sm text-[#c4c7c8] font-light leading-relaxed">
                Content uploaded to Socio3 is automatically sent to Pinata's decentralized IPFS network. Once stored, an immutable IPFS hash is generated, linking the user's caption and image metadata forever. This structure guarantees that no centralized server can delete or censor your creative work.
              </p>
            </div>

            {/* Card 3 */}
            <div className="glass-panel p-8 rounded-2xl space-y-4 hover:bg-white/5 transition-all duration-300 border border-white/5 hover:border-white/10 group">
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>hub</span>
              </div>
              <h3 className="text-xl font-semibold text-white font-['Sora']">The Graph GraphQL Indexer</h3>
              <p className="text-sm text-[#c4c7c8] font-light leading-relaxed">
                Instead of performing heavy, expensive blockchain RPC reads to render social feeds and user history, Socio3 queries a custom hosted sub-graph. The Graph indexes real-time smart contract events (posts minted, tips sent, follows recorded), allowing lightning-fast data querying.
              </p>
            </div>

            {/* Card 4 */}
            <div className="glass-panel p-8 rounded-2xl space-y-4 hover:bg-white/5 transition-all duration-300 border border-white/5 hover:border-white/10 group">
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>gavel</span>
              </div>
              <h3 className="text-xl font-semibold text-white font-['Sora']">Smart Contract Core</h3>
              <p className="text-sm text-[#c4c7c8] font-light leading-relaxed">
                Our core logic is anchored in verified Solidity smart contracts deployed on the Polygon Amoy testnet. Every user profile, post record, follow relationship, and tipping payout is processed through tamper-proof smart contract calls, ensuring absolute transparency.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default Protocol;
