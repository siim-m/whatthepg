# Emscripten's own image builds the WebAssembly Postgres, and the GCC added here the native one.
FROM emscripten/emsdk:7.0.5@sha256:b65cf3fb6a6737d45401458342164e1e5a1f20b5917bc4dc6c445bae6a0f10c1
RUN apt-get update \
  && apt-get install -y --no-install-recommends bison flex perl gcc libc6-dev tzdata \
  && rm -rf /var/lib/apt/lists/*

# Postgres only starts as a user that has a name and owns the files, which belong to the host's user.
ARG WTPG_UID
RUN useradd --non-unique --uid "$WTPG_UID" postgres
ENV WTPG_UID=$WTPG_UID
