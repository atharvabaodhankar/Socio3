// StorySkeleton.jsx
// Skeleton for the horizontal story circles row on the Home feed.
// Mirrors: 6 circles (64px w/h) each with a short name bar below.

const StorySkeleton = ({ count = 6 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex-shrink-0 text-center space-y-2">
          {/* Story circle */}
          <div className="skeleton-shimmer skeleton-pill w-16 h-16 mx-auto" />
          {/* Name below */}
          <div className="skeleton-shimmer h-2.5 w-12 rounded-full mx-auto" />
        </div>
      ))}
    </>
  );
};

export default StorySkeleton;
