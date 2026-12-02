import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import AlbumCard from "@/components/albums/AlbumCard";

export const Route = createFileRoute("/")({ component: Home });

// Temporary sample data (preview only) until the real albums are wired.
const SAMPLE = [
  { id: "s1", name: "דלתון", date_start: "1985", date_end: "2021", photo_count: 412, visibility: "family", img: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800" },
  { id: "s2", name: "חתונה של סבא וסבתא", date_start: "1962", photo_count: 86, visibility: "family", img: "https://images.unsplash.com/photo-1519741497674-611481863552?w=800" },
  { id: "s3", name: "ילדות בתל אביב", date_start: "1990", date_end: "1999", photo_count: 230, visibility: "selected", img: "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=800" },
  { id: "s4", name: "טיול לאיטליה", date_start: "2018", photo_count: 154, visibility: "family", img: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=800" },
];

function Home() {
  return (
    <AppShell>
      <div className="flex items-center justify-between gap-3 py-6">
        <h1 className="font-heading font-bold text-[32px]">אלבומים</h1>
        <button className="hidden lg:flex items-center gap-2 h-12 px-5 rounded-md bg-primary text-primary-foreground font-medium">
          <Plus className="h-5 w-5" /> אלבום חדש
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-x-4 gap-y-6">
        {SAMPLE.map((a) => (
          <AlbumCard key={a.id} album={a} coverUrl={a.img} />
        ))}
      </div>
    </AppShell>
  );
}