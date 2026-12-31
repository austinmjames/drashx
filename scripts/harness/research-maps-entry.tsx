// Synthetic public research map (#492). Not part of the app.
import { createRoot } from "react-dom/client";
import { MapsTimelines } from "../../app/research/maps-timelines/workspace";
import mapLand from "../../data/research/map-land.json";
import mapWorld from "../../data/research/map-world.json";
import type { MapPlace, MapRegion } from "../../lib/research-maps";

const spots: [string, number, number][] = [["Jerusalem", 31.7767, 35.2342], ["Bethlehem", 31.7054, 35.2024], ["Capernaum", 32.8803, 35.5733], ["Rome", 41.8933, 12.4829], ["Babylon", 32.5422, 44.4214], ["Tarshish", 36.9, -6.4], ["Cush", 15.6, 32.5]];
const places: MapPlace[] = spots.map(([name, latitude, longitude], i) => ({ id: `place:${String(i).padStart(24, "0")}`, name, description: "Synthetic place", aliases: [], referenceCount: 9 - i, locations: [{ modernId: `m${i}`, name, latitude, longitude, wikidataId: "Q1", score: null }], associationCount: 1, geographyId: null, geographySlug: null, supplemental: false }));
createRoot(document.getElementById("root")!).render(<MapsTimelines world={mapWorld.world as MapRegion} regions={mapLand.regions as MapRegion[]} places={places} initialPlace={null} naming="neutral" initialTradition="" initialView="map" events={[]} />);
