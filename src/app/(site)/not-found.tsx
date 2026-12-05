import { Button } from "@/components/ui/Button";
import { SpillView } from "@/components/site/SpillView";
import { isIndexingEnabled } from "@/features/seo/indexing";

/** 404 inside the site shell: an unknown or unpublished product, an unknown category. */
export default function SiteNotFound() {
  return (
    <>
      {/* The not-found view does not receive the route metadata, so it carries its own title. */}
      <title>העמוד לא נמצא</title>
      <meta name="robots" content={isIndexingEnabled() ? "noindex" : "noindex, nofollow"} />
      <SpillView title="נשפך לנו משהו." line="העמוד הזה לא נמצא. אולי הקישור השתנה, ואולי עוד לא יצקתי אותו." action={<Button href="/shop">לכל העבודות</Button>} />
    </>
  );
}
