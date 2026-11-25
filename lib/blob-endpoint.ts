// Where the S3-compatible blob store lives. Kept apart from lib/blob-store.ts
// so proxy.ts can allow it in the CSP without pulling in the AWS SDK.
//
// S3_ENDPOINT points at any S3-compatible store (MinIO, Garage, AWS…). Without
// it, R2_ACCOUNT_ID selects that account's Cloudflare R2 endpoint.
export function blobEndpoint(): string | null {
  const endpoint = process.env.S3_ENDPOINT;
  if (endpoint) return endpoint;
  const accountId = process.env.R2_ACCOUNT_ID;
  if (accountId) return `https://${accountId}.r2.cloudflarestorage.com`;
  return null;
}
