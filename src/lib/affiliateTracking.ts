import { getImpactClickId } from "@/lib/impactCom";

function normalizeSearch(search: string): string {
  return search.startsWith("?") ? search.slice(1) : search;
}

/** Keep impact.com click id on internal checkout URLs between steps. */
export function mergeAffiliateIntoSearch(currentSearch: string): string {
  const params = new URLSearchParams(normalizeSearch(currentSearch));

  if (
    !params.get("im_ref") &&
    !params.get("irclickid") &&
    !params.get("ir_ref")
  ) {
    const clickId = getImpactClickId();
    if (clickId) params.set("im_ref", clickId);
  }

  const s = params.toString();
  return s ? `?${s}` : "";
}

export function affiliateSearchForNavigate(
  locationSearch: string,
): string | undefined {
  const merged = mergeAffiliateIntoSearch(locationSearch);
  const s = merged.replace(/^\?/, "");
  return s || undefined;
}
