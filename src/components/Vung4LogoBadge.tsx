import React from 'react';

interface Props {
  size?: number;
  className?: string;
}

export const Vung4LogoBadge: React.FC<Props> = ({ size = 40, className = '' }) => {
  return (
    <img
      src="/icons/logo.svg"
      alt="Vùng 4 Hải Quân"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`rounded-full object-cover shrink-0 ${className}`}
    />
  );
};
