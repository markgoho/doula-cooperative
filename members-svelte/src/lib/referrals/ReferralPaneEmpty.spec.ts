import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ReferralPaneEmpty from './ReferralPaneEmpty.svelte';

describe('ReferralPaneEmpty', () => {
  it('asks you to select a referral', () => {
    render(ReferralPaneEmpty);
    expect(screen.getByText('Select a referral to see its details.')).toBeInTheDocument();
  });
});
