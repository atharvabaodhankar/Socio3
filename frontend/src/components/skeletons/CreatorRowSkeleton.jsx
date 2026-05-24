// CreatorRowSkeleton.jsx
// Skeleton for a single "Trending Creator" sidebar row.
// Mirrors: avatar (40px) + name bar + sub-bar + follow button pill.

const CreatorRowSkeleton = ({ count = 5 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center justify-between py-1">
          <div className="flex items-center space-x-3">
            {/* Avatar circle */}
            <div className="skeleton-shimmer skeleton-pill w-10 h-10 flex-shrink-0" />
            <div className="space-y-2">
              {/* Name */}
              <div className="skeleton-shimmer h-3.5 rounded-full" style={{ width: `${80 + (i % 3) * 20}px` }} />
              {/* Sub-info (followers • posts) */}
              <div className="skeleton-shimmer h-2.5 w-24 rounded-full" />
            </div>
          </div>
          {/* Follow button */}
          <div className="skeleton-shimmer h-7 w-16 rounded-xl flex-shrink-0" />
        </div>
      ))}
    </>
  );
};

export default CreatorRowSkeleton;
