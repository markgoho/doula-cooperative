<script lang="ts">
  const currentYear = new Date().getFullYear();
</script>

<footer class="footer">
  <div class="footer__main">
    <div class="footer__brand">
      <div class="footer__brand-title">Doula Cooperative</div>
      <div class="footer__brand-location">Rochester, NY</div>
      <p class="footer__inclusion">
        The Doula Cooperative is committed to the inclusion of individuals and families regardless
        of age, race, class, ethnicity, national origin, gender expression &amp; identity,
        sexuality, relationship status, ability, religion and birthing choices and location. All are
        welcome.
      </p>
    </div>
    <nav class="footer__nav" aria-label="Footer navigation">
      <div class="footer__col">
        <h2 class="footer__col-title">Find a Doula</h2>
        <ul class="footer__links">
          <li>
            <a href="https://doulacooperative.com/find-a-doula/search/" target="_blank">Search</a>
          </li>
          <li>
            <a href="https://doulacooperative.com/find-a-doula/browse/" target="_blank">Browse</a>
          </li>
          <li>
            <a href="https://doulacooperative.com/find-a-doula/match/" target="_blank">
              Request support
            </a>
          </li>
        </ul>
      </div>
      <div class="footer__col">
        <h2 class="footer__col-title">Browse by service</h2>
        <ul class="footer__links">
          <li>
            <a href="https://doulacooperative.com/doulas/tag/birth-doula/" target="_blank">
              Birth Doula
            </a>
          </li>
          <li>
            <a href="https://doulacooperative.com/doulas/tag/postpartum-doula/" target="_blank">
              Postpartum Doula
            </a>
          </li>
          <li>
            <a href="https://doulacooperative.com/doulas/tag/birth-planning/" target="_blank">
              Birth Planning
            </a>
          </li>
        </ul>
      </div>
      <div class="footer__col">
        <h2 class="footer__col-title">Connect</h2>
        <ul class="footer__links">
          <li>
            <a href="https://doulacooperative.com/learn-more-about-doulas/" target="_blank">
              Learn more about doulas
            </a>
          </li>
          <li>
            <a href="https://doulacooperative.com/about-the-doula-cooperative/" target="_blank">
              Our mission
            </a>
          </li>
          <li>
            <a href="https://doulacooperative.com/contact-us/" target="_blank">Contact us</a>
          </li>
        </ul>
        <div class="footer__social">
          <a
            href="https://www.facebook.com/DoulaCoop/"
            target="_blank"
            aria-label="Facebook"
            class="footer__social-link footer__social-link--circled"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              class="footer-icon"
              viewBox="0 0 45 44"
            >
              <path
                fill="currentColor"
                d="M40.16 22a17.902 17.902 0 0 1-15.735 17.748.689.689 0 0 1-.765-.688V26.125h4.125a1.374 1.374 0 0 0 1.375-1.466 1.404 1.404 0 0 0-1.418-1.284H23.66V19.25a2.75 2.75 0 0 1 2.75-2.75h2.75a1.374 1.374 0 0 0 1.375-1.466 1.404 1.404 0 0 0-1.421-1.284H26.41a5.5 5.5 0 0 0-5.5 5.5v4.125h-4.125a1.374 1.374 0 0 0-1.375 1.466 1.404 1.404 0 0 0 1.421 1.284h4.08v12.939a.687.687 0 0 1-.764.687A17.9 17.9 0 0 1 4.422 21.328C4.766 12.047 12.284 4.5 21.572 4.14A17.895 17.895 0 0 1 40.16 22Z"
              />
            </svg>
          </a>
          <a
            href="https://www.instagram.com/thedoulacooperative/"
            aria-label="Instagram"
            target="_blank"
            class="footer__social-link"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              class="footer-icon"
              viewBox="0 0 45 45"
            >
              <path
                fill="currentColor"
                d="M30.535 4.498h-16.5a9.635 9.635 0 0 0-9.625 9.625v16.5a9.635 9.635 0 0 0 9.625 9.625h16.5a9.635 9.635 0 0 0 9.625-9.625v-16.5a9.635 9.635 0 0 0-9.625-9.625Zm-8.25 26.125a8.25 8.25 0 1 1 8.25-8.25 8.259 8.259 0 0 1-8.25 8.25Zm10.313-16.5a2.063 2.063 0 1 1 0-4.125 2.063 2.063 0 0 1 0 4.125Zm-4.813 8.25a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z"
              />
            </svg>
          </a>
        </div>
      </div>
    </nav>
  </div>
  <div class="footer__bottom">
    <div class="footer__copyright">&copy; {currentYear} Doula Cooperative, Rochester, NY</div>
  </div>
</footer>

<style lang="scss">
  .footer {
    --icon-color: var(--color-on-deep);

    padding: var(--space-l) var(--container-padding-inline) var(--space-m);
    background-color: var(--color-deep);
    container: footer / inline-size;
    color: var(--color-on-deep);
  }

  .footer__main,
  .footer__bottom {
    max-width: calc(var(--container-max-width) - 2 * var(--container-padding-inline));
    margin-inline: auto;
  }

  .footer__main {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--space-m);
    padding-block-end: var(--space-m);
    border-bottom: 1px solid var(--color-deep-line);
  }

  .footer__nav {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--space-l);
  }

  .footer__brand-title {
    font-size: var(--step-2);
    font-weight: var(--font-weight-boldest);
  }

  .footer__inclusion {
    font-size: var(--step--1);
    max-width: 60ch;
  }

  .footer__col-title {
    font-size: var(--step--2);
    font-weight: var(--font-weight-bold);
    color: var(--color-on-deep-soft);
    margin-block-end: var(--space-xs);
  }

  .footer__links {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2xs);
  }

  .footer__links a {
    color: var(--color-on-deep);
    font-size: var(--step--1);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }

  .footer__links a:hover {
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }

  .footer__social {
    display: flex;
    gap: var(--space-xs);
    margin-block-start: var(--space-xs);
  }

  .footer__social-link {
    display: grid;
    place-content: center;
  }
  .footer__social-link:hover .footer-icon {
    color: var(--color-surface);
  }
  .footer-icon {
    width: 44px;
    height: 44px;
    color: var(--color-on-deep-soft);
  }

  .footer :focus-visible {
    outline-color: var(--color-on-deep);
  }

  .footer__bottom {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-s);
    text-align: center;
    padding-block-start: var(--space-s);
    font-size: var(--step--1);
    color: var(--color-on-deep-soft);
  }

  @container footer (width > 30rem) {
    .footer__nav {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @container footer (width > 45rem) {
    .footer__bottom {
      flex-direction: row;
      justify-content: space-between;
    }
  }

  @container footer (width > 70rem) {
    .footer__main {
      grid-template-columns: 1fr 2fr;
    }
    .footer__nav {
      justify-self: end;
    }
    .footer__nav {
      grid-template-columns: repeat(3, max-content);
      gap: var(--space-2xl);
    }
  }
</style>
