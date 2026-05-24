// PostCardSkeleton.jsx
// Skeleton placeholder that mirrors the real PostCard dimensions.
// Uses the Boneyard pattern: skeleton blocks sized to match rendered leaf nodes.

const PostCardSkeleton = () => {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
      {/* ── Card Header: avatar + name + timestamp ── */}
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center space-x-3">
          {/* Avatar circle */}
          <div className="skeleton-shimmer skeleton-pill w-10 h-10 flex-shrink-0" />
          <div className="space-y-2">
            {/* Username */}
            <div className="skeleton-shimmer h-3.5 w-28 rounded-full" />
            {/* Timestamp */}
            <div className="skeleton-shimmer h-2.5 w-20 rounded-full" />
          </div>
        </div>
        {/* Options button placeholder */}
        <div className="skeleton-shimmer w-6 h-6 rounded-full" />
      </div>

      {/* ── Post Image ── */}
      <div className="skeleton-shimmer w-full aspect-square rounded-none" style={{ borderRadius: 0 }} />

      {/* ── Action Row: like / comment / tip ── */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {/* Like button */}
            <div className="skeleton-shimmer h-6 w-14 rounded-full" />
            {/* Comment button */}
            <div className="skeleton-shimmer h-6 w-14 rounded-full" />
            {/* Tip button */}
            <div className="skeleton-shimmer h-6 w-16 rounded-full" />
          </div>
          {/* Save button */}
          <div className="skeleton-shimmer h-6 w-6 rounded-full" />
        </div>

        {/* ── Caption lines ── */}
        <div className="space-y-2 pt-1">
          <div className="skeleton-shimmer h-3 w-full rounded-full" />
          <div className="skeleton-shimmer h-3 w-3/4 rounded-full" />
        </div>
      </div>
    </div>
  );
};

export default PostCardSkeleton;
