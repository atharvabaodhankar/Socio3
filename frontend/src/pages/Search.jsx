import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSearch } from "../hooks/useSearch";
import { useWeb3 } from "../context/Web3Context";
import { getDisplayName } from "../services/profileService";
import { getIPFSUrl } from "../config/pinata";
import FollowButton from "../components/FollowButton";
import AutoScrollButton from "../components/AutoScrollButton";
import ConnectWalletButton from "../components/ConnectWalletButton";

// V2 Search Additions
import { searchPosts } from "../services/postSearchService";
import { getPostById } from "../services/graphService";
import { enrichPosts } from "../hooks/usePosts";
import PostCard from "../components/PostCard";
import PostModal from "../components/PostModal";
import PostCardSkeleton from "../components/skeletons/PostCardSkeleton";

const Search = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatAddress, isConnected, account } = useWeb3();
  const { searchResults: userResults, loading: userLoading, error: userError, searchUsers, clearSearch: clearUserSearch } = useSearch();
  
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "users");
  const [postResults, setPostResults] = useState([]);
  const [postLoading, setPostLoading] = useState(false);
  const [postError, setPostError] = useState(null);
  
  const [selectedPostIndex, setSelectedPostIndex] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Perform search when query or activeTab changes
  useEffect(() => {
    const delayedSearch = setTimeout(async () => {
      const trimmedQuery = query.trim();
      if (trimmedQuery) {
        setSearchParams({ q: query, tab: activeTab });
        
        if (activeTab === "users") {
          searchUsers(trimmedQuery);
        } else {
          // Post search logic (Option C - Firestore prefix index + Graph enrichment)
          try {
            setPostLoading(true);
            setPostError(null);
            
            // 1. Get matching post IDs from Firestore searchTerms index
            const matches = await searchPosts(trimmedQuery, 15);
            
            if (matches.length > 0) {
              // 2. Fetch full post details from The Graph in parallel
              const graphFetchPromises = matches.map(async (match) => {
                try {
                  const graphPost = await getPostById(match.postId);
                  return graphPost;
                } catch (err) {
                  console.warn(`[Search] Graph post fetch failed for ID: ${match.postId}`, err.message);
                  return null;
                }
              });
              
              const graphPosts = await Promise.all(graphFetchPromises);
              const validPosts = graphPosts.filter(p => p !== null && !p.isRemoved);
              
              // 3. Enrich posts with IPFS content and Firebase social metrics
              const enriched = await enrichPosts(validPosts);
              setPostResults(enriched);
            } else {
              setPostResults([]);
            }
          } catch (err) {
            console.error('[Search] Post search error:', err);
            setPostError('Failed to search posts. Please try again.');
          } finally {
            setPostLoading(false);
          }
        }
      } else {
        clearUserSearch();
        setPostResults([]);
        setSearchParams({});
      }
    }, 400);

    return () => clearTimeout(delayedSearch);
  }, [query, activeTab]);

  const handleUserClick = (address) => {
    navigate(`/profile/${address}`);
  };

  const openPostModal = (index) => {
    setSelectedPostIndex(index);
    setIsModalOpen(true);
  };

  const closePostModal = () => {
    setIsModalOpen(false);
    setSelectedPostIndex(null);
  };

  const goToNextPost = () => {
    if (selectedPostIndex < postResults.length - 1) {
      setSelectedPostIndex(selectedPostIndex + 1);
    }
  };

  const goToPrevPost = () => {
    if (selectedPostIndex > 0) {
      setSelectedPostIndex(selectedPostIndex - 1);
    }
  };

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-2xl font-bold mb-4">Connect Wallet to Search</h2>
        <p className="text-gray-400 mb-8">
          Connect your wallet to search for posts, hashtags, and creators.
        </p>
        <div className="w-full max-w-xs mx-auto">
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  const isLoading = activeTab === "users" ? userLoading : postLoading;
  const error = activeTab === "users" ? userError : postError;
  const hasResults = activeTab === "users" ? userResults.length > 0 : postResults.length > 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Search Socio3</h1>
        <p className="text-white/60 text-lg">
          Discover creators, trending posts, and hashtags
        </p>
      </div>

      {/* Search Input */}
      <div className="mb-6">
        <div className="relative max-w-2xl">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400"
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
            ref={inputRef}
            type="text"
            placeholder={activeTab === "users" ? "Search creators by name or wallet address..." : "Search posts by keywords or #hashtags..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 text-white placeholder-white/40 pl-12 pr-12 py-4 rounded-2xl text-lg focus:outline-none focus:ring-2 focus:ring-white/20 transition-all duration-200"
          />
          {query && (
            <button
              onClick={() => {
                setQuery("");
                clearUserSearch();
                setPostResults([]);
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

      {/* Tabs */}
      <div className="flex space-x-2 mb-8 p-1 bg-white/5 border border-white/10 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab("users")}
          className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
            activeTab === "users"
              ? "bg-white text-black shadow-lg"
              : "text-white/60 hover:text-white"
          }`}
        >
          Users
        </button>
        <button
          onClick={() => setActiveTab("posts")}
          className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
            activeTab === "posts"
              ? "bg-white text-black shadow-lg"
              : "text-white/60 hover:text-white"
          }`}
        >
          Posts
        </button>
      </div>

      {/* Search Content */}
      <div>
        {isLoading && (
          <div className="space-y-6">
            {activeTab === "users" ? (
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

        {error && (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-white/60"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Search Error</h3>
            <p className="text-white/60">{error}</p>
          </div>
        )}

        {!isLoading && !error && query && !hasResults && (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-white/60"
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
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">No Results Found</h3>
            <p className="text-white/60">
              {activeTab === "users"
                ? "Try searching by username, display name, or wallet address"
                : "Try searching by keywords, authors, or hashtags (e.g. #web3)"}
            </p>
          </div>
        )}

        {/* User Search Results */}
        {!isLoading && activeTab === "users" && userResults.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-white mb-4">
              Creators Found ({userResults.length})
            </h2>
            <div className="grid gap-4">
              {userResults.map((result) => (
                <SearchResultCard
                  key={result.address}
                  result={result}
                  onClick={() => handleUserClick(result.address)}
                  formatAddress={formatAddress}
                />
              ))}
            </div>
          </div>
        )}

        {/* Post Search Results */}
        {!isLoading && activeTab === "posts" && postResults.length > 0 && (
          <div className="max-w-xl mx-auto space-y-6">
            <h2 className="text-xl font-semibold text-white mb-2">
              Posts Found ({postResults.length})
            </h2>
            {postResults.map((post, index) => (
              <PostCard
                key={post.id}
                post={post}
                onClick={() => openPostModal(index)}
              />
            ))}
          </div>
        )}

        {/* Empty State / Tips */}
        {!query && (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-white/60"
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
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              {activeTab === "users" ? "Search for Creators" : "Search for Posts"}
            </h3>
            <p className="text-white/60">
              {activeTab === "users"
                ? "Search by username, display name, bio, or wallet address"
                : "Search posts by text caption keywords, authors, or #hashtags"}
            </p>
            <div className="mt-6 text-sm text-white/40 space-y-2">
              <p className="flex items-center justify-center space-x-2">
                <span>Examples:</span>
                <span className="text-white/60 bg-white/5 px-2 py-0.5 rounded">
                  {activeTab === "users" ? "atharva" : "#web3"}
                </span>
                <span className="text-white/60 bg-white/5 px-2 py-0.5 rounded">
                  {activeTab === "users" ? "0x7593..." : "socialfi"}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Auto Scroll Button */}
      <AutoScrollButton />

      {/* Post Details Modal */}
      {isModalOpen && selectedPostIndex !== null && (
        <PostModal
          post={postResults[selectedPostIndex]}
          isOpen={isModalOpen}
          onClose={closePostModal}
          onNext={goToNextPost}
          onPrev={goToPrevPost}
          hasNext={selectedPostIndex < postResults.length - 1}
          hasPrev={selectedPostIndex > 0}
        />
      )}
    </div>
  );
};

const SearchResultCard = ({ result, onClick, formatAddress }) => {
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

export default Search;
