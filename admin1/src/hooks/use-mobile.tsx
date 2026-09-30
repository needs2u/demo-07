import * as React from "react";

// Was 768px — the exact width of a portrait iPad Mini (and close to most
// other tablets), which meant those viewports got treated as "desktop":
// the persistent 256px expanded sidebar rendered instead of the off-canvas
// one, and didn't leave enough room for the main content (measured ~57px
// horizontal overflow on every page at 768px). 1024px matches Tailwind's
// own `lg:` breakpoint, so phones AND tablets (portrait or landscape) get
// the collapsible sidebar, and only real desktop widths keep it persistent.
const MOBILE_BREAKPOINT = 1024;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}
