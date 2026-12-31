import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isLocalRoadmapOrigin } from "@/lib/roadmaps/local-origin";
import { RoadmapFile } from "./roadmap-file";

export default async function RoadmapFilePage() {
  const origin = process.env.TRELLIX_LOCAL_ROADMAP_ORIGIN;
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.VERCEL ||
    !isLocalRoadmapOrigin(origin)
  ) {
    notFound();
  }

  const request = await headers();
  if (request.get("host") !== new URL(origin).host) {
    notFound();
  }

  return (
    <RoadmapFile
      origin={origin}
      trial={process.env.TRELLIX_ROADMAP_TRIAL === "1"}
    />
  );
}
