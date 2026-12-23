import { Suspense } from "react";
import { RoomClient } from "@/components/RoomClient";

async function RoomContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <RoomClient code={code.toUpperCase()} />;
}

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-20 text-center text-emerald-100">
          <div className="text-4xl animate-bounce mb-3">🎅</div>
          <p className="text-sm">Loading North Pole Room...</p>
        </div>
      }
    >
      <RoomContent params={params} />
    </Suspense>
  );
}
