import { useEffect, useRef } from 'react';

/** Bungkus elemen agar muncul halus saat masuk layar. */
export default function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        el.dataset.reveal = 'shown';
        io.disconnect();
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} data-reveal="" style={{ '--delay': `${delay}ms` }} className={className} {...rest}>
      {children}
    </Tag>
  );
}
