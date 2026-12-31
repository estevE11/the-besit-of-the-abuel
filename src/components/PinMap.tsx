import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet/dist/leaflet.css";
import { t as tr, tx, getLocale } from "../lib/language";
import type { Place } from "../lib/mapPlaces";
import "./PinMap.css";

export function PinMap({
  places,
  current = false,
}: {
  places: Place[];
  current?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [tileError, setTileError] = useState(false);
  const locale = getLocale();
  useEffect(() => {
    if (!host.current) return;
    const map = L.map(host.current, {
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      maxZoom: 19,
      minZoom: 2,
    });
    mapRef.current = map;
    map.setView([35, 0], 2);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        keepBuffer: 0,
      },
    ).addTo(map);
    tiles.on("tileerror", () => setTileError(true));
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(host.current);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [selector, label] of [
      [".leaflet-control-zoom-in", tr("Zoom in")],
      [".leaflet-control-zoom-out", tr("Zoom out")],
    ]) {
      const button = host.current?.querySelector(selector);
      button?.setAttribute("title", label);
      button?.setAttribute("aria-label", label);
    }
    const weights = new Map<L.Marker, number>();
    function icon(count: number, cluster = false) {
      return L.divIcon({
        className: `besit-map-pin ${cluster ? "is-cluster" : ""}`,
        html: `<span>${count.toLocaleString(locale)}</span>`,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });
    }
    const group = L.markerClusterGroup({
      maxClusterRadius: 48,
      showCoverageOnHover: false,
      animate: false,
      iconCreateFunction: (cluster) =>
        icon(
          cluster
            .getAllChildMarkers()
            .reduce((sum, marker) => sum + (weights.get(marker) || 1), 0),
          true,
        ),
    });
    for (const place of places) {
      const marker = L.marker([place.latitude, place.longitude], {
        icon: icon(place.count),
        title: current
          ? tr("Your current location")
          : tx("{0} logs here", [place.count]),
      });
      weights.set(marker, place.count);
      const popup = document.createElement("div");
      popup.textContent = current
        ? tr("Your current location")
        : tx("{0} logs here", [place.count]);
      marker.bindPopup(popup);
      group.addLayer(marker);
    }
    group.addTo(map);
    if (places.length)
      map.fitBounds(group.getBounds(), {
        padding: [35, 35],
        maxZoom: current ? 17 : 15,
        animate: false,
      });
    else map.setView([35, 0], 2, { animate: false });
    return () => {
      map.removeLayer(group);
    };
  }, [places, current, locale]);
  return (
    <div
      className={`pin-map ${current ? "current-location-map" : "stats-location-map"}`}
    >
      <div
        ref={host}
        className="pin-map-canvas"
        aria-label={
          current ? tr("Current location map") : tr("Log locations map")
        }
      />
      {tileError && (
        <p className="map-tile-note">
          {tr(
            "Map tiles unavailable. Pins still work; reconnect to load the map.",
          )}
        </p>
      )}
    </div>
  );
}
