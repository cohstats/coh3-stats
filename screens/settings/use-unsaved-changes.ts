import { useEffect } from "react";
import { getAuthState } from "../../src/auth/auth-store";

const isPlainLeftClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Asks before the page is left while `dirty`:
 * - in-app links (settings menu, header, footer, ...) → `window.confirm`, cancel keeps the page
 * - closing or reloading the tab, external links → the browser's own "Leave site?" dialog
 *
 * Programmatic navigations (the login redirect when the Session ended) are not asked about, the
 * unsaved changes are lost then.
 */
export const useUnsavedChangesGuard = (dirty: boolean, message: string): void => {
  useEffect(() => {
    if (!dirty) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers need returnValue set
      event.returnValue = "";
    };

    // Capture phase on the document runs before React's handlers (next/link) on the root
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event)) return;

      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== "_self")) return;
      if (anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      // Other sites: beforeunload asks
      if (url.origin !== window.location.origin) return;
      // Same page (hash links)
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }
      if (getAuthState().status !== "authenticated") return;

      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, message]);
};
