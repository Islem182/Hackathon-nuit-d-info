import { useEffect, useState } from 'react';
import { animate } from 'framer-motion';

export function useCountUp(value, duration = 1) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const c = animate(0, value || 0, { duration, ease: 'easeOut', onUpdate: (v) => setDisplay(v) });
    return () => c.stop();
  }, [value, duration]);
  return display;
}
