import { useFamily } from "@/lib/queries";
import { describeVisibility, normEmails } from "@/lib/visibility";

// "יראו את זה: אמא, אבא, נועה ועוד 2"
export default function VisibilitySummary({ visibility, emails, prefix = "יראו את זה:" }) {
  const { data: family } = useFamily();
  const setting = { v: visibility || "family", emails: normEmails(emails) };
  return (
    <p className="px-1 text-[15px] leading-relaxed text-muted-foreground">
      {prefix} {describeVisibility(setting, family)}
    </p>
  );
}