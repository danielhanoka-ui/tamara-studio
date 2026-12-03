import { serializeJsonLd, type JsonLdObject } from "./jsonld";

/** Renders structured data. Server component; the content is escaped by `serializeJsonLd`. */
export function JsonLd({ data }: { data: JsonLdObject | readonly JsonLdObject[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
