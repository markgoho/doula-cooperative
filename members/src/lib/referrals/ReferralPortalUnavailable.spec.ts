import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ReferralPortalUnavailable from './ReferralPortalUnavailable.svelte';

describe('ReferralPortalUnavailable', () => {
  it('says referrals are not available yet, linking back to membership', () => {
    render(ReferralPortalUnavailable);
    expect(screen.getByRole('heading', { name: "Referrals aren't available yet" })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to your membership' })).toHaveAttribute(
      'href',
      '/membership',
    );
  });
});
