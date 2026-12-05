<script lang="ts">
  import type { Map as LeafletMap } from 'leaflet';
  import type {
    LocationEntry,
    MatchRequestLocationsResponse,
  } from '../api-types/analytics-api.types';
  import type { Resource } from '../resource.svelte';

  let { resource }: { resource: Resource<MatchRequestLocationsResponse> } = $props();

  // Monroe County / Rochester, NY center
  const MAP_CENTER: [number, number] = [43.161, -77.611];
  const MAP_ZOOM = 8;

  const hasError = $derived(resource.error !== undefined);
  const data = $derived(resource.loading || hasError ? undefined : resource.value);
  const unmapped = $derived(data?.unmapped ?? 0);

  let container = $state<HTMLElement | undefined>();

  $effect(() => {
    // Read both synchronously so the effect reruns (and rebuilds the map) when either changes.
    const element = container;
    const locations = data?.locations;
    if (!element || !locations) return;

    let cancelled = false;
    let map: LeafletMap | undefined;
    void drawMap(element, locations).then((created) => {
      if (cancelled) created?.remove();
      else map = created;
    });

    async function drawMap(target: HTMLElement, entries: LocationEntry[]) {
      const leaflet = await import('leaflet');
      const L = leaflet.default ?? leaflet;
      if (cancelled) return undefined;

      const created = L.map(target).setView(MAP_CENTER, MAP_ZOOM);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(created);

      const markersLayer = L.layerGroup().addTo(created);
      const maxCount = Math.max(...entries.map((entry) => entry.count), 1);
      for (const loc of entries) {
        const radius = 6 + Math.round((loc.count / maxCount) * 20);
        L.circleMarker([loc.lat, loc.lng], {
          radius,
          color: '#1c5b62',
          fillColor: '#1c5b62',
          fillOpacity: 0.55,
          weight: 1,
        })
          .bindTooltip(`${loc.city}, ${loc.state} ${loc.zip}: ${loc.count}`)
          .addTo(markersLayer);
      }
      return created;
    }

    return () => {
      cancelled = true;
      map?.remove();
    };
  });
</script>

{#if resource.loading}
  <p class="map-status" aria-live="polite">Loading map data…</p>
{:else if hasError}
  <p class="map-status map-status--error" role="alert">Failed to load match request locations.</p>
{:else}
  <div
    bind:this={container}
    class="map-container"
    aria-label="Map of match request locations"
  ></div>
  {#if unmapped > 0}
    <p class="map-footnote">{unmapped} request(s) could not be mapped (unknown ZIP code).</p>
  {/if}
{/if}

<style>
  .map-status {
    color: var(--color-ink-soft);
  }

  .map-status--error {
    color: var(--color-error);
  }

  /* isolation keeps Leaflet's high z-index panes under the sticky header. */
  .map-container {
    isolation: isolate;
    min-height: 360px;
    width: 100%;
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    overflow: hidden;
  }

  .map-footnote {
    margin-block-start: var(--space-3xs);
    font-size: var(--step--2);
    color: var(--color-ink-soft);
  }
</style>
