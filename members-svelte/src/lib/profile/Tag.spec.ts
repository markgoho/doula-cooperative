import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Tag from './Tag.svelte';

describe('Tag', () => {
  it('shows its label', () => {
    setup();

    expect(screen.getByText('Birth Doula')).toBeVisible();
  });

  it('uses the default size and color', () => {
    setup();

    expect(screen.getByText('Birth Doula')).toHaveClass('tag');
    expect(screen.getByText('Birth Doula')).not.toHaveClass('small', 'accent');
  });

  it('can be small and accented', () => {
    setup({ size: 'small', color: 'accent' });

    expect(screen.getByText('Birth Doula')).toHaveClass('tag', 'small', 'accent');
  });
});

function setup({
  label = 'Birth Doula',
  size,
  color,
}: { label?: string; size?: 'default' | 'small'; color?: 'default' | 'accent' } = {}) {
  render(Tag, { label, size, color });
}
