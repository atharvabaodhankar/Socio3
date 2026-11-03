import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import { usePosts, enrichPosts } from '../hooks/usePosts';
import { useTrendingCreators } from '../hooks/useTrending';
import { getDisplayName } from '../services/profileService';
import PostCard from '../components/PostCard';
import PostModal from '../components/PostModal';
import FollowButton from '../components/FollowButton';
import AutoScrollButton from '../components/AutoScrollButton';
import PostCardSkeleton from '../components/skeletons/PostCardSkeleton';
import PostGridSkeleton from '../components/skeletons/PostGridSkeleton';
import CreatorRowSkeleton from '../components/skeletons/CreatorRowSkeleton';

// Search Imports
import { useSearch } from '../hooks/useSearch';
import { searchPosts } from '../services/postSearchService';
import { getPostById } from '../services/graphService';
import { getIPFSUrl } from '../config/pinata';
import { Coins } from 'lucide-react';

const Explore = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isConnected, formatAddress, account } = useWeb3();
  const [activeTab, setActiveTab] = useState('trending');
  const [selectedPostIndex, setSelectedPostIndex] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Search States
  const urlQuery = searchParams.get('q') || searchParams.get('query') || searchParams.get('tag') || '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [searchTab, setSearchTab] = useState('posts');
  const [postSearchResults, setPostSearchResults] = useState([]);
  const [postSearchLoading, setPostSearchLoading] = useState(false);
  const [postSearchError, setPostSearchError] = useState(null);

  // Sync if URL search params change (e.g. hashtag clicked)
  useEffect(() => {
    const q = searchParams.get('q') || searchParams.get('query') || searchParams.get('tag') || '';
    if (q !== searchQuery) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  const { searchResults: userSearchResults, loading: userSearchLoading, error: userSearchError, searchUsers, clearSearch: clearUserSearch } = useSearch();

  // Debounced Search Effect
  useEffect(() => {
    const delayedSearch = setTimeout(async () => {
      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery) {
        if (searchTab === 'users') {
          searchUsers(trimmedQuery);
        } else {
          try {
            setPostSearchLoading(true);
            setPostSearchError(null);
            
            const matches = await searchPosts(trimmedQuery, 15);
            if (matches.length > 0) {
              const graphFetchPromises = matches.map(async (match) => {
                try {
                  const graphPost = await getPostById(match.postId);
                  return graphPost;
                } catch (err) {
                  console.warn(`[Explore Search] Graph post fetch failed for ID: ${match.postId}`, err.message);
                  return null;
                }
              });
              
              const graphPosts = await Promise.all(graphFetchPromises);
              const validPosts = graphPosts.filter(p => p !== null && !p.isRemoved);
              const enriched = await enrichPosts(validPosts);
              setPostSearchResults(enriched);
            } else {
              setPostSearchResults([]);
            }
          } catch (err) {
            console.error('[Explore Search] Post search error:', err);
            setPostSearchError('Failed to search posts. Please try again.');
          } finally {
            setPostSearchLoading(false);
          }
        }
      } else {
        clearUserSearch();
        setPostSearchResults([]);
      }
    }, 400);

    return () => clearTimeout(delayedSearch);
  }, [searchQuery, searchTab]);

  // Map tab to Graph ordering
  const getOrderParams = () => {
    switch (activeTab) {
      case 'trending': return { orderBy: 'likesCount', orderDirection: 'desc' };
      case 'tipped': return { orderBy: 'tipsTotal', orderDirection: 'desc' };
      case 'recent': default: return { orderBy: 'timestamp', orderDirection: 'desc' };
    }
  };

  const { orderBy, orderDirection } = getOrderParams();
  const { posts, loading, error } = usePosts(null, orderBy, orderDirection);
  
  // Fetch trending creators (exclude current user)
  const { trendingCreators, loading: creatorsLoading } = useTrendingCreators(account, 5);
  
  // Use posts directly since they are now sorted by the server
  const sortedPosts = posts;

  const tabs = [
    { id: 'trending', label: 'Trending', icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" clipRule="evenodd" />
      </svg>
    ) },
    { id: 'tipped', label: 'Most Tipped', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
      </svg>
    ) },
    { id: 'recent', label: 'Recent', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ) }
  ];

  const openPostModal = (index) => {
    setSelectedPostIndex(index);
    setIsModalOpen(true);
  };

  const closePostModal = () => {
    setIsModalOpen(false);
    setSelectedPostIndex(null);
  };

  const currentPostList = searchQuery ? postSearchResults : sortedPosts;

  const goToNextPost = () => {
    if (selectedPostIndex < currentPostList.length - 1) {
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
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Explore</h1>
        <p className="text-white/60 text-lg">Discover trending posts and new creators</p>
      </div>

      {/* Search Input */}
      <div className="mb-8 max-w-2xl">
        <div className="relative">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-white/40"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder="Search posts, hashtags, or creators..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 text-white placeholder-white/40 pl-12 pr-12 py-4 rounded-2xl text-lg focus:outline-none focus:ring-2 focus:ring-white/20 transition-all duration-200"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                clearUserSearch();
                setPostSearchResults([]);
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <svg
                className="w-5 h-5 text-white/40"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      {searchQuery ? (
        /* Search Results View */
        <div className="space-y-6">
          {/* Search tabs inside Explore */}
          <div className="flex space-x-2 mb-8 p-1 bg-white/5 border border-white/10 rounded-2xl w-fit">
            <button
              onClick={() => setSearchTab("posts")}
              className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                searchTab === "posts"
                  ? "bg-white text-black shadow-lg"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Posts
            </button>
            <button
              onClick={() => setSearchTab("users")}
              className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                searchTab === "users"
                  ? "bg-white text-black shadow-lg"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Creators
            </button>
          </div>

          <div>
            {(searchTab === "posts" ? postSearchLoading : userSearchLoading) && (
              <div className="space-y-6">
                {searchTab === "users" ? (
                  <div className="text-center py-16">
                    <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-white/60">Searching creators...</p>
                  </div>
                ) : (
                  <div className="max-w-xl mx-auto space-y-6">
                    <PostCardSkeleton />
                    <PostCardSkeleton />
                  </div>
                )}
              </div>
            )}

            {/* Error Message */}
            {(searchTab === "posts" ? postSearchError : userSearchError) && (
              <div className="text-center py-16">
                <h3 className="text-xl font-semibold text-white mb-2">Search Error</h3>
                <p className="text-white/60">
                  {searchTab === "posts" ? postSearchError : userSearchError}
                </p>
              </div>
            )}

            {/* No Results */}
            {!(searchTab === "posts" ? postSearchLoading : userSearchLoading) &&
             !(searchTab === "posts" ? postSearchError : userSearchError) &&
             (searchTab === "posts" ? postSearchResults.length === 0 : userSearchResults.length === 0) && (
              <div className="text-center py-16">
                <h3 className="text-xl font-semibold text-white mb-2">No Results Found</h3>
                <p className="text-white/60">
                  {searchTab === "posts"
                    ? "Try searching by keywords, authors, or hashtags (e.g. #web3)"
                    : "Try searching by username or wallet address"}
                </p>
              </div>
            )}

            {/* Post Search Results */}
            {!(searchTab === "posts" ? postSearchLoading : userSearchLoading) &&
             searchTab === "posts" && postSearchResults.length > 0 && (
              <div className="max-w-xl mx-auto space-y-6">
                <h2 className="text-xl font-semibold text-white mb-2">
                  Posts Found ({postSearchResults.length})
                </h2>
                {postSearchResults.map((post, index) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onClick={() => openPostModal(index)}
                  />
                ))}
              </div>
            )}

            {/* Creator Search Results */}
            {!(searchTab === "posts" ? postSearchLoading : userSearchLoading) &&
             searchTab === "users" && userSearchResults.length > 0 && (
              <div className="space-y-4 max-w-xl">
                <h2 className="text-xl font-semibold text-white mb-4">
                  Creators Found ({userSearchResults.length})
                </h2>
                <div className="grid gap-4">
                  {userSearchResults.map((result) => (
                    <ExploreSearchResultCard
                      key={result.address}
                      result={result}
                      onClick={() => navigate(`/profile/${result.address}`)}
                      formatAddress={formatAddress}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Regular Explore Tab & Feed Layout */
        <>
          {/* Filter tabs */}
          <div className="flex space-x-2 mb-8 p-1 bg-white/5 border border-white/10 rounded-2xl w-full md:w-fit overflow-x-auto no-scrollbar">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-3 rounded-xl font-medium transition-all duration-200 flex items-center space-x-2 whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white/20 text-white shadow-lg'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Desktop Layout */}
      <div className="hidden lg:block">
        <div className="flex justify-center gap-8">
          {/* Main Feed - Instagram style centered */}
          <div className="w-full max-w-[470px] lg:max-w-[614px] space-y-6">
            {loading ? (
              /* Skeleton: 3 PostCard placeholders while Graph data loads */
              <>
                <PostCardSkeleton />
                <PostCardSkeleton />
                <PostCardSkeleton />
              </>
            ) : error ? (
              <div className="text-center py-16">
                <p className="text-white/60 mb-4">Error loading posts: {error}</p>
                <button 
                  onClick={() => window.location.reload()} 
                  className="bg-white hover:bg-white/80 text-black px-6 py-3 rounded-xl font-medium transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : sortedPosts.length > 0 ? (
              sortedPosts.map((post, index) => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  onClick={() => openPostModal(index)}
                />
              ))
            ) : (
              <div className="text-center py-16">
                <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-white">No Posts Yet</h3>
                <p className="text-white/60">Be the first to share something amazing!</p>
              </div>
            )}
          </div>

          {/* Sidebar - Fixed width */}
          <div className="w-[320px] space-y-6 flex-shrink-0">
            {/* Trending Creators */}
            <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
              <h3 className="text-lg font-semibold mb-4 text-white">Trending Creators</h3>
              <div className="space-y-4">
                {creatorsLoading ? (
                  <CreatorRowSkeleton count={5} />
                ) : trendingCreators.length > 0 ? (
                  trendingCreators.map((creator, index) => (
                    <div key={creator.address} className="flex items-center justify-between">
                      <div 
                        className="flex items-center space-x-3 cursor-pointer hover:bg-white/5 rounded-lg p-2 -m-2 transition-colors"
                        onClick={() => navigate(`/profile/${creator.address}`)}
                      >
                        <div className="relative">
                          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
                            <span className="text-black font-semibold text-sm">{index + 1}</span>
                          </div>
                          {/* Trending badge */}
                          <div className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center">
                            <svg className="w-2.5 h-2.5 text-black" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" clipRule="evenodd" />
                            </svg>
                          </div>
                        </div>
                        <div>
                          <p className="font-medium text-white text-sm hover:text-white/80 transition-colors">
                            {creator.profile?.exists 
                              ? getDisplayName(creator.profile, creator.address)
                              : formatAddress(creator.address)
                            }
                          </p>
                          <p className="text-xs text-white/60">
                            {creator.followerCount} followers • {creator.postCount} posts
                          </p>
                        </div>
                      </div>
                      <FollowButton 
                        userAddress={creator.address}
                        size="small"
                        variant="primary"
                      />
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4">
                    <p className="text-white/60 text-sm">No trending creators yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Top Posts Grid — reuses the top 9 from the current sorted feed */}
            <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
              <h3 className="text-lg font-semibold mb-4 text-white">Top Posts</h3>
              {loading ? (
                <PostGridSkeleton count={9} gap="gap-2" />
              ) : sortedPosts.slice(0, 9).length > 0 ? (
                  sortedPosts.slice(0, 9).map((post, index) => (
                    <div 
                      key={post.id} 
                      className="aspect-square bg-white/10 rounded-lg cursor-pointer hover:scale-105 transition-transform relative group overflow-hidden"
                      onClick={() => openPostModal(index)}
                    >
                      {post.imageUrl ? (
                        <img 
                          src={post.imageUrl} 
                          alt="Top Post" 
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <div className="w-full h-full flex items-center justify-center" style={{display: post.imageUrl ? 'none' : 'flex'}}>
                        <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="absolute top-2 left-2 bg-white text-black text-xs font-bold px-2 py-1 rounded-full">
                        #{index + 1}
                      </div>
                      <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                        <div className="flex items-center space-x-2 text-xs text-white">
                          <div className="flex items-center space-x-1">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                            </svg>
                            <span>{post.likes}</span>
                          </div>
                          {post.tips > 0 && (
                            <div className="flex items-center space-x-1">
                              <Coins className="w-3 h-3 text-purple-400" />
                              <span>{post.tips.toFixed(3)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
              ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="aspect-square bg-white/10 rounded-lg flex items-center justify-center">
                        <span className="text-white/40 text-xs">No posts</span>
                      </div>
                    ))}
                  </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="lg:hidden">
        {loading ? (
          /* Skeleton: 3x4 grid for mobile while data loads */
          <PostGridSkeleton count={12} gap="gap-1" />
        ) : sortedPosts.length > 0 ? (
          <>
            {/* Posts Grid for Mobile */}
            <div className="grid grid-cols-3 gap-1 mb-8">
              {sortedPosts.slice(0, 12).map((post, index) => (
                <div 
                  key={post.id} 
                  onClick={() => openPostModal(index)}
                  className="aspect-square bg-white/10 cursor-pointer hover:opacity-80 transition-opacity overflow-hidden"
                >
                  <img 
                    src={post.imageUrl} 
                    alt="Post" 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                  <div className="w-full h-full hidden items-center justify-center">
                    <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              ))}
            </div>

            {/* Feed View Toggle */}
            <div className="text-center mb-8">
              <button className="bg-white hover:bg-white/80 text-black px-6 py-3 rounded-xl font-medium transition-colors">
                Switch to Feed View
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold mb-3 text-white">No Posts Yet</h3>
            <p className="text-white/60">Be the first to share something amazing!</p>
          </div>
        )}
      </div>

      {/* Load more */}
      <div className="text-center mt-12">
        <button className="bg-white/5 border border-white/10 px-8 py-4 rounded-xl font-medium hover:bg-white/10 transition-all duration-200 text-white">
          Load More Posts
        </button>
      </div>
        </>
      )}

      {/* Post Modal */}
      <PostModal
        post={selectedPostIndex !== null ? currentPostList[selectedPostIndex] : null}
        isOpen={isModalOpen}
        onClose={closePostModal}
        onNext={goToNextPost}
        onPrev={goToPrevPost}
        hasNext={selectedPostIndex !== null && selectedPostIndex < currentPostList.length - 1}
        hasPrev={selectedPostIndex !== null && selectedPostIndex > 0}
      />

      {/* Auto Scroll Button */}
      <AutoScrollButton />
    </div>
  );
};

const ExploreSearchResultCard = ({ result, onClick, formatAddress }) => {
  const displayName = getDisplayName(result.profile, result.address);

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors">
      <div className="flex items-center justify-between">
        <div
          className="flex items-center space-x-4 flex-1 cursor-pointer"
          onClick={onClick}
        >
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
            {result.profile?.profileImage ? (
              <img
                src={getIPFSUrl(result.profile.profileImage, 128)}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-black font-semibold text-lg">
                {displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 mb-1">
              <h3 className="font-semibold text-white text-lg truncate">
                {displayName}
              </h3>
              {result.matchType === "username" && (
                <span className="text-xs bg-white/10 text-white/80 px-2 py-1 rounded-full flex-shrink-0">
                  Username
                </span>
              )}
              {result.matchType === "displayName" && (
                <span className="text-xs bg-white/10 text-white/80 px-2 py-1 rounded-full flex-shrink-0">
                  Name
                </span>
              )}
            </div>
            <p className="text-sm text-white/60 truncate mb-2">
              {formatAddress(result.address)}
            </p>
            {result.profile?.bio && (
              <p className="text-sm text-white/80 line-clamp-2">
                {result.profile.bio}
              </p>
            )}
          </div>
        </div>

        <div className="ml-4 flex-shrink-0">
          <FollowButton
            userAddress={result.address}
            size="medium"
            variant="primary"
            showFollowerCount={true}
          />
        </div>
      </div>
    </div>
  );
};

export default Explore;