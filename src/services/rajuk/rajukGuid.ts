/**
 * RAJUK ArcGIS location identifiers look like `D-{D504DBD5-FC69-46ED-88E9-6E3C44D7A5E0}`
 * (district), `T-{…}` (thana/upazila) or `M-{…}` (mouza). The braces are part of the
 * identifier, so a plain `[\w-]+` check rejects every real value.
 *
 * Accept the braced GUID form (with an optional one/two-letter prefix) plus simple
 * word-character ids, and nothing that could carry SQL or URL syntax.
 */
const BRACED_GUID = /^(?:[A-Za-z]{1,2}-)?\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}$/;
const PLAIN_ID = /^[\w-]{1,80}$/;

export function isRajukGuid(value: string | null | undefined): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return BRACED_GUID.test(trimmed) || PLAIN_ID.test(trimmed);
}
