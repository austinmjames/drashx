// Synthetic project map editor (#493, #494). Not part of the app. Saves always fail, so the draft-kept notice shows.
import { createRoot } from "react-dom/client";
import { MapEditor } from "../../app/projects/[slug]/maps/map-editor";
import mapLand from "../../data/research/map-land.json";
import mapWorld from "../../data/research/map-world.json";
import type { MapRegion } from "../../lib/research-maps";

const point = (id: string, label: string, latitude: number, longitude: number) => ({ id, kind: "custom" as const, label, latitude, longitude, certainty: "approximate" as const, source: "", note: "", icon: "pin" as const });
const document_ = { points: [point("a", "Jerusalem", 31.7767, 35.2342), point("b", "בֵּית לֶחֶם", 31.7054, 35.2024), point("c", "Rome", 41.8933, 12.4829), point("d", "Alexandria", 31.2, 29.9)], routes: [{ id: "r", label: "Synthetic voyage", waypoints: ["a", "d", "c"], style: "dash" as const, note: "" }], display: "labels" as const };
createRoot(document.getElementById("root")!).render(<main className="grid gap-4 p-4"><MapEditor project={1} maps={[{ id: "m", title: "Synthetic map", revision: 1, document: document_ }]} evidence={[]} world={mapWorld.world as MapRegion} regions={mapLand.regions as MapRegion[]} canEdit /></main>);
