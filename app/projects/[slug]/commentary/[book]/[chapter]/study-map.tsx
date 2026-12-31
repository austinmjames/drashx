"use client";

import { useEffect, useEffectEvent, useState } from "react";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import { TerrainCredit, TerrainLabels, TerrainLayer, useMapTerrain } from "@/app/components/map-terrain";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { useWorldViewport, WorldMapSvg } from "@/app/components/world-map";
import { useKeptFetch } from "@/lib/kept-fetch";
import { zoomLimitAt } from "@/lib/map-terrain";
import { researchNameLabel } from "@/lib/research-display";
import { fitMapViewport, inMapViewport, mapViewportDefault, spreadViewport } from "@/lib/research-map-viewport";
import { mapPosition, naturalEarthSource, type MapRegion } from "@/lib/research-maps";
import { chapterPlacesHref, type ChapterPlaces } from "@/lib/verse-research";
import { studyChipClass, StudyVerses, useStudyHere, useStudyLink, type StudyPart } from "./study-view";

const world = mapWorld.world as MapRegion, regions = mapLand.regions as MapRegion[];
type Place = ChapterPlaces["places"][number];
const at = (place: Place | undefined) => (place?.points ?? []).flatMap(point => { const xy = mapPosition(world, point); return xy ? [xy] : []; });

/** The places this chapter names (AUS-298). */
export function StudyMap(props: StudyPart) {
  const { found, failed, retry } = useKeptFetch<ChapterPlaces>(chapterPlacesHref(props.passage.book, props.passage.chapter));
  if (!found) return failed ? <StatusNotice tone="error" retry={retry}>The map could not be loaded.</StatusNotice> : <Skeleton className="h-full w-full" />;
  return <PlacesMap {...props} places={found.places} />;
}
function PlacesMap({ id, passage, shown, show, beside, onLink, onHere, places }: StudyPart & { places: Place[] }) {
  const [chosen, setChosen] = useState(id), [asked, setAsked] = useState(id), place = places.find(one => one.id === chosen);
  const [opened, setOpened] = useState(""), linked = (one: Place) => one.verses.includes(shown);
  // Beside the text, another verse brings its own place without a new map. A place it also names stays.
  if (asked !== id) { setAsked(id); if (!place || !linked(place)) { setChosen(id); setOpened(""); } }
  useStudyHere("map", chosen, onHere);
  useStudyLink(beside && place && opened === place.id ? { name: researchNameLabel(place.name), verses: place.verses } : null, onLink);
  const viewport = useWorldViewport(world, fitMapViewport(place ? at(place) : places.flatMap(at), world.width, world.height), mapViewportDefault, zoomLimitAt, true), terrain = useMapTerrain(viewport), { unit, view } = viewport;
  const markers = places.flatMap(one => at(one).map(xy => ({ place: one, xy }))).sort((a, b) => Number(a.place.id === chosen) - Number(b.place.id === chosen) || Number(linked(a.place)) - Number(linked(b.place)));
  const reveal = useEffectEvent(() => { const points = places.filter(one => one.id === chosen || linked(one)).flatMap(at); if (points.some(point => !inMapViewport(view, world.width, world.height, point))) viewport.fit(points); });
  useEffect(() => { if (beside) reveal(); }, [beside, shown]);
  function choose(one: Place, fit: boolean) {
    setChosen(one.id); setOpened(one.id); if (fit) viewport.fit(at(one));
    // The verse below names the place; the one being studied stays when it does.
    if (!beside && !one.verses.includes(shown)) show(one.verses.includes(passage.verse) ? passage.verse : one.verses[0]);
  }
  function press(one: Place, xy: [number, number]) {
    if (viewport.wasDragged()) return;
    const spread = spreadViewport(view, xy, markers.map(marker => marker.xy), 26 * unit, world.width, world.height);
    if (spread) viewport.fit(spread); else choose(one, false);
  }
  return <div className="flex h-full min-w-0 flex-col gap-2">
    <div className="relative min-h-32 min-w-0 flex-1 overflow-hidden rounded-2xl">
      <WorldMapSvg className={terrain.data ? "dx-map-physical" : ""} viewport={viewport} regions={regions} label={`Possible modern locations of places in ${passage.title} ${passage.chapter}. The same places are listed below`}>
        <TerrainLayer terrain={terrain} />
        <TerrainLabels terrain={terrain} markers={markers.map(marker => marker.xy)} places={[...markers].reverse().map(marker => ({ name: researchNameLabel(marker.place.name), xy: marker.xy }))} />
        {markers.map(({ place: one, xy }, index) => { const active = one.id === chosen, named = linked(one); return <g key={index} data-marker={one.id} data-linked={named || undefined} transform={`translate(${xy.join(" ")}) scale(${unit})`} className="cursor-pointer" aria-hidden="true" onClick={() => press(one, xy)}>
          <title>{researchNameLabel(one.name)}</title><circle r="22" fill="transparent" /><circle r={active ? 9 : 6} fill={active || named ? "var(--md-sys-color-primary)" : "var(--bg-surface)"} stroke={active || named ? "var(--bg-surface)" : "var(--md-sys-color-primary)"} strokeWidth="2" />
        </g>; })}
      </WorldMapSvg>
    </div>
    <div className="dx-scroll grid max-h-[45%] min-w-0 shrink-0 gap-1 overflow-y-auto overscroll-contain">
      <div role="group" aria-label="Places in this chapter" className="flex min-w-0 flex-wrap gap-x-1">{places.map(one => <button key={one.id} type="button" aria-pressed={one.id === chosen} onClick={() => choose(one, true)} className={studyChipClass}>{linked(one) && <><span aria-hidden="true" className="me-1.5 size-1.5 shrink-0 rounded-full bg-md-primary" /><span className="sr-only">In this verse: </span></>}{researchNameLabel(one.name)}</button>)}</div>
      {place && <section aria-label="Selected place" className="grid min-w-0 gap-1 text-sm">
        {place.description && <p className="wrap-anywhere">{place.description}</p>}
        <p className="text-fg-secondary wrap-anywhere">{place.points.length > 1 ? "Suggested sites" : "Suggested site"}: {place.points.map(point => researchNameLabel(point.name)).join(", ")}. Approximate modern {place.points.length > 1 ? "locations" : "location"}.</p>
        <StudyVerses chapter={passage.chapter} verses={place.verses} shown={shown} show={show} />
      </section>}
      <p className="text-xs text-fg-secondary">Modern geography. <a className="underline" href={naturalEarthSource.rightsEvidence} target="_blank" rel="noreferrer">Made with Natural Earth</a>.<TerrainCredit terrain={terrain} /> Places: STEPBible TIPNR and OpenBible.info (CC BY 4.0); points from Wikidata (CC0).</p>
    </div>
  </div>;
}
