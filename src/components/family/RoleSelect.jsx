import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const ROLES = {
  admin: { label: "מנהל", hint: "רואה הכול ומנהל את המשפחה" },
  contributor: { label: "תורם", hint: "יוצר אלבומים ומעלה תמונות" },
  viewer: { label: "צופה", hint: "צופה בלבד" },
};

export default function RoleSelect({ value, onChange, disabled }) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled} dir="rtl">
      <SelectTrigger className="h-12 min-w-32 rounded-md text-[16px]"><SelectValue /></SelectTrigger>
      <SelectContent>
        {Object.entries(ROLES).map(([v, r]) => (
          <SelectItem key={v} value={v}>{r.label} · <span className="text-muted-foreground">{r.hint}</span></SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}