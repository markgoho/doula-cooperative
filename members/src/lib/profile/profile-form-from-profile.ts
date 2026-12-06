import { PROFILE_TAGS } from '../constants/profile-tags';
import type { ProfileData } from '../types/profile-data';
import type { ProfileFormValues } from './profile-form-values';

/** Form values for editing an existing profile. Tags outside PROFILE_TAGS are not offered. */
export function profileFormFromProfile(profile: ProfileData): ProfileFormValues {
  return {
    title: profile.title,
    pronouns: profile.pronouns || '',
    credentials: profile.credentials || '',
    tags: PROFILE_TAGS.filter((tag) => profile.tags?.includes(tag)),
    bio: profile.bio,
    businessName: profile.contact?.business_name || '',
    phone: profile.contact?.phone || '',
    email: profile.contact?.email || '',
    website: profile.contact?.website || '',
  };
}
