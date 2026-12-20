FROM caddy:2.10-alpine

USER root
# Create a self-signed certificate at build time, so no private key is stored in Git.
RUN apk add --no-cache openssl \
  && addgroup -S caddy \
  && adduser -S -D -H -G caddy caddy \
  && mkdir -p /etc/caddy/certs \
  && openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout /etc/caddy/certs/selfsigned.key \
    -out /etc/caddy/certs/selfsigned.crt \
    -subj "/C=MA/O=L9aDar/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  && chmod 600 /etc/caddy/certs/selfsigned.key \
  && chmod 644 /etc/caddy/certs/selfsigned.crt \
  && chown -R caddy:caddy /etc/caddy/certs /config /data \
  && apk del openssl

COPY Caddyfile /etc/caddy/Caddyfile

RUN caddy validate --config /etc/caddy/Caddyfile

USER caddy
EXPOSE 8080 8443
