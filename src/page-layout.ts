import type { ReactElement, ReactNode } from "react";
import type { NextPage } from "next";

/**
 * A page that brings its own layout. `_app` renders `getLayout(<Page />)`, so pages sharing the
 * same layout keep it mounted (and its state) while navigating between them.
 */
export type NextPageWithLayout<P = Record<string, unknown>> = NextPage<P> & {
  getLayout?: (page: ReactElement) => ReactNode;
};
