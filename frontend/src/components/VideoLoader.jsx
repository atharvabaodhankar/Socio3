import React, { useRef, useEffect } from 'react';

/**
 * Square-cropped video loader using 0830.mp4.
 * Perfectly crops the portrait video into a seamless 1:1 glowing logo animation.
 */
const VideoLoader = ({ size = 'md', className = '' }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, []);

  const sizeClasses = {
    xs: 'w-10 h-10 rounded-xl',
    sm: 'w-16 h-16 rounded-2xl',
    md: 'w-28 h-28 rounded-2xl',
    lg: 'w-36 h-36 rounded-3xl',
    xl: 'w-52 h-52 md:w-64 md:h-64 rounded-3xl',
  };

  const selectedSize = sizeClasses[size] || sizeClasses.md;

  return (
    <div className={`relative aspect-square overflow-hidden flex items-center justify-center bg-black border border-white/10 shadow-[0_0_30px_rgba(255,255,255,0.05)] ${selectedSize} ${className}`}>
      <video
        ref={videoRef}
        src="/0830.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="w-full h-full object-cover pointer-events-none"
      />
    </div>
  );
};

export default VideoLoader;
