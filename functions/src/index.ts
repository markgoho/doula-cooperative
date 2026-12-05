/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import { getApps, initializeApp } from "firebase-admin/app";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { MATCH_REQUESTS_COLLECTION } from "./collections/match-requests.js";
import { IMAGEKIT_SECRETS } from "./constants/imagekit.js";
import { MAILERLITE_SECRETS } from "./constants/mailerlite-secrets.js";
import { MAILGUN_SECRETS } from "./constants/mailgun-secrets.js";
import { PIRSCH_SECRETS } from "./constants/pirsch.js";
import { PROFILE_SECRETS } from "./constants/profile-secrets.js";
import { FUNCTIONS_REGION } from "./constants/region.js";
import { STRIPE_SECRETS } from "./constants/stripe.js";

// Initialize only if not already initialized
if (getApps().length === 0) {
  initializeApp();
}

// Elysia-based APIs

// Members APIs (members.doulacooperative.com)
export const membersApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    // The Referral list reads every Referral's responses; 256MiB ran out.
    memory: "512MiB",
    secrets: [...MAILERLITE_SECRETS, ...MAILGUN_SECRETS],
  },
  async (request, response) => {
    const { handleMembersApi } = await import("./members-api/handler.js");
    await handleMembersApi(request, response);
  },
);

// Admin Members APIs (members.doulacooperative.com)
export const adminMembersApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: [
      ...STRIPE_SECRETS,
      ...PROFILE_SECRETS,
      ...IMAGEKIT_SECRETS,
      ...MAILERLITE_SECRETS,
      ...MAILGUN_SECRETS,
    ],
  },
  async (request, response) => {
    const { handleAdminMembersApi } =
      await import("./admin-members-api/handler.js");
    await handleAdminMembersApi(request, response);
  },
);

// Analytics API (members.doulacooperative.com)
export const analyticsApi = onRequest(
  { region: FUNCTIONS_REGION, invoker: "public", secrets: [...PIRSCH_SECRETS] },
  async (request, response) => {
    const { handleAnalyticsApi } = await import("./analytics-api/handler.js");
    await handleAnalyticsApi(request, response);
  },
);

// Admin Match Requests API (members.doulacooperative.com)
export const adminMatchRequestsApi = onRequest(
  { region: FUNCTIONS_REGION, invoker: "public" },
  async (request, response) => {
    const { handleAdminMatchRequestsApi } =
      await import("./admin-match-requests-api/handler.js");
    await handleAdminMatchRequestsApi(request, response);
  },
);

// Admin Settings API (admin.doulacooperative.com)
export const adminSettingsApi = onRequest(
  { region: FUNCTIONS_REGION, invoker: "public" },
  async (request, response) => {
    const { handleAdminSettingsApi } =
      await import("./admin-settings-api/handler.js");
    await handleAdminSettingsApi(request, response);
  },
);

// Admin Messages API (members.doulacooperative.com)
export const adminMessagesApi = onRequest(
  { region: FUNCTIONS_REGION, invoker: "public" },
  async (request, response) => {
    const { handleAdminMessagesApi } =
      await import("./admin-messages-api/handler.js");
    await handleAdminMessagesApi(request, response);
  },
);

// Admin Unclaimed Profiles API (members.doulacooperative.com)
export const adminUnclaimedProfilesApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: [...MAILGUN_SECRETS, ...MAILERLITE_SECRETS, ...PROFILE_SECRETS],
  },
  async (request, response) => {
    const { handleAdminUnclaimedProfilesApi } =
      await import("./admin-unclaimed-profiles-api/handler.js");
    await handleAdminUnclaimedProfilesApi(request, response);
  },
);

// Profiles API (members.doulacooperative.com)
export const profilesApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: [...PROFILE_SECRETS, ...IMAGEKIT_SECRETS, ...MAILGUN_SECRETS],
  },
  async (request, response) => {
    const { handleProfilesApi } = await import("./profiles-api/handler.js");
    await handleProfilesApi(request, response);
  },
);

// Forms API (doulacooperative.com)
export const formsApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: ["RECAPTCHA_SECRET_KEY", "MAILGUN_API_KEY"],
  },
  async (request, response) => {
    const { handleFormsApi } = await import("./forms-api/handler.js");
    await handleFormsApi(request, response);
  },
);

// Stripe Webhook API (doulacooperative.com)
export const stripeWebhookApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: [
      ...STRIPE_SECRETS,
      ...PROFILE_SECRETS,
      "MAILERLITE_API_KEY",
      "MAILGUN_API_KEY",
    ],
  },
  async (request, response) => {
    const { handleStripeWebhookApi } =
      await import("./stripe-webhook-api/handler.js");
    await handleStripeWebhookApi(request, response);
  },
);

// Profile Webhook API (doulacooperative.com)
export const profileWebhookApi = onRequest(
  {
    region: FUNCTIONS_REGION,
    invoker: "public",
    secrets: ["DEPLOY_WEBHOOK_SECRET", "MAILGUN_API_KEY"],
  },
  async (request, response) => {
    const { handleProfileWebhookApi } =
      await import("./profile-webhook-api/handler.js");
    await handleProfileWebhookApi(request, response);
  },
);

// Referral Notification: email Members when a Match Request is created
export const referralNotification = onDocumentCreated(
  {
    region: FUNCTIONS_REGION,
    // `{matchRequestId}` is a Firestore path wildcard, not interpolation
    // eslint-disable-next-line unicorn/no-incorrect-template-string-interpolation
    document: `${MATCH_REQUESTS_COLLECTION}/{matchRequestId}`,
    retry: true,
    secrets: [...MAILGUN_SECRETS],
  },
  async event => {
    const { handleReferralNotification } =
      await import("./referral-notification/handler.js");
    await handleReferralNotification({
      matchRequestId: event.params.matchRequestId,
      eventTime: event.time,
    });
  },
);

// No-Outreach Alert: daily sweep emailing Admins about unanswered Referrals
export const noOutreachAlertSweep = onSchedule(
  {
    region: FUNCTIONS_REGION,
    schedule: "every day 09:00",
    timeZone: "America/New_York",
    secrets: [...MAILGUN_SECRETS],
  },
  async () => {
    const { handleNoOutreachAlertSweep } =
      await import("./no-outreach-alert/handler.js");
    await handleNoOutreachAlertSweep();
  },
);

// Legacy alias for backward compatibility during migration
export const api = membersApi;
