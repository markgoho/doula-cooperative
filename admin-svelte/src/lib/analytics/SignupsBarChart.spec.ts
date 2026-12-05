import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { MemberSignupsResponse } from '../api-types/analytics-api.types';
import type { Resource } from '../resource.svelte';
import SignupsBarChart from './SignupsBarChart.svelte';

describe('SignupsBarChart', () => {
  it('shows loading state', () => {
    setup({ loading: true });

    expect(screen.getByText('Loading signups…')).toBeVisible();
  });

  it('shows error message when resource is in error state', () => {
    setup({ error: new Error('Http failure') });

    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load member signups.');
  });

  it('shows empty state when no signups', () => {
    setup({ value: { days: [] } });

    expect(screen.getByText('No signups this month.')).toBeVisible();
  });

  it('renders bar chart when data is present', () => {
    setup({
      value: {
        days: [
          { date: '2026-06-01', count: 3 },
          { date: '2026-06-02', count: 1 },
        ],
      },
    });

    expect(screen.getByRole('img', { name: /daily member signups/i })).toBeVisible();
    expect(screen.getByLabelText('2026-06-01: 3 signups')).toBeInTheDocument();
    expect(screen.getByText('02')).toBeVisible();
  });
});

function setup({
  loading = false,
  error,
  value,
}: { loading?: boolean; error?: unknown; value?: MemberSignupsResponse } = {}) {
  const resource: Resource<MemberSignupsResponse> = {
    loading,
    error,
    value,
    reload: () => undefined,
    set: () => undefined,
  };
  render(SignupsBarChart, { resource });
}
