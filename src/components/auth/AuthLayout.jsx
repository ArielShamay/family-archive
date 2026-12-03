import KineticTitle from "@/components/summer/KineticTitle";

/** The sign-in shell: the summer sky behind a single material card. */
export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary">
            <Icon className="h-7 w-7" aria-hidden="true" />
          </span>
          <KineticTitle
            text={title}
            className="text-[32px] font-bold leading-tight tracking-[-0.02em] md:text-[36px]"
          />
          {subtitle && <p className="mt-1.5 text-[15px] text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="material rounded-2xl p-6 md:p-8">{children}</div>
        {footer && <p className="mt-5 text-center text-[13px] text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}