# The self-hosted image. One image serves the app and runs its migrations and seed, so the code
# and the schema it expects cannot drift apart. See SETUP.md, "Self-hosting".
# Not the slim variant, which lacks the OpenSSL that Prisma's migration engine needs.
FROM node:22
LABEL app=ledger
ENV NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /app

# `npm ci` generates the Prisma client, whose config needs DIRECT_URL set. Nothing connects to it.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN DIRECT_URL=postgresql://unused npm ci

# Next.js writes these into the browser bundle, so changing one means building again.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

COPY . .
# Tried a few times: now and then Google Fonts answers with addresses that make Turbopack fail with
# "next/font/google queries have exactly one entry". Asking again gets the usual ones.
RUN for attempt in 1 2 3 4 5; do npm run build && break; [ "$attempt" != 5 ] || exit 1; done \
    && chown -R node .next

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npx", "next", "start"]
