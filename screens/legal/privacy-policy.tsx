import { useRouter } from "next/router";
import { NextPage } from "next";
import Head from "next/head";
import Link from "next/link";
import { generateNextSeo } from "next-seo/pages";
import { getPrivacyPolicyRoute, getSettingsRoute, getTermsOfUseRoute } from "../../src/routes";
import PageJsonLd from "../../components/page-json-ld";
import { Container, Title, Text, Space, Anchor, List } from "@mantine/core";
import React from "react";
import { generateKeywordsString, getLocalizedUrl } from "../../src/seo-utils";

const PrivacyPolicy: NextPage = () => {
  const { locale = "en" } = useRouter();
  const title = "Privacy Policy";
  const description =
    "Privacy Policy for COH Stats - Learn how we collect and use information on coh3stats.com, for COH Stats accounts and in the COH3 Stats Desktop App.";

  return (
    <div>
      <Head>
        {generateNextSeo({
          title,
          description,
          canonical: getLocalizedUrl(getPrivacyPolicyRoute(), locale),
          additionalMetaTags: [
            {
              name: "keywords",
              content: generateKeywordsString(["privacy policy", "data protection", "gdpr"]),
            },
          ],
        })}
      </Head>
      <PageJsonLd path={getPrivacyPolicyRoute()} name={title} description={description} />
      <Container size="md" py="xl">
        <Title order={1} mb="xl">
          COH Stats — Privacy Policy
        </Title>

        <Text c="dimmed" mb="xl">
          Last updated: December 6, 2026
        </Text>

        <Text mb="md">
          This Privacy Policy explains how COH Stats ("COH Stats," "we," "us," "our") collects and
          uses information when you use our website coh3stats.com (the "Website"), sign in to a
          COH Stats account with Steam (an "Account"), and use our Windows desktop application
          COH3 Stats Desktop App (the "App"). We do not sell anything and we do not collect
          information to market to you. We collect only what we need to keep the Website, your
          Account and the App running, understand usage, and diagnose problems.
        </Text>

        <Text mb="xl">
          Questions? Contact us at{" "}
          <Anchor href="mailto:info@coh3stats.com">info@coh3stats.com</Anchor>. Use of the Website
          and Accounts is also covered by our{" "}
          <Anchor component={Link} href={getTermsOfUseRoute()}>
            Terms of Use
          </Anchor>
          .
        </Text>

        <Title order={2} mt="xl" mb="md">
          Summary (plain English)
        </Title>

        <List spacing="sm" mb="xl">
          <List.Item>
            Logging in is optional. Everything public on the Website works without an Account.
          </List.Item>
          <List.Item>
            You log in with Steam. Steam checks your password; we never see it. Steam only tells
            us your Steam ID.
          </List.Item>
          <List.Item>
            We do not store any contact information about our users (no emails, phone numbers).
          </List.Item>
          <List.Item>
            The personal identifiers we store in our own systems are:
            <List withPadding mt="xs">
              <List.Item>Steam ID, and</List.Item>
              <List.Item>Company of Heroes 3 profile ID.</List.Item>
            </List>
            These are gathered automatically from public game data to power community stats. If
            you create an Account, we also keep your Account record, your login sessions and the
            settings you choose (privacy settings and social links). We do not sell or share any
            of this for advertising.
          </List.Item>
          <List.Item>
            Logging in sets two cookies that are needed to keep you logged in. They are not used
            for tracking.
          </List.Item>
          <List.Item>
            You can delete your Account at any time by emailing us (see "Deleting your Account").
          </List.Item>
          <List.Item>
            We use analytics and crash/error tools to keep things running: Google Analytics /
            Firebase (incl. Crashlytics), Sentry, Mixpanel (App only), and Cloudflare Analytics.
          </List.Item>
          <List.Item>Crashlytics crash data is retained for 90 days.</List.Item>
          <List.Item>The App is Windows-only.</List.Item>
        </List>

        <Title order={2} mt="xl" mb="md">
          Scope
        </Title>

        <Text mb="md">This Policy covers:</Text>
        <List spacing="xs" mb="xl">
          <List.Item>
            <Text fw={500}>Website:</Text> coh3stats.com
          </List.Item>
          <List.Item>
            <Text fw={500}>Accounts:</Text> signing in to coh3stats.com with Steam and the account
            settings pages
          </List.Item>
          <List.Item>
            <Text fw={500}>App:</Text> COH3 Stats Desktop App for Windows
          </List.Item>
        </List>

        <Title order={2} mt="xl" mb="md">
          What we collect (and what we don't)
        </Title>

        <Title order={3} mt="lg" mb="sm">
          We do not collect
        </Title>
        <Text mb="xl">
          Names, emails, phone numbers, passwords (including your Steam password), payment data,
          or marketing preferences.
        </Text>

        <Title order={3} mt="lg" mb="sm">
          We may collect (automatically)
        </Title>
        <Text mb="md">Depending on your browser/device and the tool involved:</Text>
        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>Usage data (Website & App):</Text> pages viewed, navigation events,
            referrer/UTM data, time spent, feature usage, language, screen resolution,
            app/OS/browser version.
          </List.Item>
          <List.Item>
            <Text fw={500}>Network/technical metadata:</Text> IP address, user agent, timestamps,
            request headers (used for analytics, security, and rate limiting).
          </List.Item>
          <List.Item>
            <Text fw={500}>Crash/diagnostic data (Website & App):</Text> stack traces, error
            messages, code paths, device/OS/app version, and related technical context.
          </List.Item>
          <List.Item>
            <Text fw={500}>Game identifiers we store in our systems:</Text> Steam ID and Company
            of Heroes 3 profile ID, taken from public game data.
          </List.Item>
        </List>

        <Title order={3} mt="lg" mb="sm">
          If you log in (Accounts)
        </Title>
        <Text mb="md">
          We use Steam's OpenID sign-in. You enter your password on Steam's own website, never on
          ours. Steam then confirms your Steam ID to us. With it we create or update your Account
          and store:
        </Text>
        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>Account record:</Text> your Steam ID, the Company of Heroes 3 profile
            ID that belongs to it, when the Account was created and when you last logged in.
          </List.Item>
          <List.Item>
            <Text fw={500}>Login sessions:</Text> one session per browser you log in with, made of
            a random session token and its creation and expiry time. We do not store your IP
            address or browser details with a session.
          </List.Item>
          <List.Item>
            <Text fw={500}>Your public Steam avatar:</Text> used to show your picture while you
            are logged in. We keep only a reference to it (an image hash in your login token), not
            the image. Your browser loads the picture directly from Steam's image server
            (avatars.steamstatic.com), so Steam receives your IP address and browser request
            details for that request.
          </List.Item>
          <List.Item>
            <Text fw={500}>Your settings:</Text> the privacy settings you choose (which parts of
            your player card are shown) and the social links you add (your handles on Twitch,
            YouTube, X, Reddit, Discord, TikTok, Instagram or Bluesky). Social links you add are
            public: they can be shown on your player card to everyone.
          </List.Item>
        </List>

        <Text mb="md">
          To log in, your Steam account must have a Company of Heroes 3 profile (at least one
          played match). Privacy settings only control what coh3stats.com shows. Match and
          leaderboard data come from Relic's public API and may still be visible elsewhere.
        </Text>

        <Text mb="xl">
          Steam (Valve Corporation) handles the sign-in on its own website under its own privacy
          policy. We receive only your Steam ID from that step.
        </Text>

        <Text mb="xl">
          Third-party analytics and security providers may process additional technical data
          (e.g., IP addresses, device/instance identifiers) in order to provide their services. We
          do not intentionally collect sensitive categories of data.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Why we collect it (legal bases)
        </Title>

        <Text mb="md">We process the above information to:</Text>
        <List spacing="xs" mb="md">
          <List.Item>
            Operate and secure the Website and App (detect outages, prevent abuse, debug issues).
          </List.Item>
          <List.Item>
            Provide your Account: log you in, keep you logged in, and save and apply your
            settings.
          </List.Item>
          <List.Item>Measure and improve performance and features.</List.Item>
          <List.Item>Produce aggregate statistics that do not identify individuals.</List.Item>
        </List>

        <Text mb="xl">
          Where applicable (e.g., EU/UK), our legal bases are: performance of a contract (Art.
          6(1)(b) GDPR) for providing the Account you asked for; legitimate interests (Art.
          6(1)(f) GDPR) to operate, secure and improve our services and to show community stats
          from public game data; and—where required for analytics cookies/identifiers—consent.
        </Text>

        <Title order={2} mt="xl" mb="md">
          The tools we use (processors)
        </Title>

        <Text mb="md">We use reputable providers that process data on our behalf:</Text>
        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>
              Google Cloud / Firebase (incl. Crashlytics and Firebase Analytics)
            </Text>{" "}
            — hosting of our backend and database (including Account data), Website/App analytics
            and crash reporting.
          </List.Item>
          <List.Item>
            <Text fw={500}>Google Analytics</Text> — Website analytics.
          </List.Item>
          <List.Item>
            <Text fw={500}>
              Cloudflare (incl. Cloudflare Web Analytics and security services)
            </Text>{" "}
            — privacy-focused web analytics, caching and protection for the Website.
          </List.Item>
          <List.Item>
            <Text fw={500}>Virtual private server provider</Text> — hosting of the production
            Website, which we run ourselves on a rented server, including the login endpoints that
            set the login cookies.
          </List.Item>
          <List.Item>
            <Text fw={500}>Vercel</Text> — hosting of test and preview versions of the Website
            only.
          </List.Item>
          <List.Item>
            <Text fw={500}>Sentry</Text> — error tracking for Website and App.
          </List.Item>
          <List.Item>
            <Text fw={500}>Mixpanel (App only)</Text> — event analytics (Windows app usage).
          </List.Item>
        </List>

        <Text mb="xl">
          These providers may store or process data outside your country. Where required, we rely
          on appropriate safeguards (e.g., standard contractual clauses) and have data processing
          terms in place with each provider.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Cookies, SDKs, and similar technologies
        </Title>

        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>Website analytics:</Text> may use first-party cookies or similar
            technologies for analytics and performance (e.g., Google Analytics) and Cloudflare's
            privacy-oriented measurement (which may be cookie-free). You can block or delete
            cookies in your browser settings.
          </List.Item>
          <List.Item>
            <Text fw={500}>Login cookies (only if you log in):</Text> a session cookie holding
            your session token, which scripts on the page cannot read, and a second cookie that
            only says "this browser is logged in". Both last up to 90 days and are removed from
            your browser when you log out. They are strictly necessary for the Account to work, so
            they do not need consent. While you log in, the page you came from is kept in your
            browser's session storage so we can take you back to it.
          </List.Item>
          <List.Item>
            <Text fw={500}>App (Windows):</Text> uses embedded SDKs (Firebase/Crashlytics, Sentry,
            Mixpanel) that create runtime identifiers to measure usage and diagnose issues. These
            are not used for advertising.
          </List.Item>
        </List>

        <Text mb="xl">
          If your region requires consent for analytics cookies/identifiers, our Website will
          display a consent prompt. You can also adjust browser/OS privacy settings at any time.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Data retention
        </Title>

        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>Account record and settings:</Text> kept until you ask us to delete
            your Account.
          </List.Item>
          <List.Item>
            <Text fw={500}>Login sessions:</Text> when you log out, the login cookies are always
            removed from your browser and we ask our backend to delete the session. If that
            request fails (for example, a network error), the session can no longer be used from
            your browser and is removed when it expires. Sessions expire after 90 days and expired
            sessions are removed.
          </List.Item>
          <List.Item>
            <Text fw={500}>Crash logs (Firebase Crashlytics):</Text> retained for 90 days.
          </List.Item>
          <List.Item>
            <Text fw={500}>
              Other analytics events (Google Analytics/Firebase Analytics, Cloudflare Analytics,
              Mixpanel, Sentry):
            </Text>{" "}
            retained for the minimum period needed for analytics and diagnostics and then deleted
            or aggregated. Where tools provide configurable windows, we use reasonable defaults
            and purge/aggregate regularly.
          </List.Item>
          <List.Item>
            <Text fw={500}>Aggregated statistics:</Text> may be kept without a time limit (they do
            not identify you).
          </List.Item>
        </List>

        <Text mb="xl">
          We retain data only as long as needed for the purposes in this Policy or to comply with
          law.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Deleting your Account
        </Title>

        <Text mb="md">
          You can stop using your Account at any time by logging out on the{" "}
          <Anchor component={Link} href={getSettingsRoute("account")}>
            Account settings
          </Anchor>{" "}
          page. To delete it, email{" "}
          <Anchor href="mailto:info@coh3stats.com">info@coh3stats.com</Anchor> with your Steam ID
          or Company of Heroes 3 profile ID. We may ask you to confirm that you control the Steam
          account. Within 30 days we delete your Account record, your login sessions, your privacy
          settings and your social links.
        </Text>

        <Text mb="xl">
          Deleting your Account does not remove public game data (matches, leaderboard positions,
          stats) that come from Relic's public API. You can log in again later, which creates a
          new Account with default settings.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Sharing and disclosures
        </Title>

        <Text mb="md">
          We do not sell your data and do not share it for behavioral advertising.
        </Text>

        <Text mb="md">We may disclose data to:</Text>
        <List spacing="sm" mb="xl">
          <List.Item>
            <Text fw={500}>Everyone visiting the Website:</Text> public game stats and, if you add
            them, your social links on your player card, as limited by your privacy settings.
          </List.Item>
          <List.Item>
            <Text fw={500}>Service providers (processors)</Text> listed above, strictly to help
            operate hosting, analytics, security, and error tracking.
          </List.Item>
          <List.Item>
            <Text fw={500}>Legal and safety:</Text> where required by law or to protect our
            rights, users, or the public.
          </List.Item>
          <List.Item>
            <Text fw={500}>Business transfers:</Text> if we undergo a reorganization or similar
            transaction, data relevant to providing the services may transfer under this Policy.
          </List.Item>
        </List>

        <Title order={2} mt="xl" mb="md">
          Your choices & controls
        </Title>

        <List spacing="sm" mb="md">
          <List.Item>
            <Text fw={500}>Account settings:</Text> choose what your player card shows, add or
            remove social links, and log out, on the{" "}
            <Anchor component={Link} href={getSettingsRoute()}>
              Settings
            </Anchor>{" "}
            pages.
          </List.Item>
          <List.Item>
            <Text fw={500}>Browser/Device controls:</Text> Block or delete cookies; enable
            tracking protection; reset analytics/advertising IDs; use content blockers. Blocking
            or deleting the login cookies means you are no longer logged in after you reload the
            page; a page that is already open stays logged in until it is reloaded or the
            short-lived access token expires. To end the session right away, use Log out on the
            Account settings page.
          </List.Item>
          <List.Item>
            <Text fw={500}>Consent & signals:</Text> Where supported, we honor cookie consent
            choices and applicable browser signals (e.g., Global Privacy Control) for Website
            analytics scope.
          </List.Item>
          <List.Item>
            <Text fw={500}>Requests to us:</Text> You can ask us to delete your Account, or to
            remove analytics/crash data reasonably linkable to your device or App install where
            feasible. To help us locate records, include any relevant identifiers (e.g., Steam ID,
            COH3 profile ID, approximate timestamps, OS/app version).
          </List.Item>
        </List>

        <Text mb="xl">
          Contact: <Anchor href="mailto:info@coh3stats.com">info@coh3stats.com</Anchor>
        </Text>

        <Title order={2} mt="xl" mb="md">
          Your rights (GDPR/EEA/UK and similar)
        </Title>

        <Text mb="md">
          Depending on your location, you may have rights to access, rectify, erase, restrict or
          object to processing, and data portability. Where we rely on consent, you may withdraw
          consent at any time (this does not affect processing already performed). You can also
          complain to your local data protection authority.
        </Text>

        <Text mb="xl">
          Contact us at <Anchor href="mailto:info@coh3stats.com">info@coh3stats.com</Anchor> to
          exercise your rights.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Children
        </Title>

        <Text mb="xl">
          Our services are not directed to children under 13 (or the age required by your
          country). We do not knowingly collect personal data from children. If you believe a
          child has provided data, contact us so we can delete it.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Security
        </Title>

        <Text mb="xl">
          We use reasonable technical and organizational measures (e.g., encryption in transit,
          access controls, least-privilege practices) to protect data. Login session tokens are
          kept in cookies that scripts on the page cannot read, and short-lived access tokens are
          kept in memory only. No method is 100% secure, but we work to prevent unauthorized
          access, use, or disclosure.
        </Text>

        <Title order={2} mt="xl" mb="md">
          International transfers
        </Title>

        <Text mb="xl">
          We and our processors may process data in countries with different data-protection laws.
          Where required, we use lawful transfer mechanisms (e.g., standard contractual clauses)
          and provider safeguards.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Changes to this Policy
        </Title>

        <Text mb="xl">
          We may update this Policy from time to time. We'll post the updated version here with a
          new "Last updated" date. If changes are material, we'll take additional steps required
          by law.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Contact
        </Title>

        <Text mb="md" fw={500}>
          COH Stats
        </Text>
        <Text mb="xl">
          Email: <Anchor href="mailto:info@coh3stats.com">info@coh3stats.com</Anchor>
        </Text>

        <Space h="xl" />
      </Container>
    </div>
  );
};

export default PrivacyPolicy;
