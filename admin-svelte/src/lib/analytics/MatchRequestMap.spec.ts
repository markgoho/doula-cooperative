import { render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { MatchRequestLocationsResponse } from '../api-types/analytics-api.types';
import type { Resource } from '../resource.svelte';
import MatchRequestMap from './MatchRequestMap.svelte';

describe('MatchRequestMap', () => {
  it('draws one marker per location on a Leaflet map', async () => {
    setup({
      value: {
        locations: [
          { zip: '14620', city: 'Rochester', state: 'NY', lat: 43.13, lng: -77.61, count: 5 },
          { zip: '14450', city: 'Fairport', state: 'NY', lat: 43.1, lng: -77.44, count: 1 },
        ],
        unmapped: 0,
      },
    });

    const map = screen.getByLabelText('Map of match request locations');
    await waitFor(() => expect(map).toHaveClass('leaflet-container'));
    await waitFor(() => expect(map.querySelectorAll('.leaflet-interactive')).toHaveLength(2));
    expect(screen.queryByText(/could not be mapped/)).not.toBeInTheDocument();
  });

  it('counts the requests it could not map', () => {
    setup({ value: { locations: [], unmapped: 2 } });

    expect(screen.getByText('2 request(s) could not be mapped (unknown ZIP code).')).toBeVisible();
  });

  it('shows the error state', () => {
    setup({ error: new Error('boom') });

    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load match request locations.');
  });
});

function setup({ error, value }: { error?: unknown; value?: MatchRequestLocationsResponse } = {}) {
  const resource: Resource<MatchRequestLocationsResponse> = {
    loading: false,
    error,
    value,
    reload: () => undefined,
    set: () => undefined,
  };
  return render(MatchRequestMap, { resource });
}
