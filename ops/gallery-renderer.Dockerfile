# Build ONLY from a clean git archive and an independently verified exact Playwright 1.51.1 noble image digest.
ARG PLAYWRIGHT_BASE
FROM ${PLAYWRIGHT_BASE}
USER root
WORKDIR /app
COPY . /app
RUN git init -q && git add -f -A && npm ci --ignore-scripts --no-audit --no-fund && npm install --prefix /opt/cat-qa --no-audit --no-fund --ignore-scripts playwright@1.51.1 && chown -R 10001:10001 /app /opt/cat-qa
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
USER 10001:10001
ENTRYPOINT ["node","/app/cat-gallery-render-isolated.mjs"]
