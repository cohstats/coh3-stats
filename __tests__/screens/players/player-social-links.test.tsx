import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import PlayerSocialLinks from "../../../screens/players/tabs/components/player-social-links";

const renderLinks = (socials: Parameters<typeof PlayerSocialLinks>[0]["socials"]) =>
  render(
    <MantineProvider>
      <PlayerSocialLinks socials={socials} />
    </MantineProvider>,
  );

describe("PlayerSocialLinks", () => {
  test("renders nothing without socials", () => {
    const { container } = renderLinks(null);
    expect(container.querySelector("[data-testid^='player-social-']")).toBeNull();
  });

  test("links each platform to its profile, in the settings order", () => {
    renderLinks({
      bluesky: "pagep.bsky.social",
      twitch: "pagep",
      youtube: "@pagep",
      x: "pagep_x",
      reddit: "pagep",
      tiktok: "pagep",
      instagram: "pagep",
    });

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("data-testid"))).toEqual([
      "player-social-twitch",
      "player-social-youtube",
      "player-social-x",
      "player-social-reddit",
      "player-social-tiktok",
      "player-social-instagram",
      "player-social-bluesky",
    ]);
    expect(screen.getByTestId("player-social-twitch")).toHaveAttribute(
      "href",
      "https://twitch.tv/pagep",
    );
    expect(screen.getByTestId("player-social-youtube")).toHaveAttribute(
      "href",
      "https://youtube.com/@pagep",
    );
    expect(screen.getByTestId("player-social-bluesky")).toHaveAttribute(
      "href",
      "https://bsky.app/profile/pagep.bsky.social",
    );
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
    expect(screen.getByLabelText("Twitch: pagep")).toBeInTheDocument();
  });

  test("skips empty handles", () => {
    renderLinks({ twitch: "  ", x: "pagep_x" });
    expect(screen.queryByTestId("player-social-twitch")).toBeNull();
    expect(screen.getByTestId("player-social-x")).toBeInTheDocument();
  });

  test("Discord has no link, the button copies the username", () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderLinks({ discord: "pagep" });

    const button = screen.getByTestId("player-social-discord");
    expect(button.tagName).toBe("BUTTON");
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledWith("pagep");
  });
});
