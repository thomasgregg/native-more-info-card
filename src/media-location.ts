/** A single bookmark. Never retain HA's response, parent tree or artwork. */
export interface MediaLocation {
  media_content_type: string;
  media_content_id: string;
  title?: string;
}

export function mediaId(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isSafeInteger(value) ? String(value) : undefined;
}

// Dashboard YAML is shared. Reject transient URLs and common credential-bearing
// identifiers instead of silently storing or rewriting them.
function safe(value: string) {
  return !/[\u0000-\u001f]|(?:https?|blob|data|javascript|file):|[?#]|:\/\/[^/]*@|(?:access_token|authsig|signature|token)=/i.test(value);
}

export function mediaLocation(input: unknown): MediaLocation | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const item = input as Partial<MediaLocation>;
  const type = item.media_content_type;
  const id = mediaId(item.media_content_id);
  // Some integrations address a dynamic folder by type alone, with an empty ID.
  if (typeof type !== "string" || !type.trim() || !safe(type) || id === undefined || !safe(id)) return;
  const title = typeof item.title === "string" ? item.title.trim() : "";
  return { media_content_type:type, media_content_id:id, ...(title && safe(title) ? {title} : {}) };
}

export function sameLocation(a?: MediaLocation, b?: MediaLocation) {
  return a?.media_content_type === b?.media_content_type && a?.media_content_id === b?.media_content_id;
}

export function initialPath(location?: MediaLocation) {
  const root = {media_content_id:undefined, media_content_type:undefined};
  return location ? [root, {media_content_id:location.media_content_id, media_content_type:location.media_content_type}] : [root];
}
