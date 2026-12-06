<script lang="ts">
  // Inline Outreach composer: an editable, pre-filled message and a send
  // button. You can send one Outreach per Referral. If the send fails,
  // nothing is shared and your message stays here to retry.
  import type { ReferralsApi } from '../api/referrals-api';
  import { buildOutreachTemplate } from './build-outreach-template';
  import type { ComposedOutreach, OutreachSender, ReferralDetail } from './referral.types';

  /** Longest message the API accepts. */
  const MESSAGE_MAX_LENGTH = 5000;

  let {
    api,
    referral,
    sender,
    onSent,
  }: {
    api: Pick<ReferralsApi, 'sendOutreach'>;
    referral: ReferralDetail;
    sender: OutreachSender;
    /** Called once the Outreach email was accepted, with the message as sent. */
    onSent: (outreach: ComposedOutreach) => void;
  } = $props();

  let textarea = $state<HTMLTextAreaElement>();

  /** A string, so a refreshed copy of the same Referral doesn't reset a draft. */
  const template = $derived(buildOutreachTemplate(referral, sender));
  let message = $derived(template);
  let sending = $state(false);
  let isMessageMissing = $state(false);
  let sendError = $state('');

  const recipientName = $derived(referral.firstName || 'the requester');
  const fromLabel = $derived(
    sender.name ? `${sender.name} via Doula Cooperative` : 'Doula Cooperative',
  );

  function updateMessage(event: Event & { currentTarget: HTMLTextAreaElement }): void {
    message = event.currentTarget.value;
    if (message.trim()) isMessageMissing = false;
  }

  async function send(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (sending) return;

    if (!message.trim()) {
      isMessageMissing = true;
      textarea?.focus();
      return;
    }

    sending = true;
    sendError = '';
    try {
      const sentMessage = message;
      const result = await api.sendOutreach(referral.id, sentMessage);
      onSent({ ...result, message: sentMessage });
    } catch (error: unknown) {
      sendError =
        error instanceof Error ? error.message : "Your message wasn't sent. Please try again.";
    } finally {
      sending = false;
    }
  }
</script>

<!-- The wrapper was the Angular component's :host. -->
<div class="referral-outreach-composer">
  <form class="composer" aria-labelledby="outreach-heading" novalidate onsubmit={send}>
    <h3 id="outreach-heading">Send Outreach</h3>

    <label class="form__label" for="outreach-message">Message to {recipientName}</label>
    <textarea
      bind:this={textarea}
      id="outreach-message"
      name="message"
      class="form__input form__input--textarea"
      rows="10"
      required
      maxlength={MESSAGE_MAX_LENGTH}
      value={message}
      aria-invalid={isMessageMissing ? 'true' : undefined}
      aria-describedby="outreach-hint outreach-message-error"
      readonly={sending}
      oninput={updateMessage}></textarea>

    <p id="outreach-message-error" class="field-error" aria-live="polite">
      {#if isMessageMissing}
        Write a message before sending Outreach.
      {/if}
    </p>

    <p id="outreach-hint" class="hint">
      Sent from <strong>{fromLabel}</strong>. Replies go to {sender.email}, and we email you a copy.
      You can send Outreach once per referral; after that, contact {recipientName} directly.
    </p>

    {#if sendError}
      <p class="send-error" role="alert">{sendError}</p>
    {/if}

    <button class="button" type="submit" disabled={sending}>
      {sending ? 'Sending…' : 'Send Outreach'}
    </button>
  </form>
</div>

<style lang="scss">
  .referral-outreach-composer {
    display: block;
    margin-block-start: var(--space-m);
  }

  .composer {
    display: grid;
    gap: var(--space-2xs);
  }

  h3 {
    font-size: var(--step-0);
    margin: 0;
  }

  textarea {
    /* Grow with the message, within sensible bounds; fixed width avoids jumps. */
    field-sizing: content;
    font-size: max(1rem, 1em);
    height: auto;
    max-block-size: 28lh;
    min-block-size: 10lh;
    width: 100%;

    &[aria-invalid='true'] {
      border-color: var(--color-error);
    }
  }

  .field-error {
    color: var(--color-error);
    font-size: var(--step--1);
    margin: 0;

    &:empty {
      display: none;
    }
  }

  .hint {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin: 0;
  }

  .send-error {
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    color: var(--color-error);
    margin: 0;
    padding: var(--space-2xs) var(--space-xs);
  }

  button {
    justify-self: start;
  }
</style>
