import { PROFILE_TAGS } from '../constants/profile-tags';
import type { ProfileData } from '../types/profile-data';
import type { ProfileFormValues } from './profile-form-values';

/** The ProfileData to save: optional fields and the contact object only when filled in. */
export function extractProfileData(values: ProfileFormValues): ProfileData {
  const profileData: ProfileData = { title: values.title, bio: values.bio };

  if (values.pronouns) profileData.pronouns = values.pronouns;
  if (values.credentials) profileData.credentials = values.credentials;

  const selectedTags = PROFILE_TAGS.filter((tag) => values.tags.includes(tag));
  if (selectedTags.length > 0) profileData.tags = selectedTags;

  const contact: NonNullable<ProfileData['contact']> = {
    ...(values.businessName && { business_name: values.businessName }),
    ...(values.phone && { phone: values.phone }),
    ...(values.email && { email: values.email }),
    ...(values.website && { website: values.website }),
  };
  if (Object.keys(contact).length > 0) profileData.contact = contact;

  return profileData;
}
