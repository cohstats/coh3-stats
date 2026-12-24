import { Image, Paper, Title, Text, rem, Anchor, useMantineTheme } from "@mantine/core";
import React, { useRef } from "react";
import { COH3SteamNewsType } from "../../../src/apis/steam-api";
import { Carousel } from "@mantine/carousel";
import Autoplay from "embla-carousel-autoplay";
import { getNewsRoute } from "../../../src/routes";
import LinkWithOutPrefetch from "../../../components/LinkWithOutPrefetch";
import { TFunction } from "next-i18next/pages";
import { imageUrlTransform } from "../../../src/utils";

interface NewsCardProps {
  title: string;
  image: string;
  gid: string;
  imageOnly?: boolean;
  t: TFunction;
}

const NewsCard = ({ title, image, gid, imageOnly = false, t }: NewsCardProps) => {
  const theme = useMantineTheme();

  return (
    <>
      <Anchor
        href={getNewsRoute(gid)}
        component={LinkWithOutPrefetch}
        aria-label={imageOnly ? title : undefined}
        style={{
          textDecoration: "none",
          ...(imageOnly && { display: "block", height: "100%" }),
        }}
      >
        <Paper
          shadow="md"
          p={imageOnly ? 0 : "md"}
          radius="md"
          style={{
            height: "100%",
            ...(imageOnly
              ? { position: "relative", overflow: "hidden", backgroundColor: "#111111" }
              : { backgroundImage: `url('${image}')`, backgroundSize: "cover" }),
          }}
        >
          {imageOnly && (
            <>
              {/* Banners have different ratios, a blurred copy fills the space around the artwork. */}
              <div
                aria-hidden
                style={{
                  position: "absolute",
                  // Overflow the card so the blur doesn't fade out at its edges.
                  inset: -40,
                  backgroundImage: `url('${image}')`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  filter: "blur(20px) brightness(0.6)",
                }}
              />
              <div
                data-testid="news-card-artwork"
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage: `url('${image}')`,
                  backgroundSize: "contain",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />
            </>
          )}
          {!imageOnly && (
            <>
              <Title
                order={2}
                style={{
                  fontFamily: `Greycliff CF, ${theme.fontFamily}`,
                  fontWeight: 800,
                  color: "white",
                  lineHeight: 1,
                  fontSize: rem(28),
                  marginTop: 0,
                  textShadow:
                    "1px 1px 1px var(--mantine-color-dark-6), -1px -1px 1px var(--mantine-color-dark-6), 1px -1px 1px var(--mantine-color-dark-6), -1px 1px 1px var(--mantine-color-dark-6)",
                }}
              >
                {title}
              </Title>
              <Text
                style={{
                  color: "white",
                  fontSize: rem(18),
                  fontWeight: 700,
                  marginTop: theme.spacing.xs,
                  textShadow:
                    "1px 1px 1px var(--mantine-color-dark-6), -1px -1px 1px var(--mantine-color-dark-6), 1px -1px 1px var(--mantine-color-dark-6), -1px 1px 1px var(--mantine-color-dark-6)",
                }}
              >
                {t("sections.news.newsLabel")}
              </Text>
            </>
          )}
        </Paper>
      </Anchor>
    </>
  );
};

interface NewsSectionProps {
  steamNewsData: COH3SteamNewsType | null;
  t: TFunction;
}

export const NewsSection: React.FC<NewsSectionProps> = ({ steamNewsData, t }) => {
  if (!steamNewsData) {
    return (
      <Image
        src="/images/coh3-background-cropped.webp"
        alt={"coh3-background"}
        radius="md"
        h={"19rem"}
      />
    );
  }

  const autoplay = useRef(Autoplay({ delay: 5000, stopOnMouseEnter: true }));

  const slides = steamNewsData.newsitems.map((news) => {
    return (
      <Carousel.Slide key={news.title}>
        <NewsCard
          title={news.title}
          image={imageUrlTransform(news.image) || "/images/coh3-background-cropped.webp"}
          gid={news.gid}
          imageOnly={news.imageOnly}
          t={t}
        />
      </Carousel.Slide>
    );
  });

  return (
    <>
      <Carousel
        height={"15.5rem"}
        emblaOptions={{ loop: true }}
        withControls={false}
        withIndicators
        plugins={[autoplay.current]}
        data-testid="news-carousel"
        styles={{
          // The indicators sit below the slides, on top of them they would cover the text in the artwork.
          root: { paddingBottom: rem(20) },
          indicators: { bottom: 0 },
          indicator: {
            width: rem(42),
            height: rem(10),
            // White by default, which is invisible on the light theme background.
            backgroundColor: "var(--mantine-color-text)",
            // transition: 'width 250ms ease',

            // '&[data-active]': {
            //   width: rem(45),
            // },
          },
        }}
      >
        {slides}
      </Carousel>
    </>
  );
};
