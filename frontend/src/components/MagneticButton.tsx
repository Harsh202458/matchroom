'use client';

import React, { useRef } from 'react';

interface MagneticButtonProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Visual "magnetic" wrapper for a call to action.
 * Renders a <span>, so it can sit inside a <Link> (a <button> inside an <a> is
 * invalid HTML and confuses keyboard and screen-reader users). The pull effect
 * writes the transform straight to the DOM: no React re-render per mouse move,
 * and it is skipped for touch input and reduced-motion users.
 */
export default function MagneticButton({ children, className = '', strength = 8, ...props }: MagneticButtonProps) {
  const ref = useRef<HTMLSpanElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * strength;
    const y = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * strength;
    el.style.transition = 'transform 0.1s linear';
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const handlePointerLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
    el.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <span
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-flex ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
