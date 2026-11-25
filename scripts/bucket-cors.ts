/**
 * Sets the CORS rules on the blob bucket (R2 or any S3 store) so browsers can PUT/GET encrypted
 * blobs through presigned URLs.
 *
 * Usage:
 *   bun run scripts/bucket-cors.ts                # SITE_URL (if set) + localhost
 *   bun run scripts/bucket-cors.ts https://a.example https://b.example
 *
 * Needs the S3_* (or R2_*) vars in .env.local (Bun loads it automatically). The API
 * token must be allowed to edit bucket configuration ("Admin Read & Write");
 * with an object-only token, paste the printed rules into the dashboard
 * instead (R2 → bucket → Settings → CORS policy).
 */
import { GetBucketCorsCommand, PutBucketCorsCommand } from "@aws-sdk/client-s3";
import { getBlobStore } from "../lib/blob-store";

const origins = process.argv.slice(2);
if (origins.length === 0) {
  if (process.env.SITE_URL) origins.push(process.env.SITE_URL);
  origins.push("http://localhost:3000");
}

const rules = [
  {
    AllowedOrigins: origins,
    AllowedMethods: ["GET", "PUT"],
    AllowedHeaders: ["content-type"],
    MaxAgeSeconds: 3600,
  },
];

const { client, bucket } = getBlobStore();

try {
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: { CORSRules: rules },
    }),
  );
  const { CORSRules } = await client.send(
    new GetBucketCorsCommand({ Bucket: bucket }),
  );
  console.log(`CORS set on ${bucket}:`);
  console.log(JSON.stringify(CORSRules, null, 2));
} catch (e) {
  console.error(`Couldn't set CORS on ${bucket}: ${(e as Error).message}`);
  console.error("Paste this into the dashboard instead:");
  console.error(JSON.stringify(rules, null, 2));
  process.exit(1);
}
