import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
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

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-black text-white relative">
        {/* Glow Effects in Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[10%] left-[20%] w-[500px] h-[500px] bg-white/[0.03] rounded-full blur-[120px]" />
          <div className="absolute bottom-[20%] right-[10%] w-[600px] h-[600px] bg-white/[0.02] rounded-full blur-[150px]" />
        </div>

        {/* Hero Section */}
        <div className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-16">
          <div className="relative z-10 text-center max-w-5xl mx-auto">
            {/* Socio3 Logo with rotation/glow */}
            <div className="mb-8 flex justify-center relative">
              <div className="absolute inset-[-10px] bg-white/5 rounded-full blur-xl animate-pulse"></div>
              <img 
                src="/socio3.png" 
                alt="Socio3 Logo" 
                className="w-28 h-28 md:w-36 md:h-36 relative z-10 animate-float"
              />
            </div>
            
            {/* Title with Gradient Text */}
            <h1 className="text-6xl md:text-8xl font-black mb-6 tracking-tight bg-gradient-to-b from-white via-white to-white/40 bg-clip-text text-transparent">
              Socio3
            </h1>
            
            {/* Subtitle */}
            <p className="text-xl md:text-2xl text-white/90 font-medium mb-8 tracking-wide uppercase max-w-xl mx-auto">
              Own Your Social
            </p>
            
            {/* Description */}
            <p className="text-base md:text-lg text-white/60 max-w-3xl mx-auto leading-relaxed mb-12 font-normal">
              The premium, censorship-resilient social layer. Create content, own your data on IPFS, 
              and tip creators gaslessly with automated Web3 smart accounts.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
              <button 
                onClick={connectWallet}
                className="w-full sm:w-auto bg-white hover:bg-white/95 text-black px-8 py-4 text-sm font-semibold rounded-xl transition-all duration-200 shadow-[0_0_20px_rgba(255,255,255,0.25)] hover:scale-[1.02]"
              >
                Connect Wallet
              </button>
              <a 
                href="#feed-preview" 
                className="w-full sm:w-auto bg-white/5 hover:bg-white/10 border border-white/15 text-white px-8 py-4 text-sm font-medium rounded-xl inline-flex items-center justify-center transition-all duration-200 hover:scale-[1.02]"
              >
                Browse Live Feed
              </a>
            </div>

            {/* Scroll Indicator */}
            <div className="animate-bounce">
              <svg className="w-5 h-5 text-white/40 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </div>
          </div>
        </div>

        {/* V2 Core Technology Stack / Features Section */}
        <div className="py-24 px-6 border-t border-white/5 bg-[#030303]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-20">
              <span className="text-xs font-semibold tracking-widest text-white/50 uppercase bg-white/5 px-3.5 py-1.5 rounded-full border border-white/10">
                Architectural Advances
              </span>
              <h2 className="text-4xl md:text-5xl font-bold text-white mt-4 mb-4 tracking-tight">
                Socio3 V2 Protocol
              </h2>
              <p className="text-white/60 max-w-xl mx-auto text-sm md:text-base font-light">
                Leveraging Account Abstraction and Decentralized Infrastructures for premium social interactions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {/* Feature 1: Account Abstraction */}
              <div className="bg-white/[0.02] border border-white/10 hover:border-white/20 p-8 rounded-2xl transition-all duration-300 flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 009 11V5a2 2 0 00-2-2H4a2 2 0 00-2 2v6a12 12 0 001.8 6.284M21 12c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09a13.916 13.916 0 002.5-6.384V5a2 2 0 00-2-2h-3a2 2 0 00-2 2v6a12 12 0 001.8 6.284" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold mb-3 text-white">Smart Accounts (ERC-4337)</h3>
                  <p className="text-white/50 text-sm leading-relaxed font-light">
                    Auto-sponsored gasless tipping, instant smart wallets, and seamless social logins with zero friction.
                  </p>
                </div>
              </div>

              {/* Feature 2: AI Co-Pilot */}
              <div className="bg-white/[0.02] border border-white/10 hover:border-white/20 p-8 rounded-2xl transition-all duration-300 flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold mb-3 text-white">AI Creator Suite</h3>
                  <p className="text-white/50 text-sm leading-relaxed font-light">
                    Powered by Groq models for instant caption enrichment and relevant hashtag generation.
                  </p>
                </div>
              </div>

              {/* Feature 3: IPFS Storage */}
              <div className="bg-white/[0.02] border border-white/10 hover:border-white/20 p-8 rounded-2xl transition-all duration-300 flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold mb-3 text-white">IPFS Host Standard</h3>
                  <p className="text-white/50 text-sm leading-relaxed font-light">
                    Decentralized media storage via Pinata. Content remains owned by the author and is censorship-proof.
                  </p>
                </div>
              </div>

              {/* Feature 4: Safety scan */}
              <div className="bg-white/[0.02] border border-white/10 hover:border-white/20 p-8 rounded-2xl transition-all duration-300 flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold mb-3 text-white">Real-Time Moderation</h3>
                  <p className="text-white/50 text-sm leading-relaxed font-light">
                    Automated NSFW scanning through Jigsawstack filters ensures community compliance.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Statistics Section */}
        <div className="py-16 px-6 bg-black border-t border-white/5">
          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div>
                <div className="text-4xl font-extrabold text-white mb-1">0%</div>
                <div className="text-white/40 text-xs tracking-wider uppercase font-medium">Platform Fees</div>
              </div>
              <div>
                <div className="text-4xl font-extrabold text-white mb-1">100%</div>
                <div className="text-white/40 text-xs tracking-wider uppercase font-medium">Gas Sponsored</div>
              </div>
              <div>
                <div className="text-4xl font-extrabold text-white mb-1">Instant</div>
                <div className="text-white/40 text-xs tracking-wider uppercase font-medium">ETH Tip Settlement</div>
              </div>
              <div>
                <div className="text-4xl font-extrabold text-white mb-1">Decentralized</div>
                <div className="text-white/40 text-xs tracking-wider uppercase font-medium">The Graph Indexing</div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Feed Preview Section */}
        <div id="feed-preview" className="py-24 px-6 border-t border-white/5 bg-[#030303]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <span className="text-xs font-semibold tracking-widest text-white/50 uppercase bg-white/5 px-3.5 py-1.5 rounded-full border border-white/10">
                Explore Content
              </span>
              <h2 className="text-4xl font-bold text-white mt-4 mb-4 tracking-tight">
                Live Community Feed
              </h2>
              <p className="text-white/60 max-w-xl mx-auto text-sm md:text-base font-light">
                Below are active posts directly retrieved from the blockchain indexer. Connect your wallet to like, comment, or tip.
              </p>
            </div>

            {feedLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <PostCardSkeleton />
                <PostCardSkeleton />
                <PostCardSkeleton />
              </div>
            ) : allPostsFeed && allPostsFeed.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {allPostsFeed.slice(0, 6).map((post, idx) => (
                  <div 
                    key={post.id} 
                    onClick={() => openPostModal(idx)}
                    className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden cursor-pointer hover:border-white/20 hover:scale-[1.02] transition-all duration-200 flex flex-col h-full group"
                  >
                    <div className="aspect-video w-full bg-black relative overflow-hidden">
                      <img 
                        src={post.imageUrl} 
                        alt={post.caption || "Decentralized Post"} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-6 flex flex-col justify-between flex-grow">
                      <div>
                        <div className="flex items-center space-x-2.5 mb-3">
                          <div className="w-6 h-6 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-[9px]">
                              {post.authorUsername ? post.authorUsername.slice(0, 2).toUpperCase() : '0X'}
                            </span>
                          </div>
                          <span className="text-xs text-white/60 font-mono truncate max-w-[150px]">
                            {post.authorUsername || formatAddress(post.author)}
                          </span>
                        </div>
                        <p className="text-white/80 text-sm line-clamp-3 leading-relaxed mb-4">
                          {post.caption || "No caption content"}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-4 border-t border-white/5 mt-auto">
                        <span className="text-[10px] text-white/40">
                          {new Date(post.timestamp).toLocaleDateString()}
                        </span>
                        <div className="flex items-center space-x-3 text-white/50">
                          <span className="text-xs flex items-center gap-1">
                            <svg className="w-3.5 h-3.5 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                            </svg>
                            {post.likes}
                          </span>
                          <span className="text-xs flex items-center gap-1">
                            <svg className="w-3.5 h-3.5 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            {post.tips?.toFixed(3)} ETH
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-white/[0.02] border border-white/10 rounded-2xl">
                <p className="text-white/60 text-sm">No posts currently loaded from indexer.</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="py-16 px-6 border-t border-white/5 bg-black">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center space-x-3">
              <img 
                src="/socio3.png" 
                alt="Socio3 Logo" 
                className="w-8 h-8 rounded-lg"
              />
              <span className="text-lg font-bold text-white tracking-wider">Socio3</span>
            </div>
            <div className="text-white/40 text-xs font-light">
              Built on Arbitrum & Polygon • Powered by IPFS & Account Abstraction
            </div>
          </div>
        </div>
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