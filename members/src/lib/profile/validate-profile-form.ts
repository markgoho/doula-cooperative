import { isValidEmail } from '../validation/is-valid-email';
import type { ProfileFormErrors, ProfileFormValues } from './profile-form-values';

/**
 * Same rules as the Angular form: name and bio required, email checked only
 * when filled in. Tags are not required (the Angular FormArray's required
 * validator only failed on an empty array, which never happened).
 */
export function validateProfileForm(values: ProfileFormValues): ProfileFormErrors {
  return {
    ...(!values.title && { title: 'Name is required' }),
    ...(!values.bio && { bio: 'Bio is required' }),
    ...(values.email &&
      !isValidEmail(values.email) && {
        email: 'Please enter a valid email address',
      }),
  };
}
