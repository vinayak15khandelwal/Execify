FROM node:22-bookworm-slim
RUN groupadd -r sandbox && useradd -r -g sandbox sandbox
COPY run.sh /run.sh
USER sandbox
WORKDIR /tmp
CMD ["sh", "/run.sh", "javascript"]
