# 0004: Maps and location provider

- Status: Proposed. Adopted as the default for Phases 3 and 5; product owner to confirm.
- Date: 2026-12-09

## Context
Quickfix needs address search, map display and distance-based discovery in Ghana. Many Ghanaian addresses are informal; GhanaPost GPS digital addresses (e.g. `GA-123-4567`) are widely used.

## Decision
- **Google Maps Platform** (Maps JavaScript and Places) for map display and address autocomplete. Its place data for Ghana is the strongest of the options. The browser key is restricted by HTTP referrer.
- Addresses store structured fields plus latitude/longitude and an optional GhanaPost GPS code. The server validates that coordinates are in range and doesn't trust the client's distances.
- Distance and coverage use latitude/longitude with the haversine formula inside a `locations` module. A professional's coverage area is a centre point plus a radius. PostGIS can replace this module later without API changes.
- **Without a key:** address entry falls back to a manual form, the map area says it isn't configured, and distance features use stored coordinates where they exist. Nothing simulates a map.

## Alternatives considered
- OpenStreetMap with Leaflet and Nominatim: free, but much weaker address search for Ghana, and Nominatim's usage policy rules out production autocomplete.
- Mapbox: good maps, weaker place data for Ghana.

## Consequences
- Google Maps has usage costs. Cap them with quotas in the Google Cloud console.
- Precise service addresses are only shown to the customer, the assigned professional and admins. Public views get the area only.
