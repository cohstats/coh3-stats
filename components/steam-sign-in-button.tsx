import React from "react";
import { Button, ButtonProps } from "@mantine/core";
import { IconBrandSteam } from "@tabler/icons-react";

type SteamSignInButtonProps = ButtonProps &
  Omit<React.ComponentPropsWithoutRef<"button">, keyof ButtonProps>;

/** The Steam sign-in button, shared by the header and the /login page so they look the same */
export const SteamSignInButton = ({ children, ...props }: SteamSignInButtonProps) => (
  <Button variant="default" radius="md" leftSection={<IconBrandSteam size={18} />} {...props}>
    {children}
  </Button>
);

export default SteamSignInButton;
