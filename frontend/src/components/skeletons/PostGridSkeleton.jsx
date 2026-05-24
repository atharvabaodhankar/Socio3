// PostGridSkeleton.jsx
// Skeleton for 3-column image grids used in:
//   - Profile page (Posts / Liked / Saved tabs)
//   - Explore sidebar (Top Posts)
// Each cell mirrors the real aspect-square post thumbnail.

const PostGridSkeleton = ({ count = 9, gap = 'gap-1 md:gap-4' }) => {
  return (
    <div className={`grid grid-cols-3 ${gap}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="skeleton-shimmer aspect-square rounded-lg md:rounded-2xl"
        />
      ))}
    </div>
  );
};

export default PostGridSkeleton;
