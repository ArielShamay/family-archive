import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getBackdropPhotos } from "@/lib/backdrop-fns";
import { Image } from "@/components/ui/image";

const HOLD_MS = 7000;

/** Crossfades between photos of albums this person may see. */
export default function RotatingBackdrop() {
  const { data } = useQuery({
    queryKey: ["backdrop", "photos"],
    queryFn: () => getBackdropPhotos(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const photos = data?.photos || [];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (photos.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % photos.length), HOLD_MS);
    return () => clearInterval(timer);
  }, [photos.length]);

  if (!photos.length) return null;

  return (
    <div className="absolute inset-0">
      {photos.map((photo, i) => (
        <Image
          key={photo.id}
          src={photo.url}
          alt=""
          fittingType="fill"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      {/* Warm wash, so the photos join the summer palette. Without albums it never renders. */}
      <div className="photo-wash absolute inset-0" />
    </div>
  );
}