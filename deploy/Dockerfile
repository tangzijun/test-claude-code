FROM registry.cn-hangzhou.aliyuncs.com/tgwm-electric/node:25-alpine

RUN mkdir -p /usr/src/app

WORKDIR /usr/src/app

# You only need to copy next.config.js if you are NOT using the default configuration
COPY . .

ENV NODE_ENV production

EXPOSE 3000
ENV PORT 3000

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry.
# ENV NEXT_TELEMETRY_DISABLED 1

CMD ["node_modules/.bin/next", "start"]
