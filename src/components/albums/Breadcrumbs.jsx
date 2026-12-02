import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

export default function Breadcrumbs({ album, parent }) {
  const sep = <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />;
  return (
    <nav aria-label="מיקום" className="flex items-center gap-1 py-3 text-[15px] overflow-x-auto no-scrollbar whitespace-nowrap">
      <Link to="/" className="min-h-10 flex items-center px-1 text-muted-foreground hover:text-foreground">אלבומים</Link>
      {parent && (
        <>
          {sep}
          <Link to="/albums/$albumId" params={{ albumId: parent.id }} className="min-h-10 flex items-center px-1 text-muted-foreground hover:text-foreground">
            {parent.name}
          </Link>
        </>
      )}
      {sep}
      <span className="min-h-10 flex items-center px-1 font-medium" aria-current="page">{album.name}</span>
    </nav>
  );
}