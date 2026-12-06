import { fileToBase64 } from '../shared/file-to-base64';
import type { ProfileData } from '../types/profile-data';
import type { ApiError } from './api-error';
import type { Request } from './request';
import { TIMEOUT_MESSAGE, userFacingError } from './user-facing-error';

const TOO_MANY = 'Too many requests. Please try again in a few minutes.';

function says(error: ApiError, text: string): boolean {
  return error.serverMessage?.includes(text) ?? false;
}

interface ProfileResponse {
  success: true;
  profile?: ProfileData;
}

export type ProfileApi = ReturnType<typeof profileApi>;

/**
 * The signed-in Member's Doula Profile, addressed by their slug. Writes
 * reject with a message to show the member.
 */
export function profileApi(request: Request, slug: string) {
  const profilePath = `/api/profiles/${encodeURIComponent(slug)}`;

  return {
    /** The profile. Rejects with the ApiError as is (404 when it doesn't exist or isn't visible). */
    async getProfile(): Promise<ProfileData> {
      try {
        return await request<ProfileData>('GET', profilePath);
      } catch (error) {
        console.error('Profile fetch failed:', { slug, error });
        throw error;
      }
    },

    /** Saves the profile; resolves to the saved profile when the server returns it. */
    async updateProfile(data: ProfileData): Promise<ProfileData | undefined> {
      try {
        const response = await request<ProfileResponse>('PUT', profilePath, data);
        return response.profile;
      } catch (error) {
        console.error('Profile update failed:', { error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to update your profile.',
            403: (e) =>
              says(e, 'active membership')
                ? 'Active membership required to update profile.'
                : 'You do not have permission to update this profile.',
            404: 'Profile not found. Please create a profile first.',
            409: 'Profile was modified elsewhere. Please refresh and try again.',
            429: TOO_MANY,
            504: TIMEOUT_MESSAGE,
          },
          'Failed to update profile. Please try again.',
        );
      }
    },

    /** Creates the profile content; resolves to the created profile when the server returns it. */
    async createProfile(data: ProfileData): Promise<ProfileData | undefined> {
      try {
        const response = await request<ProfileResponse>('POST', profilePath, data);
        return response.profile;
      } catch (error) {
        console.error('Profile creation failed:', { error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to create a profile.',
            403: (e) => {
              if (says(e, 'slug')) {
                return 'You must set up your profile slug first. Please return to the membership page.';
              }
              if (says(e, 'membership')) return 'Active membership required to create a profile.';
              return 'You do not have permission to create a profile.';
            },
            409: 'Profile already exists. Try refreshing the page.',
            429: TOO_MANY,
            504: TIMEOUT_MESSAGE,
          },
          'Failed to create profile. Please try again or contact support.',
        );
      }
    },

    /** Uploads a profile image; the server stores it on ImageKit. */
    async uploadImage(file: File): Promise<void> {
      try {
        const imageData = await fileToBase64(file);
        await request('POST', `${profilePath}/image`, { imageData, mimeType: file.type });
      } catch (error) {
        console.error('Profile image upload failed:', { error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to upload a profile image.',
            403: (e) =>
              says(e, 'membership')
                ? 'Active membership required to upload a profile image.'
                : 'You do not have permission to upload a profile image.',
            409: 'Profile was modified by another operation. Please try again.',
            413: 'Image too large. Maximum size is 10MB.',
            428: (e) =>
              says(e, 'slug')
                ? 'Please set up your profile first.'
                : 'Profile setup required to upload an image.',
            429: TOO_MANY,
            504: TIMEOUT_MESSAGE,
          },
          'Failed to upload profile image. Please try again.',
        );
      }
    },

    async deleteImage(): Promise<void> {
      try {
        await request('DELETE', `${profilePath}/image`);
      } catch (error) {
        console.error('Profile image delete failed:', { error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to delete your profile image.',
            403: (e) =>
              says(e, 'membership')
                ? 'Active membership required to delete your profile image.'
                : 'You do not have permission to delete a profile image.',
            428: (e) =>
              says(e, 'slug')
                ? 'Please set up your profile first.'
                : 'Profile setup required to delete an image.',
            429: TOO_MANY,
            504: TIMEOUT_MESSAGE,
          },
          'Failed to delete profile image. Please try again.',
        );
      }
    },
  };
}
