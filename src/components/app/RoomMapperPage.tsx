"use client";

import dynamic from "next/dynamic";

const RoomMapper = dynamic(() => import("./RoomMapper"), { ssr: false });

export default function RoomMapperPage() {
  return <RoomMapper />;
}
