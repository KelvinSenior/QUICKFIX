# 0004: Maps and location provider

- Status: Accepted (confirmed by the product owner, 2026-12-10)
- Date: 2026-12-09

## Context
Quickfix needs address search, map display and distance-based discovery in Ghana. Many Ghanaian addresses are informal; GhanaPost GPS digital addresses (e.g. `GA-123-4567`) are widely used.

## Decision
- **Google Maps Platform** (Maps JavaScript and Places) for map display and address autocomplete. Its place data for Ghana is the strongest of the options. The browser key is restricted by HTTP referrer.
- Addresses store structured fields plus latitude/longitude and an optional GhanaPost GPS code. The server validates that coordinates are in range and doesn't trust the client's distances.
- Distance and coverage use latitude/longitude with the haversine formula inside a `locations` module. A professional's coverage area is a centre point plus a radius. PostGIS can replace this module later without API changes.
- **Without a key:** address entry falls back to a manual form, the map area says it isn't configured, and distance features use stored coordinates where they exist. Nothing simulates a map.

## How it is wired (Phase 3)
- **Two keys**, both optional:
  - `GOOGLE_MAPS_SERVER_KEY` is secret and limited to the Geocoding API. A Celery task (`geocode_service_area`) fills in coordinates when a professional adds or renames a service area. It never overwrites coordinates the professional set themselves, and it rejects results outside Ghana.
  - `GOOGLE_MAPS_BROWSER_KEY` is public by design and restricted by HTTP referrer. It reaches the web app through `GET /api/v1/config/`, so changing it needs no rebuild.
- **Distance search** runs in SQL (`locations.geo.distance_km_expression`). A professional matches a customer's point when one of their service areas covers it (centre plus radius).
- **"Use my location"** maps the device's position to the nearest regional capital (`/locations/nearest-region/`), so it works with no keys at all. Device coordinates are rounded to 4 decimal places (about 10 m), stored only on the device, and sent to the server only as search parameters, never saved there.
- **No map on public pages.** Showing one would require publishing professionals' area coordinates, which this record rules out. Maps first appear in Phase 5, where customers choose their own service address.

## Alternatives considered
- OpenStreetMap with Leaflet and Nominatim: free, but much weaker address search for Ghana, and Nominatim's usage policy rules out production autocomplete.
- Mapbox: good maps, weaker place data for Ghana.

## Consequences
- Google Maps has usage costs. Cap them with quotas in the Google Cloud console.
- Precise service addresses are only shown to the customer, the assigned professional and admins. Public views get the area only.
