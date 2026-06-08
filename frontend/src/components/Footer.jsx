import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-black w-full py-16 border-t border-white/5 mt-32">
      <div className="flex flex-col md:flex-row justify-between items-center px-4 md:px-16 max-w-[1440px] mx-auto gap-6">
        <div className="flex flex-col items-center md:items-start gap-4">
          <div className="flex items-center gap-2 text-white">
            <span className="font-headline-lg text-2xl tracking-wider">Socio3 V2</span>
          </div>
          <p className="font-label-mono text-[#8e9192]">
            © 2026 Socio3 V2. Decentralized Architecture.
          </p>
        </div>
        <ul className="flex flex-wrap justify-center gap-8 mt-8 md:mt-0">
          <li><Link className="font-label-mono text-[#8e9192] hover:text-white transition-colors" to="/protocol">Protocol</Link></li>
          <li><Link className="font-label-mono text-[#8e9192] hover:text-white transition-colors" to="/docs">Docs</Link></li>
          <li><Link className="font-label-mono text-[#8e9192] hover:text-white transition-colors" to="/governance">Governance</Link></li>
          <li><Link className="font-label-mono text-[#8e9192] hover:text-white transition-colors" to="/security">Security</Link></li>
        </ul>
      </div>
    </footer>
  );
};

export default Footer;
