import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { ThemeProvider } from "@/lib/ThemeContext";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { STALE_MODULE_SCRIPT } from "@/lib/staleModule";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "הארכיון המשפחתי" },
      { name: "description", content: "ארכיון התמונות הפרטי של המשפחה" },
      { name: "theme-color", content: "#FFF8EE" },
      // A Referer is required by the OpenStreetMap tile policy: never strip it.
      { name: "referrer", content: "strict-origin-when-cross-origin" },
    ],
    // No icon link: the platform adds the app's logo when serving.
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },

      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Amatic+SC:wght@700&family=Rubik:wght@400;500;600;700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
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
          <Outlet />
          <Toaster position="bottom-center" dir="rtl" offset={88} />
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