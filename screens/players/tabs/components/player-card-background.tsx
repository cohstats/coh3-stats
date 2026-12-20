import React from "react";
import {
  BackgroundPair,
  getBackgroundImageUrl,
} from "../../../../src/players/player-backgrounds";
import classes from "./player-card-background.module.css";

/**
 * The Background of the player card: battlegroup art in the empty space on each side of the
 * content, fading out toward the content and down the page. Only rendered on wide screens (CSS),
 * below that the images are not downloaded at all. See docs/specs/player-card-background.md
 */
const PlayerCardBackground = ({ left, right }: BackgroundPair) => (
  <div className={classes.sides} aria-hidden data-testid="player-card-background">
    <div
      className={`${classes.side} ${classes.sideLeft}`}
      style={{ backgroundImage: `url(${getBackgroundImageUrl(left)})` }}
      data-testid="player-card-background-left"
    />
    <div
      className={`${classes.side} ${classes.sideRight}`}
      style={{ backgroundImage: `url(${getBackgroundImageUrl(right)})` }}
      data-testid="player-card-background-right"
    />
  </div>
);

export default PlayerCardBackground;
