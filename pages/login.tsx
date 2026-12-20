import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { generateNextSeo } from "next-seo/pages";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import Link from "next/link";
import { Alert, Anchor, Container, Loader, Stack, Text, Title } from "@mantine/core";
import * as Sentry from "@sentry/nextjs";
import { useAuth } from "../src/auth/useAuth";
import { getAuthState, loginWithOpenId } from "../src/auth/auth-store";
import { LOGIN_PAGE_PATH, pickOpenIdParams } from "../src/auth/steam-openid";
import { getPrivacyPolicyRoute, getSettingsRoute, getTermsOfUseRoute } from "../src/routes";
import SteamSignInButton from "../components/steam-sign-in-button";
import { consumeReturnPath } from "../src/auth/return-path";

/**
 * Hidden Steam login page (not linked anywhere, English only).
 * See docs/specs/steam-login.md section 3.
 */

type LoginError = { kind: "profile-not-found"; message: string } | { kind: "failed" };

const PROFILE_NOT_FOUND_FALLBACK =
  "We could not find a Company of Heroes 3 profile for this Steam account. Play at least one match and try again.";

/** Shown under every sign-in button on this page */
const LegalNotice = () => (
  <Text size="xs" c="dimmed" ta="center">
    By signing in you agree to the{" "}
    <Anchor component={Link} href={getTermsOfUseRoute()} inherit>
      Terms of Use
    </Anchor>{" "}
    and acknowledge the{" "}
    <Anchor component={Link} href={getPrivacyPolicyRoute()} inherit>
      Privacy Policy
    </Anchor>
    .
  </Text>
);

class LoginServerError extends Error {
  constructor(status: number, code?: string) {
    super(`Login failed with status ${status}${code ? ` (${code})` : ""}`);
    this.name = "LoginServerError";
  }
}

const LoginPage = () => {
  const router = useRouter();
  const { status, user, login } = useAuth();
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const loginStarted = useRef(false);

  const openIdParams = router.isReady ? pickOpenIdParams(router.query) : {};
  const hasParams = Object.keys(openIdParams).length > 0;

  // False once this page instance is gone, so a late answer doesn't redirect the user away
  // from wherever they navigated meanwhile
  const isActive = useRef(false);
  useEffect(() => {
    isActive.current = true;
    return () => {
      isActive.current = false;
    };
  }, []);

  // Steam redirected back with openid.* params → finish the login
  useEffect(() => {
    if (!router.isReady || !hasParams || loginStarted.current) return;
    loginStarted.current = true;
    setCompleting(true);

    const completeLogin = async () => {
      try {
        const { ok, status: responseStatus, data } = await loginWithOpenId(openIdParams);
        if (!isActive.current) return;

        const loggedInUser = ok ? getAuthState().user : null;
        if (loggedInUser) {
          // Replacing drops the openid params from the URL and the history. The loader stays
          // until the navigation is done.
          await router.replace(consumeReturnPath() ?? getSettingsRoute("account"));
          return;
        }

        if (responseStatus === 403 && data?.code === "PROFILE_NOT_FOUND") {
          setError({
            kind: "profile-not-found",
            message: data?.message || PROFILE_NOT_FOUND_FALLBACK,
          });
        } else {
          if (responseStatus >= 500) {
            Sentry.captureException(new LoginServerError(responseStatus, data?.code));
          }
          setError({ kind: "failed" });
        }
      } catch {
        // Network failure, not reported
        if (!isActive.current) return;
        setError({ kind: "failed" });
      }

      setCompleting(false);
      // Remove the one-time openid params so a reload does not resend them
      router.replace(LOGIN_PAGE_PATH, undefined, { shallow: true });
    };

    completeLogin();
  }, [router.isReady, hasParams]);

  // Already logged in (hint cookie + successful refresh) → back to where the login was asked for
  // (settings), otherwise to the account settings
  // Runs once: the return path is consumed on read, a replayed Effect (Strict Mode) must not
  // start a second redirect to the account settings
  const redirectStarted = useRef(false);
  useEffect(() => {
    if (hasParams || loginStarted.current || status !== "authenticated" || !user) return;
    if (redirectStarted.current) return;
    redirectStarted.current = true;
    router.replace(consumeReturnPath() ?? getSettingsRoute("account"));
  }, [status, user, hasParams]);

  const showLoader =
    !router.isReady ||
    completing ||
    (hasParams && !error) ||
    (!error && status !== "unauthenticated");

  let content: React.ReactNode;
  if (error?.kind === "profile-not-found") {
    content = (
      <Alert color="yellow" title="No Company of Heroes 3 profile found">
        <Text size="sm">{error.message}</Text>
      </Alert>
    );
  } else if (error?.kind === "failed") {
    content = (
      <>
        <Alert color="red" title="Login failed">
          <Text size="sm">Something went wrong while logging in with Steam.</Text>
        </Alert>
        <SteamSignInButton size="md" onClick={login}>
          Try again
        </SteamSignInButton>
        <LegalNotice />
      </>
    );
  } else if (showLoader) {
    content = <Loader />;
  } else {
    content = (
      <>
        <Text>Log in with your Steam account.</Text>
        <SteamSignInButton size="md" onClick={login}>
          Sign in through Steam
        </SteamSignInButton>
        <LegalNotice />
      </>
    );
  }

  return (
    <>
      <Head>
        {generateNextSeo({
          title: "Login - COH3 Stats",
          description: "Log in to COH3 Stats with your Steam account.",
        })}
      </Head>
      <Container size="xs" py="xl">
        <Stack align="center" gap="md">
          <Title order={1}>Login</Title>
          {content}
        </Stack>
      </Container>
    </>
  );
};

export const getStaticProps = async ({ locale = "en" }) => {
  return {
    props: {
      // The page itself is English only, "common" is needed by the header and footer
      ...(await serverSideTranslations(locale, ["common"])),
    },
  };
};

export default LoginPage;
