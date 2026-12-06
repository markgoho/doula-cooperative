import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileData } from '../types/profile-data';
import ProfilePreview from './ProfilePreview.svelte';

describe('ProfilePreview', () => {
  it('shows the profile title', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Jane Doe', level: 1 })).toBeVisible();
  });

  it('shows credentials when provided', () => {
    setup({ profile: { title: 'Jane Doe', bio: 'Bio text.', credentials: 'CD(DONA)' } });

    expect(screen.getByText('CD(DONA)')).toBeVisible();
  });

  it('shows pronouns when provided', () => {
    setup({ profile: { title: 'Jane Doe', bio: 'Bio text.', pronouns: 'she/her' } });

    expect(screen.getByText('she/her')).toBeVisible();
  });

  it('shows tags as a list', () => {
    setup({
      profile: { title: 'Jane Doe', bio: 'Bio text.', tags: ['Birth Doula', 'Postpartum Doula'] },
    });

    const tags = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(tags).toEqual(['Birth Doula', 'Postpartum Doula']);
  });

  it('shows the bio', () => {
    setup();

    expect(screen.getByText('I am a professional doula.')).toBeVisible();
  });

  it('shows the contact details as links', () => {
    setup({
      profile: {
        title: 'Jane Doe',
        bio: 'Bio text.',
        contact: { phone: '555-1234', email: 'jane@example.com', website: 'janedoula.com' },
      },
    });

    expect(screen.getByRole('heading', { name: 'Contact Information' })).toBeVisible();
    expect(screen.getByRole('link', { name: '555-1234' })).toHaveAttribute('href', 'tel:555-1234');
    expect(screen.getByRole('link', { name: 'jane@example.com' })).toHaveAttribute(
      'href',
      'mailto:jane@example.com',
    );
    expect(screen.getByRole('link', { name: 'janedoula.com' })).toHaveAttribute(
      'href',
      'https://janedoula.com',
    );
  });

  it('keeps a website that already has a protocol', () => {
    setup({
      profile: { title: 'Jane Doe', bio: 'Bio text.', contact: { website: 'http://jane.example' } },
    });

    expect(screen.getByRole('link', { name: 'http://jane.example' })).toHaveAttribute(
      'href',
      'http://jane.example',
    );
  });

  it('uses the business name as the contact heading', () => {
    setup({
      profile: {
        title: 'Jane Doe',
        bio: 'Bio text.',
        contact: { business_name: 'Jane Doula Services' },
      },
    });

    expect(screen.getByRole('heading', { name: 'Jane Doula Services' })).toBeVisible();
  });

  it('hides edit links by default', () => {
    setup();

    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
  });

  it('shows edit links when asked to', () => {
    setup({ showEditLinks: true });

    expect(screen.getAllByText('Edit').length).toBeGreaterThan(0);
  });

  it('reports which section the member wants to edit', async () => {
    const { user, oneditsection } = setup({ showEditLinks: true });

    await user.click(screen.getByRole('button', { name: 'Edit personal info' }));
    await user.click(screen.getByRole('button', { name: 'Edit photo' }));
    await user.click(screen.getByRole('button', { name: 'Edit bio' }));

    expect(oneditsection.mock.calls).toEqual([['personal'], ['image'], ['bio']]);
  });

  it('shows a placeholder when there is no image', () => {
    setup();

    expect(screen.getByLabelText('No photo uploaded')).toBeVisible();
  });

  it('shows the image when one is given', () => {
    setup({ imageUrl: 'https://example.com/photo.jpg' });

    expect(screen.getByRole('img', { name: 'Headshot of Jane Doe' })).toHaveAttribute(
      'src',
      'https://example.com/photo.jpg',
    );
  });
});

function setup({
  profile = { title: 'Jane Doe', bio: 'I am a professional doula.' },
  imageUrl,
  showEditLinks = false,
}: { profile?: ProfileData; imageUrl?: string; showEditLinks?: boolean } = {}) {
  const oneditsection = vi.fn();
  render(ProfilePreview, { profile, imageUrl, showEditLinks, oneditsection });
  const user = userEvent.setup();
  return { user, oneditsection };
}
