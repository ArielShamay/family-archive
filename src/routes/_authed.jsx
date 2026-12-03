import { useEffect } from "react";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import { useAuth } from "@/lib/AuthContext";
import { ensureMembership } from "@/lib/server-fns";
import { onUploadsCommitted } from "@/lib/uploadQueue";
import { useAvatarUrl } from "@/lib/queries";
import AppShell from "@/components/layout/AppShell";
import UploadPanel from "@/components/upload/UploadPanel";
import OfflineBanner from "@/components/common/OfflineBanner";
import PermissionPrompt from "@/components/common/PermissionPrompt";
import WelcomeFlow from "@/components/onboarding/WelcomeFlow";
import { VisibilityInfoProvider } from "@/components/sharing/VisibilityInfo";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  component: AuthedLayout,
});

function AuthedLayout() {
  const ctx = Route.useRouteContext();
  const auth = useAuth();
  const me = auth.user || ctx.user;
  const qc = useQueryClient();
  const avatarUrl = useAvatarUrl(me?.avatar_uri);

  // Applies the family role from the invitation on first sign-in.
  useQuery({
    queryKey: ["membership", me?.id],
    queryFn: async () => {
      const r = await ensureMembership();
      if (r.changed) {
        await auth.refresh();
        // The family role gates people and tree reads, so re-run them once it is set.
        qc.invalidateQueries({ queryKey: ["people"] });
        qc.invalidateQueries({ queryKey: ["tree"] });
      }
      return r;
    },
    staleTime: Infinity,
  });

  useEffect(
    () =>
      onUploadsCommitted(() => {
        qc.invalidateQueries({ queryKey: ["albums"] });
        qc.invalidateQueries({ queryKey: ["media"] });
      }),
    [qc],
  );

  return (
    <VisibilityInfoProvider>
      <AppShell user={{ ...me, avatar_url: avatarUrl }}>
        <Outlet />
      </AppShell>
      <UploadPanel />
      <OfflineBanner />
      {/* Explains the camera and location permissions before the system asks. */}
      <PermissionPrompt />
      {me && !me.onboarded && <WelcomeFlow user={me} onDone={() => auth.refresh()} />}
    </VisibilityInfoProvider>
  );
}