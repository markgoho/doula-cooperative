import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ReferralMembershipRequired from './ReferralMembershipRequired.svelte';

describe('ReferralMembershipRequired', () => {
  it('asks for an active membership, linking to membership', () => {
    render(ReferralMembershipRequired);
    expect(screen.getByRole('heading', { name: 'Active membership required' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to your membership' })).toHaveAttribute(
      'href',
      '/membership',
    );
  });
});
