// ProfileHeaderSkeleton.jsx
// Skeleton for the Profile page header card.
// Mirrors: avatar (128px) + name bar + bio bar + 4 stat boxes + action buttons.

const ProfileHeaderSkeleton = () => {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 mb-8">
      <div className="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8">

        {/* ── Avatar ── */}
        <div className="skeleton-shimmer skeleton-pill w-32 h-32 flex-shrink-0" />

        {/* ── Profile Info ── */}
        <div className="flex-1 w-full space-y-4">
          {/* Name */}
          <div className="skeleton-shimmer h-8 w-48 rounded-xl" />
          {/* Address */}
          <div className="skeleton-shimmer h-4 w-32 rounded-full" />
          {/* Bio */}
          <div className="skeleton-shimmer h-4 w-64 rounded-full" />

          {/* ── Stats row ── */}
          <div className="grid grid-cols-2 gap-4 md:flex md:space-x-8 py-2">
            {[80, 96, 96, 112].map((w, i) => (
              <div key={i} className="text-center md:text-left space-y-1">
                <div className="skeleton-shimmer h-7 rounded-lg mx-auto md:mx-0" style={{ width: w }} />
                <div className="skeleton-shimmer h-3 w-12 rounded-full mx-auto md:mx-0" />
              </div>
            ))}
          </div>

          {/* ── Action buttons ── */}
          <div className="flex space-x-3 pt-1">
            <div className="skeleton-shimmer h-10 w-32 rounded-xl" />
            <div className="skeleton-shimmer h-10 w-20 rounded-xl" />
            <div className="skeleton-shimmer h-10 w-20 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileHeaderSkeleton;
