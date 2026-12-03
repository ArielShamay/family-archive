import { FolderInput, FolderPlus, Lock, Trash2, X } from "lucide-react";

export default function SelectionBar({ count, onAction, onClear }) {
  const actions = [
    { id: "move", icon: FolderInput, label: "העבר לאלבום" },
    { id: "add", icon: FolderPlus, label: "הוסף לאלבום נוסף" },
    { id: "privacy", icon: Lock, label: "פרטיות" },
    { id: "delete", icon: Trash2, label: "מחק", danger: true },
  ];
  return (
    <div className="fixed z-40 inset-x-2 bottom-[calc(var(--tabs-h)+12px)] lg:bottom-6 lg:right-[264px] lg:left-6 mx-auto max-w-3xl rounded-lg border bg-card shadow-float p-2">
      <div className="flex items-center gap-1">
        <button type="button" onClick={onClear} className="h-14 px-3 flex items-center gap-2 rounded-md hover:bg-secondary font-medium shrink-0">
          <X className="h-5 w-5" />
          <span>{count} נבחרו</span>
        </button>
        <div className="flex-1 grid grid-cols-4 gap-1">
          {actions.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onAction(a.id)}
              className={`h-14 flex flex-col items-center justify-center gap-0.5 rounded-md hover:bg-secondary text-xs sm:text-sm font-medium leading-tight text-center ${a.danger ? "text-destructive" : ""}`}
            >
              <a.icon className="h-5 w-5" />
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}