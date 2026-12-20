import { useRouter } from "next/router";
import { NextPage } from "next";
import Head from "next/head";
import Link from "next/link";
import { generateNextSeo } from "next-seo/pages";
import { getOpenDataRoute, getPrivacyPolicyRoute, getTermsOfUseRoute } from "../../src/routes";
import PageJsonLd from "../../components/page-json-ld";
import { Container, Title, Text, Space, Anchor, List } from "@mantine/core";
import React from "react";
import { generateKeywordsString, getLocalizedUrl } from "../../src/seo-utils";

const TermsOfUse: NextPage = () => {
  const { locale = "en" } = useRouter();
  const title = "Terms of Use";
  const description =
    "Terms of Use for COH Stats - the rules for using coh3stats.com and COH Stats accounts.";

  return (
    <div>
      <Head>
        {generateNextSeo({
          title,
          description,
          canonical: getLocalizedUrl(getTermsOfUseRoute(), locale),
          additionalMetaTags: [
            {
              name: "keywords",
              content: generateKeywordsString(["terms of use", "terms of service", "account"]),
            },
          ],
        })}
      </Head>
      <PageJsonLd path={getTermsOfUseRoute()} name={title} description={description} />
      <Container size="md" py="xl">
        <Title order={1} mb="xl">
          COH Stats — Terms of Use
        </Title>

        <Text c="dimmed" mb="xl">
          Last updated: December 6, 2026
        </Text>

        <Text mb="md">
          These Terms of Use cover your use of coh3stats.com (the "Website") and of a COH Stats
          account that you sign in to with Steam (an "Account"). By using the Website or logging
          in, you agree to these Terms. How we handle data is described in our{" "}
          <Anchor component={Link} href={getPrivacyPolicyRoute()}>
            Privacy Policy
          </Anchor>
          .
        </Text>

        <Text mb="xl">
          COH Stats is a free community project. It is not affiliated with or endorsed by Relic
          Entertainment, SEGA or Valve. Company of Heroes is a trademark of its owners.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Your Account
        </Title>

        <List spacing="sm" mb="xl">
          <List.Item>
            Logging in is optional. You log in with Steam, and your Account is tied to that Steam
            account and its Company of Heroes 3 profile. Each Steam account has one Account.
          </List.Item>
          <List.Item>
            You may only log in with your own Steam account. Keeping your Steam account secure is
            your responsibility; anyone who can log in to it can log in to your Account.
          </List.Item>
          <List.Item>
            You must be at least 13 years old, or older if your country requires it.
          </List.Item>
          <List.Item>
            You can log out at any time and ask us to delete your Account as described in the
            Privacy Policy.
          </List.Item>
        </List>

        <Title order={2} mt="xl" mb="md">
          Acceptable use
        </Title>

        <Text mb="md">When you use the Website or your Account, you agree not to:</Text>
        <List spacing="sm" mb="xl">
          <List.Item>Impersonate another player or person.</List.Item>
          <List.Item>
            Add social links to accounts that are not yours, or to content that is illegal,
            hateful, sexual, harassing or misleading.
          </List.Item>
          <List.Item>
            Try to access another player's Account or settings, or get around our security.
          </List.Item>
          <List.Item>
            Overload the Website or its APIs, for example with automated requests that go beyond
            normal use. If you need data in bulk, use our{" "}
            <Anchor component={Link} href={getOpenDataRoute()}>
              open data
            </Anchor>
            .
          </List.Item>
          <List.Item>Use the Website in a way that breaks the law.</List.Item>
        </List>

        <Title order={2} mt="xl" mb="md">
          Content you add
        </Title>

        <Text mb="xl">
          You are responsible for the social links you add. You allow us to show them on your
          player card and elsewhere on the Website for as long as they are in your settings. We
          may remove a social link that breaks these Terms.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Suspension and removal
        </Title>

        <Text mb="xl">
          If you break these Terms, we may remove content you added, end your login sessions, or
          block your Account from logging in. We may also change or stop the Website, Accounts or
          any feature at any time.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Game data and no warranty
        </Title>

        <Text mb="md">
          Match, leaderboard and player data come from public game APIs and may be incomplete,
          delayed or wrong. Privacy settings only control what the Website shows; the same data
          may still be available from other sources.
        </Text>

        <Text mb="xl">
          The Website and Accounts are provided "as is" and "as available", without warranties of
          any kind. To the extent the law allows, we are not liable for any loss arising from your
          use of the Website or your Account. Nothing in these Terms limits rights you have under
          mandatory consumer law.
        </Text>

        <Title order={2} mt="xl" mb="md">
          Changes to these Terms
        </Title>

        <Text mb="xl">
          We may update these Terms from time to time and will post the new version here with a
          new "Last updated" date. If you keep using the Website or your Account after a change,
          the new Terms apply.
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

export default TermsOfUse;
