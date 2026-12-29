# The public office, for a host such as Terminum: docker build -t open-plan . && docker run -p 8080:8080 open-plan
# Settings such as SITE_URL are read when it starts; site/serve.mjs lists them.
# The page and its small server go in, and the program packed for people to install (open-plan.tgz). Nothing here ever runs that program:
# it is for your own computer. It is handed out only with SITE_DOWNLOAD=yes.
# The base image is named by its contents, so it can't change unnoticed. For a newer one: docker buildx imagetools inspect node:24-alpine
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS made
WORKDIR /app
COPY package.json README.md LICENSE office.mjs ./
COPY bin bin
COPY office office
COPY web web
COPY site site
RUN node site/build.mjs /app/dist

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
ENV NODE_ENV=production
COPY site/serve.mjs ./
COPY --from=made /app/dist dist
USER node
EXPOSE 8080
CMD ["node", "serve.mjs", "dist"]
