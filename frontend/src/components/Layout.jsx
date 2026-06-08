import React from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import ScrollToTop from './ScrollToTop';
import WalletConnectionHandler from './WalletConnectionHandler';
import { useWeb3 } from '../context/Web3Context';

const Layout = ({ children }) => {
  const location = useLocation();
  const { isConnected } = useWeb3();
  const isInfoPage = ['/protocol', '/docs', '/governance', '/security'].includes(location.pathname);
  const isLandingPageDisconnected = (location.pathname === '/' || isInfoPage) && !isConnected;

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <WalletConnectionHandler />
      <div className={`${isLandingPageDisconnected ? '' : 'md:pl-20'} transition-all duration-300`}>
        <main className={`${isLandingPageDisconnected ? 'max-w-none' : 'max-w-6xl mx-auto pb-20 md:pb-8'}`}>
          {children}
        </main>
      </div>
      <ScrollToTop />
    </div>
  );
};

export default Layout;
