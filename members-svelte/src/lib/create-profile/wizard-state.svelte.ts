// The create-profile wizard's answers, kept while the member moves between
// steps (replaces Angular's root CreateProfileWizardService). The wizard
// layout holds one in context, so leaving the wizard drops it.
import { SvelteSet } from 'svelte/reactivity';
import type { Member } from '../types/member';
import type { ProfileData } from '../types/profile-data';
import { type ContactInfo, type PersonalInfo, type WizardStep, WIZARD_STEPS } from './wizard-types';

const EMPTY_PERSONAL: PersonalInfo = { title: '', pronouns: '', credentials: '' };
const EMPTY_CONTACT: ContactInfo = { businessName: '', phone: '', email: '', website: '' };

export class WizardState {
  personalInfo = $state<PersonalInfo>({ ...EMPTY_PERSONAL });
  selectedTags = $state<string[]>([]);
  bio = $state('');
  contactInfo = $state<ContactInfo>({ ...EMPTY_CONTACT });
  readonly completedSteps = new SvelteSet<WizardStep>();
  resolvedSlug = $state('');
  /** Whether the wizard has been pre-filled from the member document. */
  initialized = $state(false);

  /** Pre-fill from the member document, once per wizard session. */
  initializeFromMember(member: Member): void {
    if (this.initialized) return;

    this.personalInfo = { title: member.name ?? '', pronouns: '', credentials: '' };
    this.contactInfo = { ...this.contactInfo, email: member.email ?? '' };
    if (member.slug) this.resolvedSlug = member.slug;
    this.initialized = true;
  }

  /** The ProfileData to create: optional fields and contact only when filled in. */
  buildProfileData(): ProfileData {
    const personal = this.personalInfo;
    const contact = this.contactInfo;
    const profileData: ProfileData = { title: personal.title, bio: this.bio };

    if (personal.pronouns) profileData.pronouns = personal.pronouns;
    if (personal.credentials) profileData.credentials = personal.credentials;
    if (this.selectedTags.length > 0) profileData.tags = [...this.selectedTags];

    if (contact.businessName || contact.phone || contact.email || contact.website) {
      profileData.contact = {};
      if (contact.businessName) profileData.contact.business_name = contact.businessName;
      if (contact.phone) profileData.contact.phone = contact.phone;
      if (contact.email) profileData.contact.email = contact.email;
      if (contact.website) profileData.contact.website = contact.website;
    }

    return profileData;
  }

  /** Whether every step before `step` is completed. */
  canNavigateToStep(step: WizardStep): boolean {
    const priorSteps = WIZARD_STEPS.slice(0, WIZARD_STEPS.indexOf(step));
    return priorSteps.every((priorStep) => this.completedSteps.has(priorStep));
  }

  completeStep(step: WizardStep): void {
    this.completedSteps.add(step);
  }

  getFirstIncompleteStep(): WizardStep {
    return WIZARD_STEPS.find((step) => !this.completedSteps.has(step)) ?? 'preview';
  }

  /** Clear every answer. */
  reset(): void {
    this.personalInfo = { ...EMPTY_PERSONAL };
    this.selectedTags = [];
    this.bio = '';
    this.contactInfo = { ...EMPTY_CONTACT };
    this.completedSteps.clear();
    this.resolvedSlug = '';
    this.initialized = false;
  }
}
