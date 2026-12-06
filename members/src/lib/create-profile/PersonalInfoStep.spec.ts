import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { membershipApi } from '../api/membership-api';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import PersonalInfoStep from './PersonalInfoStep.svelte';
import { WizardState } from './wizard-state.svelte';

const MEGAN = { slug: 'megan-stavalone', title: 'Megan Stavalone' };
const checkPath = (slug: string) => `GET /api/profiles/slugs/check?slug=${slug}`;

describe('PersonalInfoStep', () => {
  it('pre-fills the name from the wizard', () => {
    setup();

    expect(screen.getByLabelText('Name *')).toHaveValue('Test User');
  });

  it('requires a name', async () => {
    const { user } = setup();

    await user.clear(screen.getByLabelText('Name *'));
    await user.tab();

    expect(await screen.findByText('Name is required')).toBeVisible();
  });

  it('disables Next when the form is invalid', async () => {
    const { user } = setup();

    await user.clear(screen.getByLabelText('Name *'));

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('leaves the wizard on Cancel', async () => {
    const { user, onCancel } = setup();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('saves the answers and goes to the tags step on Next', async () => {
    const { user, goToStep, wizard } = setup();

    await user.type(screen.getByLabelText('Pronouns (optional)'), ' she/her ');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(goToStep).toHaveBeenCalledWith('tags'));
    expect(wizard.completedSteps.has('personal')).toBe(true);
    expect(wizard.personalInfo).toEqual({
      title: 'Test User',
      pronouns: 'she/her',
      credentials: '',
    });
  });

  it('does not update the member slug when the generated slug matches the current one', async () => {
    const { user, goToStep, request } = setup();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(goToStep).toHaveBeenCalledWith('tags'));
    expect(request).not.toHaveBeenCalledWith('POST', '/api/profiles/slugs', expect.anything());
  });

  it('saves a new slug and reloads the member before moving on', async () => {
    const { user, goToStep, request, member, wizard } = setup({
      routes: { [checkPath('jane-doula')]: { available: true } },
    });

    const titleInput = screen.getByLabelText('Name *');
    await user.clear(titleInput);
    await user.type(titleInput, 'Jane Doula');
    expect(await screen.findByText(/doulas\/jane-doula/, {}, { timeout: 3000 })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(goToStep).toHaveBeenCalledWith('tags'));
    expect(request).toHaveBeenCalledWith('POST', '/api/profiles/slugs', { slug: 'jane-doula' });
    expect(member.reload).toHaveBeenCalled();
    expect(wizard.resolvedSlug).toBe('jane-doula');
  });

  describe('when the member has no slug yet and the name matches an unowned profile', () => {
    it('asks "is this you?" instead of resolving a slug', async () => {
      const { user } = setup({ memberSlug: undefined, routes: unownedRoutes() });

      await typeName(user, 'Megan Stavalone');

      expect(await screen.findByText(/Is this you\?/, {}, { timeout: 3000 })).toBeVisible();
      expect(screen.getByRole('button', { name: "Yes, that's me" })).toBeVisible();
      expect(screen.queryByText(/Your profile URL/)).toBeNull();
    });

    it('disables Next until the member answers', async () => {
      const { user } = setup({ memberSlug: undefined, routes: unownedRoutes() });

      await typeName(user, 'Megan Stavalone');

      await screen.findByText(/Is this you\?/, {}, { timeout: 3000 });
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });

    it('requests a profile link and confirms it when the member says yes', async () => {
      const { user, request } = setup({
        memberSlug: undefined,
        routes: { ...unownedRoutes(), 'POST /api/profiles/slugs/link-request': { success: true } },
      });

      await typeName(user, 'Megan Stavalone');
      await user.click(
        await screen.findByRole('button', { name: "Yes, that's me" }, { timeout: 3000 }),
      );

      expect(await screen.findByText(/asked an admin to link your existing profile/)).toBeVisible();
      expect(request).toHaveBeenCalledWith('POST', '/api/profiles/slugs/link-request', {
        slug: 'megan-stavalone',
      });
    });

    it('falls back to slug deduplication when the member says no', async () => {
      // The base slug is taken (by the unowned match itself), so dedup walks to "-2".
      const { user, request } = setup({
        memberSlug: undefined,
        routes: { ...unownedRoutes(), [checkPath('megan-stavalone-2')]: { available: true } },
      });

      await typeName(user, 'Megan Stavalone');
      await user.click(
        await screen.findByRole('button', { name: "No, that's not me" }, { timeout: 3000 }),
      );

      expect(
        await screen.findByText('doulacooperative.com/doulas/megan-stavalone-2', {
          exact: false,
        }),
      ).toBeVisible();
      expect(request).not.toHaveBeenCalledWith(
        'POST',
        '/api/profiles/slugs/link-request',
        expect.anything(),
      );
    });
  });

  describe('when the member already has a slug', () => {
    it('does not ask "is this you?", even if the new name matches an unowned profile', async () => {
      const { user } = setup({
        routes: { ...unownedRoutes(), [checkPath('megan-stavalone-2')]: { available: true } },
      });

      await typeName(user, 'Megan Stavalone');

      expect(
        await screen.findByText(
          'doulacooperative.com/doulas/megan-stavalone-2',
          { exact: false },
          { timeout: 3000 },
        ),
      ).toBeVisible();
      expect(screen.queryByText(/Is this you\?/)).toBeNull();
    });
  });
});

function unownedRoutes() {
  return { [checkPath('megan-stavalone')]: { available: false, unownedMatch: MEGAN } };
}

async function typeName(user: ReturnType<typeof userEvent.setup>, name: string) {
  const titleInput = screen.getByLabelText('Name *');
  await user.clear(titleInput);
  await user.type(titleInput, name);
  await user.tab();
}

function setup(
  options: {
    /** Omit for 'test-user'; pass `memberSlug: undefined` for a member with no slug yet. */
    memberSlug?: string | undefined;
    routes?: Record<string, unknown>;
  } = {},
) {
  const memberSlug = 'memberSlug' in options ? options.memberSlug : 'test-user';
  const member = fakeMemberStore({
    value: fakeMember({
      uid: 'test-uid',
      name: 'Test User',
      ...(memberSlug !== undefined && { slug: memberSlug }),
    }),
  });
  const request = fakeRequest({ 'POST /api/profiles/slugs': { success: true }, ...options.routes });
  const wizard = new WizardState();
  wizard.personalInfo = { title: 'Test User', pronouns: '', credentials: '' };
  wizard.resolvedSlug = 'test-user';
  const goToStep = vi.fn();
  const onCancel = vi.fn();
  render(PersonalInfoStep, {
    member,
    membership: membershipApi(request, 'test-uid'),
    wizard,
    goToStep,
    onCancel,
  });
  const user = userEvent.setup();
  return { user, request, member, wizard, goToStep, onCancel };
}
