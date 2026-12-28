import { useEffect, useState } from 'react';

export function useScrollState() {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setScrollY(Math.max(0, window.scrollY));
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const collapseProgress = Math.min(1, Math.max(0, scrollY / 130));
  const isScrolled = scrollY > 24;

  return { scrollY, isScrolled, collapseProgress };
}
