import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import Footer from '../components/Footer';

const Docs = () => {
  const { isConnected, connectWallet } = useWeb3();
  const [activeSection, setActiveSection] = useState('getting-started');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);


  const sections = {
    'getting-started': {
      title: 'Getting Started',
      content: (
        <div className="space-y-6">
          <p className="text-[#c4c7c8] font-light leading-relaxed">
            Welcome to the Socio3 Developer Portal. Socio3 V2 is a fully decentralized social media application powered by smart contract account abstraction.
          </p>
          
          <div className="bg-white/5 border border-white/5 hover:border-white/10 p-5 rounded-xl space-y-3 transition-colors duration-300">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white text-xs font-semibold">1</span>
              <h4 className="text-white font-semibold text-sm">Setup Your Session</h4>
            </div>
            <p className="text-xs text-[#c4c7c8]/80 leading-relaxed font-light pl-9">
              Click the "Connect Wallet" button to authenticate. Socio3 uses Privy auth to allow social logins (Google, Discord, Email) alongside native Web3 wallets.
            </p>
          </div>

          <div className="bg-white/5 border border-white/5 hover:border-white/10 p-5 rounded-xl space-y-3 transition-colors duration-300">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white text-xs font-semibold">2</span>
              <h4 className="text-white font-semibold text-sm">Initialize Smart Wallet</h4>
            </div>
            <p className="text-xs text-[#c4c7c8]/80 leading-relaxed font-light pl-9">
              Upon login, the protocol automatically spawns a Biconomy Smart Account (ERC-4337). This account handles transaction gas sponsorship behind the scenes, rendering a gasless tipping experience.
            </p>
          </div>

          <div className="bg-white/5 border border-white/5 hover:border-white/10 p-5 rounded-xl space-y-3 transition-colors duration-300">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white text-xs font-semibold">3</span>
              <h4 className="text-white font-semibold text-sm">Faucet & Balance Sync</h4>
            </div>
            <p className="text-xs text-[#c4c7c8]/80 leading-relaxed font-light pl-9">
              Go to your "Wallet" tab. If your balance is empty, use the public faucet button to claim test POL tokens (sent directly to your Privy owner address). Sync the funds into your Smart Account to get started tipping other creators!
            </p>
          </div>
        </div>
      )
    },
    'gasless-tipping': {
      title: 'Gasless Tipping',
      content: (
        <div className="space-y-6">
          <p className="text-[#c4c7c8] font-light leading-relaxed">
            Socio3 implements Account Abstraction (ERC-4337) to remove gas friction. Transactions are signed by your smart account wallet client and sponsored by the platform paymaster.
          </p>
          
          <div className="border-l-2 border-white/20 pl-4 space-y-2 hover:border-white/50 transition-colors duration-300">
            <h5 className="text-white font-semibold text-sm">Automated Paymaster</h5>
            <p className="text-xs text-[#c4c7c8]/70 leading-relaxed font-light">
              Socio3 sponsors 100% of transaction execution costs on the Polygon Amoy network. Users do not need native MATIC/POL gas to create posts, update profiles, or follow creators.
            </p>
          </div>

          <div className="border-l-2 border-white/20 pl-4 space-y-2 hover:border-white/50 transition-colors duration-300">
            <h5 className="text-white font-semibold text-sm">Tip Payout Flow</h5>
            <p className="text-xs text-[#c4c7c8]/70 leading-relaxed font-light">
              When tipping a post, your ETH/POL tip value is transferred directly to the creator's smart wallet address via smart contract calls, settling instantly with zero platform commissions.
            </p>
          </div>
        </div>
      )
    },
    'ai-moderation': {
      title: 'AI & Safety Filters',
      content: (
        <div className="space-y-6">
          <p className="text-[#c4c7c8] font-light leading-relaxed">
            Socio3 incorporates real-time artificial intelligence services to enrich the creator experience and maintain community safety rules.
          </p>

          <div className="space-y-4">
            <div className="bg-white/5 p-5 rounded-xl border border-white/5 hover:border-white/10 transition-colors duration-300">
              <h5 className="text-white font-semibold text-xs uppercase tracking-wider mb-2 font-['Sora']">Groq AI Co-Pilot</h5>
              <p className="text-xs text-[#c4c7c8]/70 leading-relaxed font-light">
                When drafting a post, our Groq LLM integration scans your media assets and drafts to suggest relevant hashtags and compelling caption details, maximizing post exposure.
              </p>
            </div>

            <div className="bg-white/5 p-5 rounded-xl border border-white/5 hover:border-white/10 transition-colors duration-300">
              <h5 className="text-white font-semibold text-xs uppercase tracking-wider mb-2 font-['Sora']">Jigsawstack Validation</h5>
              <p className="text-xs text-[#c4c7c8]/70 leading-relaxed font-light">
                Every image or video uploaded is parsed in the background via Jigsawstack NSFW safety endpoints. Files containing guidelines violations (NSFW/unsafe material) are unpinned and blocked from the minting sequence.
              </p>
            </div>
          </div>
        </div>
      )
    },
    'system-architecture': {
      title: 'System Architecture',
      content: (
        <div className="space-y-6">
          <p className="text-[#c4c7c8] font-light leading-relaxed">
            Socio3 V2 is built with a highly optimized, production-grade Web3 social media architecture. It ensures low latency, instant indexer feed queries, and complete gasless operation.
          </p>

          <div className="space-y-6">
            <div className="bg-white/5 p-5 rounded-xl border border-white/5 hover:border-white/10 transition-all duration-300">
              <h5 className="text-white font-semibold text-xs uppercase tracking-wider mb-3 font-['Sora']">Technology Stack</h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-[#c4c7c8] font-light">
                <div>
                  <span className="text-white font-semibold block mb-2">Frontend Stack</span>
                  <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                    <li>React 19 & Vite production build</li>
                    <li>Tailwind CSS & custom HSL visual tokens</li>
                    <li>Privy Auth Client (Socials/Web3 embedded EOA)</li>
                    <li>Biconomy Smart Account Client (ERC-4337)</li>
                  </ul>
                </div>
                <div>
                  <span className="text-white font-semibold block mb-2">Backend & Indexing Stack</span>
                  <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                    <li>Express.js production REST API Server</li>
                    <li>Upstash Redis pre-caching & rate-limiting</li>
                    <li>The Graph decentralized subgraph event indexing</li>
                    <li>Google Firestore REST database layer</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-white/5 p-5 rounded-xl border border-white/5 hover:border-white/10 transition-all duration-300">
              <h5 className="text-white font-semibold text-xs uppercase tracking-wider mb-2 font-['Sora']">Core Integration Flows</h5>
              <div className="space-y-3 text-xs text-[#c4c7c8]/80 font-light leading-relaxed">
                <p>
                  <strong className="text-white font-semibold">1. Account Provisioning:</strong> On authentication, Privy constructs an embedded wallet EOA. The platform instantly triggers Biconomy client smart contract deployments to provision an ERC-4337 Smart Account linked to the EOA.
                </p>
                <p>
                  <strong className="text-white font-semibold">2. Content AI Audit:</strong> Media payloads are audited using Jigsawstack NSFW endpoints, and captions are analyzed using Groq rotation models (Llama 3.3 / Llama 4 Scout) to return hashtags before blockchain anchors.
                </p>
                <p>
                  <strong className="text-white font-semibold">3. Gasless On-Chain Anchoring:</strong> Posts, follows, and likes execute gas-sponsored smart contract transactions on Polygon Amoy network, fully covered by Pimlico paymaster endpoints.
                </p>
              </div>
            </div>
          </div>
        </div>
      )
    }
  };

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

      <div className={`px-4 md:px-16 pb-24 max-w-[1440px] mx-auto space-y-12 ${isConnected ? 'pt-12' : 'pt-32'}`}>
        <section className="text-center space-y-4 pt-6 animate-slide-up">
          <h1 className="font-display-xl text-white text-glow">Documentation</h1>
        </section>

        {/* Documentation Layout */}
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-8 items-start relative">
          
          {/* Docs Navigation Sidebar - Sticky */}
          <nav className="w-full md:w-64 flex-shrink-0 bg-white/5 border border-white/10 rounded-2xl p-4 space-y-1 md:sticky md:top-28 z-20 animate-slide-up delay-200">
            <span className="font-label-mono text-[#8e9192] text-[10px] uppercase block mb-3 px-4">Sections</span>
            {Object.keys(sections).map((key) => (
              <button
                key={key}
                onClick={() => setActiveSection(key)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 ${
                  activeSection === key 
                    ? 'bg-white text-black font-semibold shadow-[0_0_15px_rgba(255,255,255,0.15)]' 
                    : 'text-[#c4c7c8] hover:text-white hover:bg-white/5'
                }`}
              >
                {sections[key].title}
              </button>
            ))}
          </nav>

          {/* Docs Content Section - Animated key swap */}
          <article 
            key={activeSection}
            className="flex-1 glass-panel p-8 rounded-2xl min-h-[400px] border border-white/5 hover:border-white/10 transition-colors duration-300 animate-slide-up delay-200"
          >
            <h2 className="text-2xl font-bold text-white mb-6 font-['Sora']">{sections[activeSection].title}</h2>
            {sections[activeSection].content}
          </article>
        </div>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default Docs;
