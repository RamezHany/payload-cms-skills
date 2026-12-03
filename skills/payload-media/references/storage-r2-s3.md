# Cloudflare R2 or S3 with direct uploads

Use `@payloadcms/storage-s3` for both. R2 speaks the S3 API.

## 1. Create the bucket

R2:

1. Create **one bucket per environment** (production, preview, local) in the Cloudflare dashboard. Do not reuse the production bucket for preview or `pnpm dev`.
2. Connect a custom domain (for example `media.example.com`) under the **production** bucket's public access settings. Do not use the `r2.dev` development URL in production; it is rate limited.
3. Create an R2 API token with Object Read & Write access to **that environment's bucket only**. Put the production token only in the Vercel Production environment.

## 2. Bucket CORS

Direct uploads send a `PUT` from the admin's browser. Add this CORS policy (R2: bucket settings, CORS policy; S3: bucket permissions, CORS):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://example.com"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type", "If-None-Match"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Add every origin where the admin runs (production domain and any preview domain the client uses).

`ExposeHeaders: ["ETag"]` lets the browser read the `ETag` from the direct-upload response; multipart uploads need it to complete. Also add a bucket lifecycle rule on both R2 and S3 that aborts incomplete multipart uploads after 7 days (`AbortIncompleteMultipartUpload`, `DaysAfterInitiation: 7`), so an interrupted upload does not leave billed parts behind.

## 3. Plugin config

Install `@payloadcms/storage-s3` at the Payload version. In `src/plugins/index.ts`:

```ts
import { s3Storage } from '@payloadcms/storage-s3'

s3Storage({
  collections: {
    media: {
      // Prefer a separate R2_BUCKET per environment. If one bucket is shared, MEDIA_PREFIX must differ
      // (for example process.env.VERCEL_ENV ?? 'local') so local/preview keys cannot overwrite production.
      prefix: ['media', process.env.MEDIA_PREFIX || process.env.VERCEL_ENV || 'local']
        .filter(Boolean)
        .join('/'),
      disablePayloadAccessControl: true,
      generateFileURL: ({ filename, prefix }) =>
        [process.env.R2_PUBLIC_URL, prefix, filename].filter(Boolean).join('/'),
    },
  },
  bucket: process.env.R2_BUCKET || '',
  config: {
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: 'auto',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    },
  },
  clientUploads: true,
}),
```

- `disablePayloadAccessControl: true` serves files straight from the public domain instead of proxying them through `/api/media/file/...`, which would consume function time and bandwidth.
- Only use it for public media. For private files (invoices, client documents), keep Payload access control on and use a separate collection without this flag.
- For AWS S3, drop `endpoint` and `forcePathStyle`, set the bucket's region, and point `generateFileURL` at the CloudFront or bucket URL.
- Turn on object versioning (or an equivalent backup) on the production bucket when the provider offers it.

## 4. Environment variables

```bash
R2_ACCOUNT_ID=
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_PUBLIC_URL=https://media.example.com
MEDIA_PREFIX=local
```

`R2_BUCKET`, credentials, and `MEDIA_PREFIX` must not match production when you run preview or local development. See the environment table in `payload-deploy-vercel`.

## 5. next.config.ts

Allow the public domain for `next/image`:

```ts
images: {
  remotePatterns: [{ protocol: 'https', hostname: 'media.example.com' }],
},
```

Keep `remotePatterns` when you omit `loaderFile` (plain S3, or R2 without a transforming CDN): Next.js then optimizes through its own optimizer. It is dead config under `loader: 'custom'`. When you enable Cloudflare Image Transformations instead, set `NEXT_PUBLIC_IMAGE_TRANSFORM_BASE` to `https://media.example.com/cdn-cgi/image` and configure the custom loader; the loader builds the `/cdn-cgi/image/width=...` URL and `remotePatterns` is no longer used.

## 6. Verify

1. Upload an image larger than 5 MB in the admin on a deployed environment.
2. In the browser network tab, the file request goes to `*.r2.cloudflarestorage.com` (or S3), not to `/api/media`.
3. The saved document's `url` starts with `R2_PUBLIC_URL`.
4. Opening the URL in a private window shows the image.
