import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const innerRef = React.useRef<HTMLInputElement | null>(null);

    // React attaches `wheel` listeners as passive by default, so
    // preventDefault() through the onWheel prop is silently a no-op —
    // scrolling over a focused number input can still step its value even
    // with a JS handler attached. A native, explicitly non-passive listener
    // is the only way to actually block the browser's default action.
    React.useEffect(() => {
      const el = innerRef.current;
      if (!el || type !== "number") return;
      const handler = (e: WheelEvent) => e.preventDefault();
      el.addEventListener("wheel", handler, { passive: false });
      return () => el.removeEventListener("wheel", handler);
    }, [type]);

    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          // Hides the native up/down spinner buttons on number inputs —
          // Chrome/Safari/Edge via the pseudo-elements, Firefox via
          // appearance:textfield.
          type === "number" && "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          className,
        )}
        ref={(node) => {
          innerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
        }}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
