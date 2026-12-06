import { describe, expect, it } from 'vitest';
import { PROFILE_TAGS } from '../constants/profile-tags';
import type { ProfileData } from '../types/profile-data';
import { extractProfileData } from './extract-profile-data';
import { profileFormFromProfile } from './profile-form-from-profile';
import type { ProfileFormValues } from './profile-form-values';
import { validateProfileForm } from './validate-profile-form';

describe('profile form', () => {
  describe('profileFormFromProfile', () => {
    it('fills every field from the profile', () => {
      const values = profileFormFromProfile({
        title: 'Jane Doe',
        pronouns: 'she/her',
        credentials: 'CD(DONA), CPD',
        bio: 'Experienced doula serving families.',
        tags: ['Birth Doula', 'Postpartum Doula'],
        contact: {
          business_name: 'Gentle Birth Support',
          phone: '555-123-4567',
          email: 'jane@example.com',
          website: 'example.com',
        },
      });

      expect(values).toEqual({
        title: 'Jane Doe',
        pronouns: 'she/her',
        credentials: 'CD(DONA), CPD',
        tags: ['Birth Doula', 'Postpartum Doula'],
        bio: 'Experienced doula serving families.',
        businessName: 'Gentle Birth Support',
        phone: '555-123-4567',
        email: 'jane@example.com',
        website: 'example.com',
      });
    });

    it('uses empty strings for missing optional fields', () => {
      const values = profileFormFromProfile({ title: 'Jane Doe', bio: 'Experienced doula.' });

      expect(values.title).toBe('Jane Doe');
      expect(values.pronouns).toBe('');
      expect(values.credentials).toBe('');
      expect(values.businessName).toBe('');
    });

    it('selects the profile tags from the known list', () => {
      const values = profileFormFromProfile({
        title: 'Jane Doe',
        bio: 'Experienced doula.',
        tags: ['Lactation Support', 'not-a-known-tag', 'Birth Doula'],
      });

      expect(values.tags).toEqual(['Birth Doula', 'Lactation Support']);
      expect(values.tags).not.toContain('Postpartum Doula');
    });

    it('selects no tags when the profile has none', () => {
      const values = profileFormFromProfile({ title: 'Jane Doe', bio: 'Experienced doula.' });

      expect(values.tags).toEqual([]);
    });
  });

  describe('extractProfileData', () => {
    it('extracts every filled field', () => {
      const profile = extractProfileData(
        form({
          pronouns: 'she/her',
          credentials: 'CD(DONA)',
          businessName: 'Gentle Birth',
          phone: '555-1234',
          email: 'jane@example.com',
          website: 'example.com',
        }),
      );

      expect(profile).toEqual({
        title: 'Jane Doe',
        bio: 'Bio text.',
        pronouns: 'she/her',
        credentials: 'CD(DONA)',
        contact: {
          business_name: 'Gentle Birth',
          phone: '555-1234',
          email: 'jane@example.com',
          website: 'example.com',
        },
      } satisfies ProfileData);
    });

    it('omits empty optional fields', () => {
      const profile = extractProfileData(form());

      expect(profile).toEqual({ title: 'Jane Doe', bio: 'Bio text.' });
    });

    it('returns only the selected tags, in list order', () => {
      const profile = extractProfileData(form({ tags: [PROFILE_TAGS[2], PROFILE_TAGS[0]] }));

      expect(profile.tags).toEqual([PROFILE_TAGS[0], PROFILE_TAGS[2]]);
    });

    it('omits tags when none are selected', () => {
      const profile = extractProfileData(form({ tags: [] }));

      expect(profile.tags).toBeUndefined();
    });

    it('includes only the contact fields that are filled in', () => {
      const profile = extractProfileData(form({ phone: '555-1234' }));

      expect(profile.contact).toEqual({ phone: '555-1234' });
    });
  });

  describe('validateProfileForm', () => {
    it('accepts a form with a name and a bio', () => {
      expect(validateProfileForm(form())).toEqual({});
    });

    it('requires a name and a bio', () => {
      expect(validateProfileForm(form({ title: '', bio: '' }))).toEqual({
        title: 'Name is required',
        bio: 'Bio is required',
      });
    });

    it('checks the email only when one is entered', () => {
      expect(validateProfileForm(form({ email: 'not-an-email' }))).toEqual({
        email: 'Please enter a valid email address',
      });
      expect(validateProfileForm(form({ email: 'jane@example.com' }))).toEqual({});
    });

    it('does not require any tags', () => {
      expect(validateProfileForm(form({ tags: [] }))).toEqual({});
    });
  });
});

function form(overrides: Partial<ProfileFormValues> = {}): ProfileFormValues {
  return {
    title: 'Jane Doe',
    pronouns: '',
    credentials: '',
    tags: [],
    bio: 'Bio text.',
    businessName: '',
    phone: '',
    email: '',
    website: '',
    ...overrides,
  };
}
