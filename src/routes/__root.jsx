import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { ThemeProvider } from "@/lib/ThemeContext";
import SummerBackdrop from "@/components/summer/SummerBackdrop";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { STALE_MODULE_SCRIPT } from "@/lib/staleModule";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      // viewport-fit=cover: the app paints behind the notch and the home indicator, and the
      // floating pieces keep clear of it with env(safe-area-inset-*).
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "הארכיון המשפחתי" },
      { name: "description", content: "ארכיון התמונות הפרטי של המשפחה" },
      { name: "theme-color", content: "#D8EEF8" },
      // A Referer is required by the OpenStreetMap tile policy: never strip it.
      { name: "referrer", content: "strict-origin-when-cross-origin" },
    ],
    // No icon link: the platform adds the app's logo when serving.
    // System fonts only: no web font download, so text renders instantly and natively.
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  return (
    <AuthProvider>
      <ThemeProvider>
        {/* Follows the device's reduce-motion setting for every framer-motion animation. */}
        <MotionConfig reducedMotion="user">
          {/* One fixed layer behind every screen, auth pages included. */}
          <SummerBackdrop />
          <Outlet />
          {/* Above the tab bar and clear of the home indicator. */}
          <Toaster position="bottom-center" dir="rtl" offset="calc(var(--tabs-h) + 12px)" mobileOffset="calc(var(--tabs-h) + 12px)" />
        </MotionConfig>
      </ThemeProvider>
    </AuthProvider>
  );
}

// The document. There is no index.html: the server renders <html> from here.
function RootDocument({ children }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <HeadContent />
        {/* Applies the saved theme before paint, so night never flashes light. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {/* Reloads once if the preview server swapped a module URL mid-session. */}
        <script dangerouslySetInnerHTML={{ __html: STALE_MODULE_SCRIPT }} />
      </head>
      {/* data-react-root: the builder's preview bridge looks for #root and falls back to this. */}
      <body data-react-root="true">
        {children}
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}