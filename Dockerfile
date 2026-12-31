# The self-hosted image. One image serves the app and runs its migrations and seed, so the code
# and the schema it expects cannot drift apart. See SETUP.md, "Self-hosting".
# Not the slim variant, which lacks the OpenSSL that Prisma's migration engine needs.
FROM node:22
LABEL app=ledger
ENV NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /app

# `npm ci` generates the Prisma client, whose config needs DIRECT_URL set. Nothing connects to it.
COPY --chown=node package.json package-lock.json prisma.config.ts ./
COPY --chown=node prisma ./prisma
RUN DIRECT_URL=postgresql://unused npm ci

# Next.js writes these into the browser bundle, so changing one means building again.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

# Owned by the user below, because `update` pulls code as files only their owner can read.
COPY --chown=node . .
RUN npm run build && chown -R node .next

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npx", "next", "start"]
