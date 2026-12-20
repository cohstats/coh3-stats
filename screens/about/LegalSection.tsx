import { Anchor, Text } from "@mantine/core";
import Link from "next/link";
import { getPrivacyPolicyRoute, getTermsOfUseRoute } from "../../src/routes";

const LegalSection = () => {
  return (
    <>
      <Text>
        <Anchor component={Link} href={getPrivacyPolicyRoute()}>
          Privacy Policy
        </Anchor>
      </Text>
      <Text>
        <Anchor component={Link} href={getTermsOfUseRoute()}>
          Terms of Use
        </Anchor>
      </Text>
    </>
  );
};

export default LegalSection;
