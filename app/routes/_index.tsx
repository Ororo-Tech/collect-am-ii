import type { Route } from "./+types/_index";
import LandingPage from "~/features/landing/landing-page";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { anonymousMiddleware } from "~/features/user-authentication/user-authentication-middleware.server";
import { getDomainUrl } from "~/utils/get-domain-url.server";

export const middleware = [anonymousMiddleware];

export function loader({ context, request }: Route.LoaderArgs) {
  const i18n = getInstance(context);
  return {
    description: i18n.t("landing:meta.description"),
    imageUrl: `${getDomainUrl(request)}/sequai-og.png`,
    siteName: i18n.t("appName"),
    title: i18n.t("landing:meta.title"),
  };
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.title },
  { content: loaderData?.description, name: "description" },
  { content: "website", property: "og:type" },
  { content: loaderData?.siteName, property: "og:site_name" },
  { content: loaderData?.title, property: "og:title" },
  { content: loaderData?.description, property: "og:description" },
  { content: loaderData?.imageUrl, property: "og:image" },
  { content: "summary_large_image", name: "twitter:card" },
  { content: loaderData?.imageUrl, name: "twitter:image" },
  { content: loaderData?.title, name: "twitter:title" },
  { content: loaderData?.description, name: "twitter:description" },
];

export default function LandingRoute() {
  return <LandingPage />;
}
