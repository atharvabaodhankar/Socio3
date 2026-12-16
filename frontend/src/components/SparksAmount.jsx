import React from 'react';
import { Zap } from 'lucide-react';

// The one Sparks icon: a filled bolt in the surrounding text color.
export const SparksIcon = ({ className = 'w-4 h-4' }) => (
  <Zap className={`${className} shrink-0 fill-current`} aria-hidden="true" />
);

// The one way to show a Sparks amount: bolt + number (+ "Sparks").
const SparksAmount = ({
  value,
  label = true,
  prefix = '',
  className = '',
  iconClassName = 'w-3.5 h-3.5',
}) => (
  <span className={`inline-flex items-center gap-1.5 ${className}`}>
    <SparksIcon className={iconClassName} />
    <span>
      {prefix}
      {(Number(value) || 0).toLocaleString()}
      {label ? ' Sparks' : ''}
    </span>
  </span>
);

export default SparksAmount;
