import { useCallback, useRef, useState } from 'react';

export function usePointerTilt(maxDeg = 10) {
  const rafRef = useRef(0);
  const [transform, setTransform] = useState(
    'perspective(1000px) rotateX(0deg) rotateY(0deg)'
  );

  const onPointerMove = useCallback(
    (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        setTransform(
          `perspective(1000px) rotateX(${(-ny * maxDeg).toFixed(2)}deg) rotateY(${(nx * maxDeg).toFixed(2)}deg)`
        );
      });
    },
    [maxDeg]
  );

  const onPointerLeave = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg)');
  }, []);

  return { transform, onPointerMove, onPointerLeave };
}
