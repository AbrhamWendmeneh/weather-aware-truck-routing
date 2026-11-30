import type { LocationRef } from "@/services/api/types";

export const DEMO_ORIGIN: LocationRef = {
  id: "loc-denver-co",
  label: "Denver, CO",
  coordinates: [-104.9903, 39.7392],
};

export const DEMO_DESTINATION: LocationRef = {
  id: "loc-slc-ut",
  label: "Salt Lake City, UT",
  coordinates: [-111.891, 40.7608],
};

/** Demo gazetteer. Only Denver <-> Salt Lake City has route fixtures; the rest exercise errors. */
export const DEMO_LOCATIONS: LocationRef[] = [
  DEMO_ORIGIN,
  DEMO_DESTINATION,
  { id: "loc-cheyenne-wy", label: "Cheyenne, WY", coordinates: [-104.8202, 41.14] },
  { id: "loc-grand-junction-co", label: "Grand Junction, CO", coordinates: [-108.5506, 39.0639] },
  { id: "loc-boise-id", label: "Boise, ID", coordinates: [-116.2023, 43.615] },
];
