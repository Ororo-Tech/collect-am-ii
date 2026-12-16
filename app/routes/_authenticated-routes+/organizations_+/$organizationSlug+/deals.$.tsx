import { redirect } from "react-router";

import type { Route } from "./+types/deals.$";

/**
 * Deals are called Sales now. Old links, including those in notification
 * emails, land on the same page under /sales.
 */
export function loader({ params, request }: Route.LoaderArgs) {
  const { search } = new URL(request.url);
  const rest = params["*"] ?? "";
  return redirect(
    `/organizations/${params.organizationSlug}/sales${rest ? `/${rest}` : ""}${search}`,
    301,
  );
}
