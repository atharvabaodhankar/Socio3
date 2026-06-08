import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import Footer from '../components/Footer';
import { useFeed } from '../hooks/useFeed';
import { useTrendingCreators } from '../hooks/useTrending';
import { getDisplayName } from '../services/profileService';
import { getIPFSUrl } from '../config/pinata';
import PostCard from '../components/PostCard';
import PostModal from '../components/PostModal';
import FollowButton from '../components/FollowButton';
import AutoScrollButton from '../components/AutoScrollButton';
import PostCardSkeleton from '../components/skeletons/PostCardSkeleton';
import StorySkeleton from '../components/skeletons/StorySkeleton';

const Home = () => {
  const navigate = useNavigate();
  const { isConnected, account, formatAddress, provider, connectWallet } = useWeb3();
  // Remove activeTab state since we only show following feed
  const [selectedPostIndex, setSelectedPostIndex] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // useFeed fetches its own posts from The Graph — no usePosts() needed here
  const { 
    followingFeed, 
    allPostsFeed, 
    hasFollowingUsers, 
    loading: feedLoading,
    error: feedError
  } = useFeed();
  
  // Get suggested creators to follow (exclude current user) — from The Graph
  const { trendingCreators } = useTrendingCreators(account, 3);

  useEffect(() => {
    if (isConnected) return;
    const canvas = document.getElementById('particlesCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let particlesArray;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    class Particle {
        constructor(x, y, directionX, directionY, size, color) {
            this.x = x;
            this.y = y;
            this.directionX = directionX;
            this.directionY = directionY;
            this.size = size;
            this.color = color;
            this.baseAlpha = Math.random() * 0.5 + 0.1;
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2, false);
            
            // Create glow effect for particles
            ctx.shadowBlur = 15;
            ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
            
            ctx.fillStyle = `rgba(255, 255, 255, ${this.baseAlpha})`;
            ctx.fill();
            
            ctx.shadowBlur = 0; // Reset
        }

        update() {
            if (this.x > canvas.width || this.x < 0) {
                this.directionX = -this.directionX;
            }
            if (this.y > canvas.height || this.y < 0) {
                this.directionY = -this.directionY;
            }

            this.x += this.directionX;
            this.y += this.directionY;
            
            // Pulsate alpha
            this.baseAlpha = this.baseAlpha + (Math.sin(Date.now() * 0.001 * this.size) * 0.005);
            if(this.baseAlpha < 0.05) this.baseAlpha = 0.05;
            if(this.baseAlpha > 0.8) this.baseAlpha = 0.8;

            this.draw();
        }
    }

    function init() {
        particlesArray = [];
        let numberOfParticles = (canvas.height * canvas.width) / 15000;
        if(numberOfParticles > 80) numberOfParticles = 80;

        for (let i = 0; i < numberOfParticles; i++) {
            let size = (Math.random() * 2) + 0.5;
            let x = (Math.random() * ((canvas.width - size * 2) - (size * 2)) + size * 2);
            let y = (Math.random() * ((canvas.height - size * 2) - (size * 2)) + size * 2);
            
            let directionX = (Math.random() * 0.4) - 0.2;
            let directionY = (Math.random() * 0.4) - 0.2;
            let color = '#ffffff';

            particlesArray.push(new Particle(x, y, directionX, directionY, size, color));
        }
    }

    let animationFrameId;
    function animate() {
        animationFrameId = requestAnimationFrame(animate);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < particlesArray.length; i++) {
            particlesArray[i].update();
        }
    }

    const handleResize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        init();
    };

    window.addEventListener('resize', handleResize);
    init();
    animate();

    return () => {
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(animationFrameId);
    };
  }, [isConnected]);

  if (!isConnected) {
    return (
      <div className="bg-[#131313] text-[#e2e2e2] min-h-screen relative overflow-x-hidden selection:bg-white selection:text-[#131313]">
        {/* Particle Canvas */}
        <canvas className="fixed inset-0 w-full h-full z-[-2] pointer-events-none opacity-50" id="particlesCanvas"></canvas>
        <div className="ambient-light"></div>
        
        {/* TopNavBar Component */}
        <nav className="bg-[#131313]/30 backdrop-blur-xl fixed top-0 left-0 right-0 w-full z-50 shadow-[0_0_20px_rgba(255,255,255,0.05)] border-b border-white/5">
          <div className="flex justify-between items-center px-4 md:px-16 py-6 max-w-[1440px] mx-auto">
            <div className="flex items-center gap-4 group cursor-pointer">
              <img 
                alt="Socio3 Logo" 
                className="h-8 w-8 object-contain transition-transform group-hover:scale-110" 
                src="/socio3.png"
              />
              <span className="font-headline-lg-mobile md:font-headline-lg text-xl md:text-3xl tracking-tighter text-white group-hover:text-shadow-[0_0_15px_rgba(255,255,255,0.4)] transition-all">Socio3</span>
            </div>
            <div className="hidden md:flex gap-8 items-center">
              <a className="text-xs text-[#8e9192] font-light hover:text-[#c4c7c8] transition-colors" href="#feed-preview">Browse Live Feed</a>
            </div>
            <button 
              onClick={connectWallet}
              className="shimmer-glow bg-white text-black font-body-md px-6 py-3 rounded-full hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] transition-all duration-300 scale-95 hover:scale-100 active:scale-95 flex items-center gap-2"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance_wallet</span>
              Connect Wallet
            </button>
          </div>
        </nav>

        <main className="pb-24 max-w-[1440px] mx-auto space-y-32">
          {/* Hero Section */}
          <section className="relative min-h-screen flex flex-col items-center justify-center pt-24 pb-16 overflow-hidden w-full">
            {/* Background Elements */}
            <div className="absolute inset-0 grid-bg pointer-events-none"></div>
            <div className="accent-glow pointer-events-none"></div>
            <div className="hero-radial-glow breathe-bg pointer-events-none"></div>
            
            {/* Side Elements */}
            <div className="hidden lg:flex absolute left-8 top-1/2 -translate-y-1/2 flex-col items-center justify-center gap-8 font-label-mono text-[10px] text-white/40 tracking-[0.2em] uppercase" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
              <span>User-Owned Identity</span>
              <span className="w-1 h-1 bg-white/20 rounded-full my-2"></span>
              <span>Gasless Experience</span>
              <span className="w-1 h-1 bg-white/20 rounded-full my-2"></span>
              <span>Permanent Content</span>
            </div>
            <div className="hidden lg:flex absolute right-8 top-1/2 -translate-y-1/2 flex-col items-center justify-center gap-8 font-label-mono text-[10px] text-white/40 tracking-[0.2em] uppercase" style={{ writingMode: 'vertical-rl' }}>
              <span>AI Creator Suite</span>
              <span className="w-1 h-1 bg-white/20 rounded-full my-2"></span>
              <span>Real-Time Moderation</span>
              <span className="w-1 h-1 bg-white/20 rounded-full my-2"></span>
              <span>Built for Scale</span>
            </div>

            {/* Main Content */}
            <div className="relative z-10 flex flex-col items-center text-center max-w-5xl mx-auto px-4 md:px-16 w-full">
              {/* Logo */}
              <div className="mb-8 relative mt-16 flex flex-col items-center">
                <div className="absolute inset-0 bg-white/10 blur-3xl rounded-full"></div>
                <img 
                  alt="Socio3 Logo" 
                  className="w-24 h-24 md:w-32 md:h-32 object-contain floating-logo relative z-10" 
                  src="/socio3.png"
                />
                <div className="font-label-mono text-[10px] tracking-[0.3em] text-[#8e9192] absolute -bottom-6">BUILD 2.0</div>
              </div>
              
              {/* Typography */}
              <h1 className="font-['Sora'] font-bold text-[90px] md:text-[140px] lg:text-[180px] leading-[0.9] tracking-tighter text-white mb-6 glow-text uppercase">
                SOCIO3
              </h1>
              <div className="font-['Sora'] font-bold text-sm md:text-lg tracking-[0.5em] text-white/60 uppercase mb-10 pl-[0.5em]">
                V2 PROTOCOL
              </div>

              {/* Taglines */}
              <p className="font-body-md text-xl md:text-3xl text-white/90 mb-6 max-w-3xl font-medium">
                Own Your Identity. Own Your Content. Own Your Network.
              </p>
              
              {/* NOTE: Muted white/60 tags instead of green color */}
              <p className="font-label-mono text-xs md:text-sm text-white/60 tracking-[0.15em] uppercase mb-16 opacity-90 flex flex-wrap justify-center items-center gap-3">
                <span>User-Owned</span>
                <span className="w-1.5 h-1.5 rounded-full bg-white/20 hidden sm:block"></span>
                <span>Decentralized</span>
                <span className="w-1.5 h-1.5 rounded-full bg-white/20 hidden sm:block"></span>
                <span>Censorship-Resistant</span>
              </p>

              {/* Badges */}
              <div className="flex flex-wrap justify-center gap-4 mb-16">
                <span className="glass-panel px-5 py-2.5 rounded-full font-label-mono text-xs text-white/80 border border-white/10 flex items-center gap-2 hover:bg-white/5 transition-colors cursor-default">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/50"></span> Smart Accounts (ERC-4337)
                </span>
                <span className="glass-panel px-5 py-2.5 rounded-full font-label-mono text-xs text-white/80 border border-white/10 flex items-center gap-2 hover:bg-white/5 transition-colors cursor-default">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/50"></span> IPFS Native Storage
                </span>
                <span className="glass-panel px-5 py-2.5 rounded-full font-label-mono text-xs text-white/80 border border-white/10 flex items-center gap-2 hover:bg-white/5 transition-colors cursor-default">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/50"></span> AI Creator Tools
                </span>
              </div>

              {/* CTA Section */}
              <div className="glass-panel p-2 rounded-full border border-white/10 flex flex-col sm:flex-row gap-2 bg-white/[0.03] backdrop-blur-2xl shadow-[0_0_50px_rgba(0,0,0,0.8)]">
                <button 
                  onClick={connectWallet}
                  className="bg-white text-black font-body-md font-semibold px-10 py-4 rounded-full hover:bg-white/90 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 group"
                >
                  [ Launch App ] <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">rocket_launch</span>
                </button>
                <a 
                  href="#feed-preview"
                  className="bg-transparent text-white border border-transparent hover:border-white/20 font-body-md font-medium px-10 py-4 rounded-full hover:bg-white/5 transition-all flex items-center justify-center gap-3 group"
                >
                  [ Browse Live Feed ] <span className="material-symbols-outlined text-[18px] text-white/50 group-hover:text-white transition-colors">explore</span>
                </a>
              </div>
            </div>
          </section>

          {/* Features (Architectural Advances) - Bento Grid */}
          <section className="space-y-12 px-4 md:px-16">
            <div className="text-center space-y-4">
              <span className="font-label-mono text-label-mono text-outline uppercase tracking-widest nav-link-glow cursor-default">Architectural Advances</span>
              <h2 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary breathe-glow">Engineered for Freedom</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
              {/* Feature 1 */}
              <div className="glass-panel p-8 rounded-xl lg:col-span-2 relative overflow-hidden card-bloom group">
                <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full blur-3xl group-hover:bg-white/10 transition-all duration-500"></div>
                <div className="mb-6 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white transition-all duration-300">
                  <span className="material-symbols-outlined icon-bloom" style={{ fontVariationSettings: "'FILL' 1" }}>account_circle</span>
                </div>
                <h3 className="font-headline-lg-mobile text-white mb-2 text-2xl font-['Sora']">Smart Accounts (ERC-4337)</h3>
                <p className="font-body-md text-[#c4c7c8]">Auto-sponsored gasless tipping, instant smart wallets, and seamless social logins with zero friction.</p>
              </div>

              {/* Feature 2 */}
              <div className="glass-panel p-8 rounded-xl relative overflow-hidden card-bloom group">
                <div className="absolute inset-0 bg-gradient-to-br from-white/0 to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                <div className="mb-6 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white transition-all duration-300">
                  <span className="material-symbols-outlined icon-bloom" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
                </div>
                <h3 className="font-headline-lg-mobile text-white mb-2 text-xl font-['Sora']">AI Creator Suite</h3>
                <p className="font-body-md text-[#c4c7c8]">Powered by Groq models for instant caption enrichment and relevant hashtag generation.</p>
              </div>

              {/* Feature 3 */}
              <div className="glass-panel p-8 rounded-xl relative overflow-hidden card-bloom group">
                <div className="absolute inset-0 bg-gradient-to-tr from-white/0 to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                <div className="mb-6 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white transition-all duration-300">
                  <span className="material-symbols-outlined icon-bloom" style={{ fontVariationSettings: "'FILL' 1" }}>dns</span>
                </div>
                <h3 className="font-headline-lg-mobile text-white mb-2 text-xl font-['Sora']">IPFS Host Standard</h3>
                <p className="font-body-md text-[#c4c7c8]">Decentralized media storage via Pinata. Content remains owned by the author and is censorship-proof.</p>
              </div>

              {/* Feature 4 */}
              <div className="glass-panel p-8 rounded-xl lg:col-span-2 relative overflow-hidden card-bloom group">
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full blur-3xl group-hover:bg-white/10 transition-all duration-500"></div>
                <div className="mb-6 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white transition-all duration-300">
                  <span className="material-symbols-outlined icon-bloom" style={{ fontVariationSettings: "'FILL' 1" }}>security</span>
                </div>
                <h3 className="font-headline-lg-mobile text-white mb-2 text-2xl font-['Sora']">Real-Time Moderation</h3>
                <p className="font-body-md text-[#c4c7c8]">Automated NSFW scanning through Jigsawstack filters ensures community compliance.</p>
              </div>
            </div>
          </section>

          {/* Stats Section */}
          <section className="border-y border-white/10 py-16 my-24 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-30 group-hover:opacity-60 transition-opacity duration-700 blur-xl"></div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center relative z-10 px-4 md:px-16">
              <div className="space-y-2">
                <div className="font-display-xl text-primary text-4xl md:text-5xl lg:text-6xl breathe-glow">0%</div>
                <div className="font-label-mono text-outline uppercase tracking-wider">Platform Fees</div>
              </div>
              <div className="space-y-2">
                <div className="font-display-xl text-primary text-4xl md:text-5xl lg:text-6xl breathe-glow" style={{ animationDelay: '1s' }}>100%</div>
                <div className="font-label-mono text-outline uppercase tracking-wider">Gas Sponsored</div>
              </div>
              <div className="space-y-2">
                <div className="font-display-xl text-primary text-4xl md:text-5xl lg:text-6xl breathe-glow" style={{ animationDelay: '2s' }}>ETH</div>
                <div className="font-label-mono text-outline uppercase tracking-wider">Instant Tip Settlement</div>
              </div>
              <div className="space-y-2">
                <div className="font-display-xl text-primary text-4xl md:text-5xl lg:text-6xl breathe-glow" style={{ animationDelay: '3s' }}>Graph</div>
                <div className="font-label-mono text-outline uppercase tracking-wider">Decentralized Indexing</div>
              </div>
            </div>
          </section>

          {/* Live Community Feed Section */}
          <section id="feed-preview" className="space-y-8 px-4 md:px-16 scroll-mt-24">
            <div className="flex justify-between items-end border-b border-white/10 pb-4">
              <h2 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary breathe-glow">Explore Content: Live Community Feed</h2>
              <a className="font-label-mono text-primary nav-link-glow hidden md:flex items-center gap-1 group" href="#feed-preview">
                VIEW ALL <span className="material-symbols-outlined text-[14px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
              </a>
            </div>

            {feedLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="h-96 bg-white/5 rounded-xl animate-pulse" />
                <div className="h-96 bg-white/5 rounded-xl animate-pulse" />
                <div className="h-96 bg-white/5 rounded-xl animate-pulse" />
              </div>
            ) : allPostsFeed && allPostsFeed.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {allPostsFeed.slice(0, 6).map((post, idx) => (
                  <article 
                    key={post.id} 
                    onClick={() => openPostModal(idx)}
                    className="glass-panel rounded-xl overflow-hidden group card-bloom cursor-pointer flex flex-col justify-between"
                  >
                    <div className="aspect-square bg-white/5 relative overflow-hidden flex items-center justify-center">
                      <img 
                        src={post.imageUrl} 
                        alt={post.caption || "Post preview"} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <button className="bg-white/10 backdrop-blur-md border border-white/30 p-3 rounded-full text-primary hover:bg-white/20 hover:shadow-[0_0_20px_rgba(255,255,255,0.4)] transition-all">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>visibility</span>
                        </button>
                      </div>
                    </div>
                    
                    {post.caption && (
                      <p className="px-4 pt-4 text-sm text-[#e2e2e2]/70 line-clamp-2 leading-relaxed">
                        {post.caption}
                      </p>
                    )}

                    <div className="p-4 flex items-center justify-between border-t border-white/5 bg-surface/50 mt-auto">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-primary font-label-mono text-xs border border-white/20 group-hover:border-white/50 transition-colors shadow-[0_0_10px_rgba(255,255,255,0.1)] font-bold">
                          {post.authorUsername 
                            ? post.authorUsername.slice(0, 2).toUpperCase() 
                            : formatAddress(post.author).slice(2, 4).toUpperCase()}
                        </div>
                        <div className="font-label-mono text-label-mono text-outline">
                          {new Date(post.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-primary font-label-mono text-label-mono bg-white/5 px-2 py-1 rounded-full border border-white/20 group-hover:border-white/50 transition-colors shadow-[0_0_10px_rgba(255,255,255,0.1)]">
                        <span className="material-symbols-outlined text-[14px] text-white">diamond</span> {post.tips?.toFixed(3)} ETH
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-white/5 border border-white/10 rounded-xl">
                <p className="text-[#c4c7c8]">No active posts found on Amoy testnet feed.</p>
              </div>
            )}

            <div className="md:hidden mt-6 text-center">
              <button className="glass-panel border border-white/30 text-primary font-label-mono text-label-mono px-6 py-3 rounded-full hover:bg-white/10 hover:shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all w-full flex items-center justify-center gap-2 nav-link-glow">
                VIEW ALL <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </button>
            </div>
          </section>
        </main>
        <Footer />
      </div>
    );
  }

  // Use following feed as the main feed, fallback to all posts if no following
  const currentFeed = hasFollowingUsers ? followingFeed : allPostsFeed;

  const openPostModal = (index) => {
    setSelectedPostIndex(index);
    setIsModalOpen(true);
  };

  const closePostModal = () => {
    setIsModalOpen(false);
    setSelectedPostIndex(null);
  };

  const goToNextPost = () => {
    if (selectedPostIndex < currentFeed.length - 1) {
      setSelectedPostIndex(selectedPostIndex + 1);
    }
  };

  const goToPrevPost = () => {
    if (selectedPostIndex > 0) {
      setSelectedPostIndex(selectedPostIndex - 1);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex justify-center gap-8">
        {/* Main Feed - Instagram style centered */}
        <div className="w-full max-w-[470px] lg:max-w-[614px]">
          {/* Stories Section */}
          <div className="mb-8">
            <div className="flex space-x-4 overflow-x-auto pb-4 no-scrollbar">
              {/* Your Story button — always visible */}
              <Link to="/upload" className="flex-shrink-0 text-center">
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-2 cursor-pointer hover:scale-105 transition-transform">
                  <svg className="w-8 h-8 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="text-xs text-white/60">Your story</span>
              </Link>

              {/* Skeleton while creators load, real content when ready */}
              {feedLoading && trendingCreators.length === 0 ? (
                <StorySkeleton count={5} />
              ) : (
                trendingCreators.slice(0, 5).map((creator, i) => (
                  <div 
                    key={creator.address} 
                    className="flex-shrink-0 text-center cursor-pointer"
                    onClick={() => navigate(`/profile/${creator.address}`)}
                  >
                    <div className="w-16 h-16 bg-white/10 border border-white/20 rounded-full flex items-center justify-center mb-2 hover:scale-105 transition-transform">
                      <span className="text-white font-semibold text-sm">{i + 1}</span>
                    </div>
                    <span className="text-xs text-white/60 hover:text-white transition-colors">
                      {creator.profile?.exists 
                        ? getDisplayName(creator.profile, creator.address).slice(0, 8)
                        : formatAddress(creator.address).slice(0, 8)
                      }
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Feed Header */}
          {isConnected && hasFollowingUsers && (
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-white mb-2">Your Feed</h2>
              <p className="text-white/60">Recent posts from people you follow ({followingFeed.length} posts)</p>
            </div>
          )}
          


          {/* Feed Content */}
          <div className="space-y-6">
            {feedLoading ? (
              /* Skeleton: 3 PostCard placeholders while blockchain data loads */
              <>
                <PostCardSkeleton />
                <PostCardSkeleton />
                <PostCardSkeleton />
              </>
            ) : feedError ? (
              <div className="text-center py-16">
                <p className="text-white/60 mb-4">Error loading posts: {feedError}</p>
                <button 
                  onClick={() => window.location.reload()} 
                  className="bg-white hover:bg-white/80 text-black px-6 py-3 rounded-xl font-medium transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : currentFeed.length > 0 ? (
              currentFeed.map((post, index) => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  onClick={() => openPostModal(index)}
                />
              ))
            ) : !hasFollowingUsers ? (
              // No following users state - show recent posts from all users
              <>
                <div className="bg-white/5 border border-white/10 rounded-2xl p-8 text-center mb-8">
                  <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Follow creators for a personalized feed</h3>
                  <p className="text-white/60 mb-4">
                    Here are some recent posts to get you started
                  </p>
                  <Link 
                    to="/explore" 
                    className="bg-white hover:bg-white/80 text-black px-6 py-2 rounded-xl font-medium inline-flex items-center justify-center space-x-2 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span>Discover Creators</span>
                  </Link>
                </div>
                
                {/* Show recent posts from all users */}
                {allPostsFeed.map((post, index) => (
                  <PostCard 
                    key={post.id} 
                    post={post} 
                    onClick={() => openPostModal(index)}
                  />
                ))}
              </>
            ) : followingFeed.length === 0 ? (
              // Following users but no posts
              <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
                <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-white">No Recent Posts</h3>
                <p className="text-white/60 mb-8 max-w-md mx-auto leading-relaxed">
                  The creators you follow haven't posted recently. Try following more creators or check back later.
                </p>
                <Link 
                  to="/explore" 
                  className="bg-white hover:bg-white/80 text-black px-8 py-3 rounded-xl font-medium inline-flex items-center justify-center space-x-2 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <span>Explore More</span>
                </Link>
              </div>
            ) : (
              // General empty state
              <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
                <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-white">Welcome to Socio3</h3>
                <p className="text-white/60 mb-8 max-w-md mx-auto leading-relaxed">
                  Start your decentralized social journey. Follow creators, share content, and earn crypto rewards.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link 
                    to="/explore" 
                    className="bg-white hover:bg-white/80 text-black px-8 py-3 rounded-xl font-medium inline-flex items-center justify-center space-x-2 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span>Explore Posts</span>
                  </Link>
                  <Link 
                    to="/upload" 
                    className="bg-white/5 border border-white/10 px-8 py-3 rounded-xl font-medium hover:bg-white/10 transition-all duration-200 inline-flex items-center justify-center space-x-2 text-white"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Create Post</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - Hidden on mobile, fixed width on desktop */}
        {isConnected && (
          <div className="hidden lg:block w-[320px] space-y-6 flex-shrink-0">
            {/* Suggested Creators */}
            <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
              <h3 className="text-lg font-semibold mb-6 text-white">Suggested for You</h3>
              <div className="space-y-3">
                {trendingCreators.slice(0, 3).map((creator) => (
                  <div key={creator.address} className="flex items-center gap-3">
                    <div 
                      className="flex items-center space-x-3 cursor-pointer hover:bg-white/5 rounded-lg p-2 -m-2 transition-colors flex-1 min-w-0"
                      onClick={() => navigate(`/profile/${creator.address}`)}
                    >
                      <div className="flex-shrink-0">
                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center overflow-hidden">
                          {creator.profile?.profileImage ? (
                            <img
                              src={getIPFSUrl(creator.profile.profileImage, 80)}
                              alt="Profile"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-black font-semibold text-xs">
                              {creator.profile?.exists 
                                ? getDisplayName(creator.profile, creator.address).slice(0, 2).toUpperCase()
                                : formatAddress(creator.address).slice(2, 4).toUpperCase()
                              }
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white text-sm hover:text-white/80 transition-colors truncate">
                          {creator.profile?.exists 
                            ? getDisplayName(creator.profile, creator.address)
                            : formatAddress(creator.address)
                          }
                        </p>
                        <p className="text-xs text-white/60">
                          {creator.followerCount} followers
                        </p>
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      <FollowButton 
                        userAddress={creator.address}
                        size="small"
                        variant="primary"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <Link 
                to="/explore" 
                className="block text-center text-white/80 hover:text-white text-sm mt-6 py-2 transition-colors"
              >
                See all suggestions
              </Link>
            </div>

            {/* Quick Actions */}
            <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
              <h3 className="text-lg font-semibold mb-6 text-white">Quick Actions</h3>
              <div className="space-y-4">
                <Link 
                  to="/upload" 
                  className="flex items-center space-x-4 p-3 hover:bg-white/5 rounded-xl transition-colors group"
                >
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="text-white text-sm font-medium">Create Post</span>
                </Link>
                <Link 
                  to="/profile" 
                  className="flex items-center space-x-4 p-3 hover:bg-white/5 rounded-xl transition-colors group"
                >
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <span className="text-white text-sm font-medium">My Profile</span>
                </Link>
                <Link 
                  to="/explore" 
                  className="flex items-center space-x-4 p-3 hover:bg-white/5 rounded-xl transition-colors group"
                >
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-white text-sm font-medium">Explore</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Post Modal */}
      <PostModal
        post={selectedPostIndex !== null ? currentFeed[selectedPostIndex] : null}
        isOpen={isModalOpen}
        onClose={closePostModal}
        onNext={goToNextPost}
        onPrev={goToPrevPost}
        hasNext={selectedPostIndex !== null && selectedPostIndex < currentFeed.length - 1}
        hasPrev={selectedPostIndex !== null && selectedPostIndex > 0}
      />

      {/* Auto Scroll Button */}
      {isConnected && <AutoScrollButton />}
    </div>
  );
};

export default Home;