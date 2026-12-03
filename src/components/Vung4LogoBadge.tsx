import React from 'react';

interface Props {
  size?: number;
  className?: string;
}

export const Vung4LogoBadge: React.FC<Props> = ({ size = 40, className = '' }) => {
  return (
    <img
      src="/icons/logo-v4.png"
      alt="Vùng 4 Hải Quân"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 drop-shadow-xs ${className}`}
    />
  );
};
