import React, { useState, useRef } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { useContracts } from '../hooks/useContracts';
import { uploadToPinata, uploadMetadataToPinata, unpinFile, getIPFSUrl } from '../config/pinata';
import { savePostSettings } from '../services/postSettingsService';
import { indexPostForSearch } from '../services/postSearchService';
import LoadingModal from '../components/LoadingModal';
import SuccessModal from '../components/SuccessModal';
import ErrorModal from '../components/ErrorModal';
import ConnectWalletButton from '../components/ConnectWalletButton';

const Upload = () => {
  const { isConnected, account, disconnectWallet } = useWeb3();
  const { createPost } = useContracts();
  const [selectedFile, setSelectedFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showLoadingModal, setShowLoadingModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Advanced Options State
  const [allowComments, setAllowComments] = useState(true);
  const [showLikeCount, setShowLikeCount] = useState(true);

  const [validationStatus, setValidationStatus] = useState('idle'); // idle, validating, safe, unsafe, error
  const validationStatusRef = useRef('idle');
  const validationPromiseRef = useRef(null);
  const [pinataResult, setPinataResult] = useState(null);

  const updateValidationStatus = (status) => {
    validationStatusRef.current = status;
    setValidationStatus(status);
  };

  // AI Suggestion States
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const fetchAiSuggestions = async (hash = null, text = '') => {
    const targetHash = hash || pinataResult?.imageHash;
    const targetText = text || caption;
    if (!targetHash && !targetText.trim()) return;

    try {
      setSuggestLoading(true);
      setAiSuggestions(null);
      const res = await fetch(`${import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'}/api/ai/suggest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageHash: targetHash, caption: targetText })
      });
      if (res.ok) {
        const data = await res.json();
        setAiSuggestions(data);
      }
    } catch (err) {
      console.warn('Failed to fetch AI suggestions:', err);
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      updateValidationStatus('validating');
      setPinataResult(null);
      
      // Create preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);

      // Start background scanning
      validationPromiseRef.current = (async () => {
        try {
          console.log('Background: Uploading to IPFS...');
          const result = await uploadToPinata(file, ''); // Temporary caption
          
          if (result.success) {
            setPinataResult(result);
            console.log('Background: Validating content safety...');
            const imageUrl = getIPFSUrl(result.imageHash);
            
            const jigsawResponse = await fetch('https://api.jigsawstack.com/v1/validate/nsfw', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': import.meta.env.VITE_JIGSAWSTACK_API_KEY
              },
              body: JSON.stringify({ url: imageUrl })
            });

            const validation = await jigsawResponse.json();
            console.log('Background: NSFW Result:', validation);

            if (validation.nsfw) {
              updateValidationStatus('unsafe');
              setErrorMessage('NSFW content detected. This content violates our community guidelines and cannot be posted.');
              setShowErrorModal(true);
              // Cleanup immediately
              await unpinFile(result.imageHash);
              await unpinFile(result.ipfsHash);
            } else {
              updateValidationStatus('safe');
              // Fetch AI suggestions in background (Scenario C/D)
              fetchAiSuggestions(result.imageHash, caption);
            }
          } else {
            updateValidationStatus('error');
          }
        } catch (err) {
          console.error('Background validation error:', err);
          updateValidationStatus('error');
        }
      })();
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !caption.trim()) {
      setErrorMessage('Please select a file and add a caption before posting.');
      setShowErrorModal(true);
      return;
    }

    // Await background validation if still in flight
    if (validationPromiseRef.current) {
      setShowLoadingModal(true);
      await validationPromiseRef.current;
    }

    if (validationStatusRef.current === 'unsafe') {
      setShowLoadingModal(false);
      setErrorMessage('NSFW content detected. This content violates our community guidelines and cannot be posted.');
      setShowErrorModal(true);
      return;
    }

    if (validationStatusRef.current === 'error') {
      setShowLoadingModal(false);
      setErrorMessage('Content safety check failed. Please re-select the file and try again.');
      setShowErrorModal(true);
      return;
    }

    setIsUploading(true);
    setShowLoadingModal(true);
    
    try {
      let finalPinataResult = pinataResult;
      
      // If for some reason we don't have a result yet (e.g. background task failed but we want to retry here)
      if (!finalPinataResult) {
        console.log('Uploading to IPFS...');
        const result = await uploadToPinata(selectedFile, caption);
        if (!result.success) throw new Error(result.error);
        finalPinataResult = result;
      } else {
        // We already have the image uploaded, but we need to upload the metadata WITH the caption
        console.log('Uploading metadata to IPFS...');
        const metadataResult = await uploadMetadataToPinata(finalPinataResult.imageHash, caption);
        if (!metadataResult.success) throw new Error(metadataResult.error);
        finalPinataResult = metadataResult;
      }

      // Create post on blockchain
      console.log('Creating post on blockchain...');
      const postResult = await createPost(finalPinataResult.ipfsHash);
      
      // Save post settings & index for search
      try {
        const postId = postResult.postId;
        
        if (postId) {
          await savePostSettings(postId, account, {
            allowComments,
            showLikeCount
          });

          // Extract hashtags from caption (e.g. "#web3 #ethereum" -> ["#web3", "#ethereum"])
          const hashtags = caption.match(/#[a-zA-Z0-9_]+/g) || [];
          await indexPostForSearch(postId, caption, hashtags, account);

          // Trigger non-blocking AI enrichment on the backend
          fetch(`${import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'}/api/ai/enrich-post`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              postId: String(postId),
              caption,
              imageHash: finalPinataResult.imageHash || null,
              authorAddress: account
            })
          }).catch(err => console.warn('AI enrichment trigger failed:', err));
        }
      } catch (settingsError) {
        console.error('Failed to save post settings or index post:', settingsError);
      }
      
      setShowLoadingModal(false);
      setShowSuccessModal(true);
      
      // Reset form
      setSelectedFile(null);
      setCaption('');
      setPreviewUrl(null);
      setAllowComments(true);
      setShowLikeCount(true);
      setValidationStatus('idle');
      setPinataResult(null);

    } catch (error) {
      console.error('Upload error:', error);
      setShowLoadingModal(false);
      setErrorMessage(`Failed to create post: ${error.message}`);
      setShowErrorModal(true);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessModal(false);
    // Redirect to profile to see the new post
    window.location.href = '/profile';
  };

  const handleErrorClose = () => {
    setShowErrorModal(false);
    setErrorMessage('');
  };

  const handleRetry = () => {
    setShowErrorModal(false);
    setErrorMessage('');
    handleUpload();
  };

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-2xl font-bold mb-4">Connect Wallet to Upload</h2>
        <p className="text-gray-400 mb-8">Connect your wallet to start sharing your content with the world.</p>
        <div className="w-full max-w-xs mx-auto">
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  // If user is connected/authenticated but has no active wallet address (due to empty wallets array / disabled embedded wallets)
  if (isConnected && !account) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
          {/* Decorative background glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-orange-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="w-16 h-16 bg-orange-500/20 border border-orange-500/30 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <svg className="w-8 h-8 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>

          <h2 className="text-2xl font-bold mb-3 text-white">Wallet Syncing...</h2>
          <p className="text-white/70 mb-6 text-sm leading-relaxed">
            You authenticated successfully! However, your Web3 wallet address is not ready yet.
          </p>

          <div className="bg-black/40 border border-white/5 rounded-xl p-4 mb-8 text-left text-xs text-white/60 space-y-2">
            <p className="font-semibold text-white/80 flex items-center gap-1.5">
              <svg className="w-4 h-4 text-orange-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Administrator Action Required:
            </p>
            <p>
              Privy Embedded Wallets must be enabled in the Privy Dashboard:
            </p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Go to <strong className="text-white/80">Configuration &gt; App Settings</strong></li>
              <li>Enable <strong className="text-white/80">Embedded Wallets</strong></li>
              <li>Set auto-creation to <strong className="text-white/80">Automatic</strong></li>
            </ol>
          </div>

          <button
            onClick={disconnectWallet}
            className="w-full py-3.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg shadow-red-500/20 hover:shadow-red-500/30 flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout / Disconnect Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold text-white mb-2">Create New Post</h1>
        <p className="text-white/60 text-lg">Share your content with the Socio3 community</p>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
        {/* File Upload Area */}
        <div className="mb-8">
          <label className="block text-lg font-medium mb-4 text-white">Upload Media</label>
          {!previewUrl ? (
            <div className="border-2 border-dashed border-white/20 rounded-2xl p-12 text-center hover:border-white/40 transition-all duration-300 hover:bg-white/5">
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <p className="text-xl text-white mb-2">Drop your files here</p>
                <p className="text-white/60 mb-4">or click to browse</p>
                <p className="text-sm text-white/40">Supports PNG, JPG, GIF, MP4 up to 10MB</p>
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden">
                {selectedFile?.type.startsWith('image/') ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-full max-h-96 object-cover"
                  />
                ) : (
                  <video
                    src={previewUrl}
                    controls
                    className="w-full max-h-96"
                  />
                )}
                <button
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    setValidationStatus('idle');
                    setPinataResult(null);
                  }}
                  className="absolute top-4 right-4 bg-black/50 backdrop-blur-sm hover:bg-black/70 text-white rounded-full w-10 h-10 flex items-center justify-center transition-all duration-200"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Validation Status Indicator */}
              <div className={`p-4 rounded-xl border flex items-center space-x-3 transition-all duration-300 ${
                validationStatus === 'validating' ? 'bg-white/5 border-white/20 text-white/60' :
                validationStatus === 'safe' ? 'bg-green-500/10 border-green-500/20 text-green-400' :
                validationStatus === 'unsafe' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                validationStatus === 'error' ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400' :
                'hidden'
              }`}>
                {validationStatus === 'validating' && (
                  <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                )}
                {validationStatus === 'safe' && (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {(validationStatus === 'unsafe' || validationStatus === 'error') && (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                )}
                <span className="text-sm font-medium">
                  {validationStatus === 'validating' && "Scanning for inappropriate content..."}
                  {validationStatus === 'safe' && "Content safety verified"}
                  {validationStatus === 'unsafe' && "NSFW content detected. This file cannot be posted."}
                  {validationStatus === 'error' && "Safety check failed. Please re-select the file."}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Caption */}
        <div className="mb-8">
          <label className="block text-lg font-medium mb-4 text-white">Caption</label>
          <div className="relative">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption for your post... #hashtags #web3"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder-white/40 focus:outline-none focus:border-white/30 focus:bg-white/10 resize-none transition-all duration-200"
              rows={4}
              maxLength={500}
            />
            <div className="absolute bottom-4 right-6 text-sm text-white/60">
              {caption.length}/500
            </div>
          </div>
        </div>

        {/* AI Suggestions Panel */}
        {(suggestLoading || aiSuggestions) && (
          <div className="mb-8 relative rounded-2xl">
            {/* 1. Ambient Outer Bloom (Deep blur, wide projection) */}
            <div className="absolute inset-[-15px] pointer-events-none rounded-3xl overflow-hidden z-0 filter blur-[18px] opacity-30">
              <div 
                className="absolute top-[-100%] left-[-100%] w-[300%] h-[300%] animate-border-rotate"
                style={{
                  background: 'conic-gradient(from 0deg, #000000 0%, #000000 20%, #ffffff 25%, #000000 30%, #000000 70%, #ffffff 75%, #000000 80%, #000000 100%)'
                }}
              />
            </div>

            {/* 2. Core Inner Glow (Medium blur, edge highlighter) */}
            <div className="absolute inset-[-5px] pointer-events-none rounded-2xl overflow-hidden z-0 filter blur-[6px] opacity-45">
              <div 
                className="absolute top-[-100%] left-[-100%] w-[300%] h-[300%] animate-border-rotate"
                style={{
                  background: 'conic-gradient(from 0deg, #000000 0%, #000000 20%, #ffffff 25%, #000000 30%, #000000 70%, #ffffff 75%, #000000 80%, #000000 100%)'
                }}
              />
            </div>

            {/* 3. Solid Black Content Card */}
            <div className="p-8 bg-[#050506] border border-white/20 rounded-2xl relative z-10">
              {/* Content Container */}
              <div className="relative z-10">
                {suggestLoading ? (
                  <div className="flex items-center space-x-3 text-white/60 text-sm">
                    <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                    <span className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-white/70 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                      </svg>
                      AI is generating caption and hashtag suggestions...
                    </span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white/95 flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        AI Suggestions
                      </span>
                      <div className="flex items-center space-x-3">
                        <button 
                          onClick={() => fetchAiSuggestions(pinataResult?.imageHash, caption)}
                          className="text-xs text-white/60 hover:text-white/90 transition-colors flex items-center gap-1.5"
                          disabled={suggestLoading}
                        >
                          <svg className={`w-3.5 h-3.5 ${suggestLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38" />
                          </svg>
                          Regenerate
                        </button>
                        <span className="text-white/20">|</span>
                        <button 
                          onClick={() => setAiSuggestions(null)}
                          className="text-xs text-white/40 hover:text-white/80 transition-colors"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    {/* Suggested Caption */}
                    {aiSuggestions.description && !caption.trim() && (
                      <div className="p-3 bg-white/5 border border-white/5 rounded-xl text-left">
                        <h5 className="text-xs font-semibold text-white/50 mb-1">Suggested Caption</h5>
                        <p className="text-sm text-white/80 italic mb-2">"{aiSuggestions.description}"</p>
                        <button
                          onClick={() => setCaption(aiSuggestions.description)}
                          className="px-3 py-1.5 bg-white text-black text-xs font-semibold rounded-lg hover:bg-white/80 transition-colors"
                        >
                          Apply Caption
                        </button>
                      </div>
                    )}

                    {/* Suggested Hashtags */}
                    {aiSuggestions.hashtags && aiSuggestions.hashtags.length > 0 && (
                      <div>
                        <h5 className="text-xs font-semibold text-white/50 mb-3">Suggested Hashtags (click to add)</h5>
                        <div className="flex flex-wrap gap-3">
                          {aiSuggestions.hashtags.map((tag) => (
                            <button
                              key={tag}
                              onClick={() => {
                                if (!caption.toLowerCase().includes(tag.toLowerCase())) {
                                  setCaption(prev => prev.trim() ? `${prev.trim()} ${tag}` : tag);
                                }
                              }}
                              className="px-4 py-1.5 bg-white hover:bg-white/90 text-black font-semibold rounded-full text-xs transition-all shadow-[0_0_12px_rgba(255,255,255,0.7)] border border-white"
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Manual AI trigger if content exists but no suggestions are active */}
        {(pinataResult?.imageHash || caption.trim()) && !aiSuggestions && !suggestLoading && (
          <div className="mb-8 flex justify-end">
            <button
              onClick={() => fetchAiSuggestions(pinataResult?.imageHash, caption)}
              className="text-xs bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 px-4 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 shadow-sm"
            >
              <svg className="w-3.5 h-3.5 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>Generate AI Suggestions</span>
            </button>
          </div>
        )}

        {/* Advanced Options */}
        <div className="mb-8">
          <details className="group">
            <summary className="flex items-center justify-between cursor-pointer text-white font-medium mb-4 hover:text-white/80 transition-colors">
              <span>Advanced Options</span>
              <svg className="w-5 h-5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            <div className="space-y-6 pl-4 border-l-2 border-white/20">
              {/* Allow Comments Toggle */}
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-white/80 font-medium">Allow comments</span>
                  <span className="text-sm text-white/60">Let people comment on your post</span>
                </div>
                <button
                  onClick={() => setAllowComments(!allowComments)}
                  className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                    allowComments 
                      ? 'bg-white hover:bg-white/80' 
                      : 'bg-white/20 hover:bg-white/30'
                  }`}
                >
                  <div className={`w-5 h-5 ${allowComments ? 'bg-black' : 'bg-white'} rounded-full absolute top-0.5 transition-all duration-300 ${
                    allowComments ? 'right-0.5' : 'left-0.5'
                  }`}></div>
                </button>
              </div>
              
              {/* Show Like Count Toggle */}
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-white/80 font-medium">Show like count</span>
                  <span className="text-sm text-white/60">Display the number of likes publicly</span>
                </div>
                <button
                  onClick={() => setShowLikeCount(!showLikeCount)}
                  className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                    showLikeCount 
                      ? 'bg-white hover:bg-white/80' 
                      : 'bg-white/20 hover:bg-white/30'
                  }`}
                >
                  <div className={`w-5 h-5 ${showLikeCount ? 'bg-black' : 'bg-white'} rounded-full absolute top-0.5 transition-all duration-300 ${
                    showLikeCount ? 'right-0.5' : 'left-0.5'
                  }`}></div>
                </button>
              </div>
              
              {/* Settings Preview */}
              <div className="mt-4 p-3 bg-white/5 rounded-xl border border-white/10">
                <h4 className="text-sm font-medium text-white/80 mb-2">Post Settings Preview:</h4>
                <div className="space-y-1 text-xs text-white/60">
                  <div className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${allowComments ? 'bg-white' : 'bg-white/40'}`}></div>
                    <span>Comments: {allowComments ? 'Enabled' : 'Disabled'}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${showLikeCount ? 'bg-white' : 'bg-white/40'}`}></div>
                    <span>Like count: {showLikeCount ? 'Visible' : 'Hidden'}</span>
                  </div>
                </div>
              </div>
            </div>
          </details>
        </div>



        {/* Post Button */}
        <button
          onClick={handleUpload}
          disabled={!selectedFile || !caption.trim() || isUploading || validationStatus === 'unsafe' || validationStatus === 'validating'}
          className="w-full bg-white hover:bg-white/80 text-black py-4 rounded-2xl font-semibold text-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none transition-colors"
        >
          {isUploading ? (
            <div className="flex items-center justify-center space-x-3">
              <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
              <span>Publishing to Blockchain...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center space-x-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              <span>Share Post</span>
            </div>
          )}
        </button>
      </div>

      {/* Loading Modal */}
      <LoadingModal
        isOpen={showLoadingModal}
        title="Publishing Your Post"
        message="Your content is being uploaded to IPFS and saved to the blockchain..."
      />

      {/* Success Modal */}
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={handleSuccessClose}
        title="Post Published!"
        message="Your post has been successfully published to the blockchain! You'll be redirected to your profile to see it."
      />

      {/* Error Modal */}
      <ErrorModal
        isOpen={showErrorModal}
        onClose={handleErrorClose}
        title="Upload Failed"
        message={errorMessage}
        onRetry={handleRetry}
      />
    </div>
  );
};

export default Upload;