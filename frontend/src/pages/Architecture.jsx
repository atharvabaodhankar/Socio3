import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

const Architecture = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#131313] relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 grid-bg pointer-events-none opacity-50"></div>
      <div className="hero-radial-glow breathe-bg pointer-events-none opacity-30"></div>

      <main className="max-w-[1440px] mx-auto px-4 md:px-16 pt-24 pb-24 relative z-10">
        
        {/* Header */}
        <header className="mb-12 text-center">
          <h1 className="font-['Sora'] font-bold text-4xl md:text-5xl text-white mb-4 glow-text">
            System Architecture
          </h1>
          <p className="font-body-md text-white/60 text-lg md:text-xl max-w-2xl mx-auto">
            A high-level overview of the Socio3 V2 protocol, smart contracts, backend services, and storage layers.
          </p>
        </header>

        {/* Diagram Container */}
        <div className="glass-panel p-4 md:p-8 rounded-3xl border border-white/10 hover:border-white/20 transition-all duration-500 shadow-2xl relative group">
          
          {/* Subtle glow behind the image */}
          <div className="absolute inset-0 bg-white/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>

          <div className="relative w-full flex justify-center items-center overflow-hidden rounded-2xl bg-white">
            <img 
              src="/architecture-mono.jpg" 
              alt="Socio3 Architecture Diagram" 
              className="w-full h-auto object-contain max-h-[85vh] rounded-xl border border-white/5 shadow-[0_0_40px_rgba(255,255,255,0.03)]"
            />
          </div>
        </div>

        {/* Secondary Diagram Container */}
        <header className="mt-24 mb-12 text-center">
          <h2 className="font-['Sora'] font-bold text-3xl md:text-4xl text-white mb-4 glow-text">
            Core Component Flow
          </h2>
          <p className="font-body-md text-white/60 text-lg md:text-xl max-w-2xl mx-auto">
            A simplified structural map detailing the data flow across Socio3's infrastructure layers.
          </p>
        </header>

        <div className="glass-panel p-4 md:p-8 rounded-3xl border border-white/10 hover:border-white/20 transition-all duration-500 shadow-2xl relative group">
          {/* Subtle glow behind the image */}
          <div className="absolute inset-0 bg-white/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>

          <div className="relative w-full flex justify-center items-center overflow-hidden rounded-2xl bg-white p-4">
            <img 
              src="/architecture-pure.jpg" 
              alt="Socio3 Core Components Flow" 
              className="w-full h-auto object-contain max-h-[85vh] rounded-xl shadow-[0_0_40px_rgba(255,255,255,0.03)]"
            />
          </div>
        </div>

        {/* Bottom Navigation */}
        <div className="mt-16 text-center">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full glass border border-white/10 text-white hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Back to Home
          </Link>
        </div>

      </main>
    </div>
  );
};

export default Architecture;
