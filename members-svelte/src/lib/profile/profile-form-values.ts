// The edit-profile form's field values, as plain data (replaces the Angular FormGroup).

export interface ProfileFormValues {
  title: string;
  pronouns: string;
  credentials: string;
  /** Selected entries of PROFILE_TAGS. */
  tags: string[];
  bio: string;
  businessName: string;
  phone: string;
  email: string;
  website: string;
}

export type ProfileFormField = keyof ProfileFormValues;

/** Validation messages for the fields that have one; an empty object means valid. */
export type ProfileFormErrors = Partial<Record<'title' | 'bio' | 'email', string>>;
