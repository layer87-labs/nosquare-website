# The result is the same for every processor, so it is built once.
FROM --platform=$BUILDPLATFORM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /src
COPY build.mjs config.json ./
COPY src ./src
RUN node build.mjs

FROM cgr.dev/chainguard/nginx:latest@sha256:87f510fa94ad0a5b217424a61b974ba09e5a5a16918681b85c726e3303720d5d
# the base image labels itself; this image is not from its vendor
LABEL org.opencontainers.image.title="nosquare-website" org.opencontainers.image.source="https://github.com/layer87-labs/nosquare-website" \
  org.opencontainers.image.url="https://github.com/layer87-labs/nosquare-website" org.opencontainers.image.licenses="Apache-2.0" org.opencontainers.image.vendor="" \
  org.opencontainers.image.authors="" org.opencontainers.image.created=""
COPY LICENSE /LICENSE
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /src/dist /srv
USER 65532:65532
EXPOSE 8080
