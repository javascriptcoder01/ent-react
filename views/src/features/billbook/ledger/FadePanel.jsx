import { useEffect, useState } from "react";

/**
 * One tab's content. Stays mounted once opened (hidden while another tab is active), so switching back is instant;
 * when it becomes active it fades and slides in. Reduced-motion users get no animation.
 */
export default function FadePanel({ active, children }) {
  const [shown, setShown] = useState(active);

  useEffect(() => {
    if (!active) return undefined;
    setShown(false);
    // two frames: let the panel be painted hidden first, then start the transition
    let second;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [active]);

  return (
    <div
      role="tabpanel"
      hidden={!active}
      className={`transition duration-300 ease-out motion-reduce:transition-none ${shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}
    >
      {children}
    </div>
  );
}
