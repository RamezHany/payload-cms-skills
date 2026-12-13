# Runtime rules

## Reduced motion

The locale layout is an async Server Component and cannot evaluate a media query; `Sec-CH-Prefers-Reduced-Motion` is not sent by default. Do not add `window.matchMedia` to a server file and do not hardcode `false`.

Read the preference inside the client island (`'use client'`). Use `useEffect` so the query only runs in the browser, keep the result in state, and subscribe to `change` so a runtime preference switch is picked up:

```ts
useEffect(() => {
  // setReducedMotion is a useState setter in this client island.
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const update = () => setReducedMotion(query.matches)
  update()
  query.addEventListener('change', update)
  return () => query.removeEventListener('change', update)
}, [])
```

Or handle it purely in CSS with `@media (prefers-reduced-motion: reduce)`. When reduced motion is active:

- GSAP seeks the timeline to the end and does not play.
- Lenis is not constructed. Native scroll remains.
- A React Three Fiber canvas renders the resting camera frame and does not start an animation loop.
- Rive uses the file's resting artboard and does not autoplay.

Do not remove the section. The layout still matches the frame.

## Lenis and GSAP together

One `requestAnimationFrame` loop. Lenis drives scroll. ScrollTrigger updates from that scroll position, using the pattern in the Lenis README you installed. Do not also set `scroll-behavior: smooth` in CSS.

## Theatre.js

```ts
import { getProject } from '@theatre/core'

export const project = getProject('site')
```

The studio import lives in `src/components/motion/studio.ts` and is loaded only when `process.env.NODE_ENV === 'development'`, through `next/dynamic`. Confirm the production build's client chunks do not contain `@theatre/studio`. The studio package stays in `devDependencies`.

## React Three Fiber

The page file stays a Server Component. Next.js only allows `next/dynamic` with `ssr: false` inside a Client Component, so keep the dynamic import in a `'use client'` wrapper and render that wrapper from the page. Never call `dynamic(..., { ssr: false })` in the Server Component page itself.

`src/components/three/SceneClient.tsx`:

```tsx
'use client'

import dynamic from 'next/dynamic'

const Scene = dynamic(() => import('@/components/three/Scene'), { ssr: false })

export function SceneClient() {
  return <Scene />
}
```

The canvas file (`src/components/three/Scene.tsx`) also starts with `'use client'`. From the Server Component page, import and render the wrapper:

```tsx
import { SceneClient } from '@/components/three/SceneClient'

// inside the page JSX:
<SceneClient />
```

`@react-three/drei` is allowed only when the scene uses a helper that package exports. Do not add it "just in case".

## Rive

Load `@rive-app/react-canvas` from the client island. The `.riv` file lives in `public/rive/`. On the free plan the export shows the Rive splash. Leave it visible. If the client refuses the splash, stop and ask. Do not patch the runtime to hide it.

## Registry fetch

One command, one name that is already written in `PROJECT.md`:

```bash
pnpm dlx shadcn@4.23.1 add @magicui/<component>
```

The CLI version is the exact pin `shadcn@4.23.1` (also in the pin table shipped with `agent-guardrails`). Do not use `@latest`: the registry command shape can change between majors. Replace the registry and the component with the line you recorded. If the command wants to create a full shadcn preset and the project has no `components.json`, stop. Ask before writing that file. The preset is not the design system.

After the file lands, delete any demo-only `fetch` of a font, a tracking pixel, or a remote stylesheet.
