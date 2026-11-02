FROM gcc:13
RUN groupadd -r sandbox && useradd -r -g sandbox sandbox
COPY run.sh /run.sh
USER sandbox
WORKDIR /tmp
CMD ["sh", "/run.sh", "cpp"]
