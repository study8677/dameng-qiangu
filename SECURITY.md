# Security policy

Report issues privately through a GitHub security advisory or contact the maintainer. Include the version, deployment type and a sanitized reproduction. Remove keys, bearer tokens and private dream links.

## Running the generation proxy

Use Node 24 and configure the function environment separately from the public Pages build. Keep `OPENAI_API_KEY` and optional `DREAM_API_TOKEN` out of source control, logs and all `VITE_*` variables. Set a long random ASCII access token for a private deployment and distribute it privately. The creator accepts it at runtime in a password field and sends it only to the configured proxy as a bearer token. The app does not persist it. Use HTTPS.

- Every request, including preflight, needs an Origin. The proxy accepts its own HTTPS host, local HTTP loopback for development and exact comma-separated entries in `ALLOWED_ORIGINS`. Use scheme, hostname and non-default port only. Empty lists grant no extra origins. An origin covers every path on that host, including other Pages repositories. The old singular variable is retired.
- Origins can be forged outside a browser. With an empty access token anyone who can reach the endpoint and supply an accepted origin can request generation. The server compares bearer digests with `timingSafeEqual`. It never sends the access token to OpenAI.
- Each process admits five valid requests per IP in a sliding ten-minute window and 500 overall per UTC day. Expired buckets are swept on incoming requests at most once a minute. Only enable `TRUST_PROXY=true` behind an ingress that replaces or appends a verified client IP at the right end of `X-Forwarded-For` and prevents direct access. Otherwise the socket address is used and users behind a proxy can share a quota.
- Counters reset on cold starts and are independent across replicas. Retries can incur extra charges. Configure provider usage limits and alerts. Public multi-instance deployments need a shared quota or gateway for a durable budget.
- The endpoint checks JSON content type, declared and streamed or pre-parsed body size (16 KiB), field limits and allowed values. It sends bounded story data separately from instructions to a fixed Responses API URL. The era filter is heuristic. Neither prompting nor schema validation guarantees historical accuracy or content moderation. Treat generated and shared stories as untrusted fiction.
- Error responses contain short codes. API responses use no-store, nosniff and origin variance. Vercel also sets HSTS, frame denial, permissions, referrer and content security policies. The production HTML adds a restrictive CSP for Pages, permitting scripts and styles from self and connections to self plus the configured HTTPS proxy origin. Pages cannot apply Vercel HTTP headers. The Vite development server uses React Refresh and omits the production meta CSP.

## Local data and sharing

The browser stores up to 30 entries in plaintext, accessible to scripts on the same origin. A malformed library is backed up before replacement when possible. Unknown storage versions and a different existing backup block writes. Review local data before clearing site storage. Cross-tab refresh is event-based and simultaneous writes can still race.

Share fragments carry the complete dream as compressed JSON. Anyone with the URL can read or redistribute it. Deleting a save does not revoke existing links. Avoid private information in stories, generation prompts and issue reports. Links are limited to 24,000 encoded characters and 64,000 UTF-8 bytes after decoding. Only bundled SVG cover paths and finite, fully reachable acyclic graphs are accepted.
