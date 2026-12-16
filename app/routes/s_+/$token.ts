import type { Route } from "./+types/$token";
import type { DealDocumentType } from "~/features/deals/deal-documents";
import { DOCUMENT_TYPE_NAMES } from "~/features/deals/deal-documents";
import { renderStandaloneDocument } from "~/features/standalone-documents/standalone-documents.server";
import {
  isStandaloneShareTokenValid,
  parseStandaloneShareToken,
} from "~/features/standalone-documents/standalone-share-link.server";
import { generatePDF } from "~/features/templates/shared/utils/pdf-generator.server";
import { contentDisposition } from "~/utils/content-disposition.server";
import { prisma } from "~/utils/database.server";
import { notFound } from "~/utils/http-responses.server";

/**
 * The customer's link to a standalone document: its PDF, opened in the
 * browser, or downloaded with `?download=1`.
 */
export async function loader({ params, request }: Route.LoaderArgs) {
  const parsed = parseStandaloneShareToken(params.token);
  if (!parsed) throw notFound();
  const document = await prisma.standaloneDocument.findUnique({
    where: { id: parsed.id },
  });
  if (!document || !isStandaloneShareTokenValid(params.token, document)) {
    throw notFound();
  }
  const pdf = await generatePDF(renderStandaloneDocument(document));
  const name = `${DOCUMENT_TYPE_NAMES[document.type as DealDocumentType]} ${document.number}`;
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": contentDisposition(
        download ? "attachment" : "inline",
        `${name}.pdf`,
      ),
      "Content-Type": "application/pdf",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
