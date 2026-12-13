# Video

## Choose a provider

| Need | Provider | Cost model |
| --- | --- | --- |
| Professional playback, analytics, private videos | Mux | Usage-based with a free allowance; check the current plan |
| Zero cost, public or unlisted marketing videos | Vimeo (free plan) or unlisted YouTube | Free; provider branding applies |
| Short decorative loops (under 5 seconds, muted) | MP4/WebM in R2 or Cloudinary | Storage only |

## Mux with `@oversightstudio/mux-video`

The plugin adds a `mux-video` collection. Editors upload from the admin; the browser sends the file directly to Mux, so Vercel limits do not apply.

1. Install `@oversightstudio/mux-video` and `@mux/mux-player-react`.
2. In the Mux dashboard, create an access token (Mux Video read and write) and a webhook pointing to `https://<domain>/api/mux/webhook`. Copy the webhook signing secret.
3. Add to `src/plugins/index.ts`:

```ts
import { muxVideoPlugin } from '@oversightstudio/mux-video'

import { resolveServerURL } from '@/utilities/getURL'

muxVideoPlugin({
  enabled: true,
  initSettings: {
    tokenId: process.env.MUX_TOKEN_ID || '',
    tokenSecret: process.env.MUX_TOKEN_SECRET || '',
    webhookSecret: process.env.MUX_WEBHOOK_SIGNING_SECRET || '',
  },
  uploadSettings: {
    cors_origin: resolveServerURL(),
  },
}),
```

`resolveServerURL` is the shared helper from `payload-deploy-vercel`. It returns the canonical host on Production, the preview host on Preview, and `http://localhost:3000` locally. Do not build `cors_origin` from `NEXT_PUBLIC_SERVER_URL` directly: on Preview that variable is unset, so uploads would be sent with the wrong origin.

4. Link videos from other collections with a relationship field: `{ name: 'video', type: 'relationship', relationTo: 'mux-video' }`.
5. Webhooks cannot reach `localhost`. For local testing, upload on a deployed environment or use a tunnel; otherwise assets stay in "preparing".

For private videos (paid courses, client-only content), use the signed playback setup from the plugin README: add `jwtSigningKey` and `jwtPrivateKey` to `initSettings` and `new_asset_settings: { playback_policy: ['signed'] }` to `uploadSettings`.

### Player

```tsx
'use client'

import MuxPlayer from '@mux/mux-player-react/lazy'

type Props = { playbackId: string; title: string; aspectRatio?: string }

export function VideoPlayer({ playbackId, title, aspectRatio = '16 / 9' }: Props) {
  return (
    <MuxPlayer
      playbackId={playbackId}
      metadata={{ video_title: title }}
      streamType="on-demand"
      style={{ aspectRatio }}
      loading="viewport"
    />
  )
}
```

The `lazy` entry point loads the player code only when the element nears the viewport.

## Vimeo or unlisted YouTube

Store the URL in a text field with Zod-backed validation on any frontend form (`z.url()`), and render a facade that loads the provider iframe only on click. Add a `validate` on the Payload text field itself so bad URLs never save; a plain text field accepts editor typos and legacy values like `/embed/<id>` that the parser must still handle at render time:

```ts
{
  name: 'videoUrl',
  type: 'text',
  validate: (value) => {
    if (typeof value !== 'string' || value === '') return true // optional
    try {
      const url = new URL(value)
      const host = url.hostname.startsWith('www.') ? url.hostname.slice(4) : url.hostname
      return ['youtu.be', 'youtube.com', 'm.youtube.com', 'vimeo.com'].includes(host) || 'Enter a YouTube or Vimeo URL'
    } catch {
      return 'Enter a full https URL'
    }
  },
}
```

YouTube: use `react-lite-youtube-embed` (it uses `youtube-nocookie.com`):

```tsx
'use client'

import LiteYouTubeEmbed from 'react-lite-youtube-embed'
import 'react-lite-youtube-embed/dist/LiteYouTubeEmbed.css'

function youtubeId(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null // a bare id, a typo, or any non-absolute value
  }
  const host = parsed.hostname.startsWith('www.') ? parsed.hostname.slice(4) : parsed.hostname
  if (host === 'youtu.be') return parsed.pathname.split('/')[1] || null
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const v = parsed.searchParams.get('v')
    if (v) return v
    const [kind, id] = parsed.pathname.split('/').filter(Boolean)
    if ((kind === 'embed' || kind === 'shorts' || kind === 'live') && id) return id
  }
  return null
}

export function YouTubeVideo({ url, title }: { url: string; title: string }) {
  const id = youtubeId(url)
  if (!id) return null
  return <LiteYouTubeEmbed id={id} title={title} noCookie />
}
```

Vimeo: render the poster image with a play button; on click, replace it with `<iframe src="https://player.vimeo.com/video/<id>?autoplay=1&dnt=1" title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />`. `title` is the video's title, the same prop the YouTube path passes to `LiteYouTubeEmbed`. Get the poster from Vimeo's oEmbed endpoint on the server (`https://vimeo.com/api/oembed.json?url=<video url>`) and cache it with the page.

## Rules

- Never autoplay with sound. Autoplaying background loops must be `muted`, `playsInline`, `loop`, and paused when `prefers-reduced-motion` is set.
- Always set an aspect ratio so the layout does not shift when the player loads.
- Captions: Mux supports auto-generated captions; enable them for accessibility when the plan allows.
- Every player iframe needs a non-empty `title` that names the video (WCAG H64; axe `frame-title`). The YouTube and Vimeo paths both pass `title`, and the Mux player sets its accessible name from the same prop.
