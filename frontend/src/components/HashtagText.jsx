import React from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Renders caption text with clickable hashtags.
 * Hashtags link to /explore?q=<tag> (without the # prefix).
 */
const HashtagText = ({ text, className = '' }) => {
  const navigate = useNavigate();

  if (!text) return null;

  // Split on hashtag boundaries, keeping the hashtags as separate tokens
  const parts = text.split(/(#[a-zA-Z0-9_]+)/g);

  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.match(/^#[a-zA-Z0-9_]+$/)) {
          const tag = part.slice(1); // strip the #
          return (
            <span
              key={i}
              className="text-blue-400 hover:text-blue-300 cursor-pointer hover:underline transition-colors"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/explore?q=${encodeURIComponent(tag)}`);
              }}
            >
              {part}
            </span>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </span>
  );
};

export default HashtagText;
