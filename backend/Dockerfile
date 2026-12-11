# Multi-stage Dockerfile for Cashflow Go Backend (Cloud Run / Railway)
FROM golang:1.23-alpine AS builder

WORKDIR /app

# Allow Go toolchain auto-upgrade to match go.mod (go 1.26.0)
ENV GOTOOLCHAIN=auto
ENV CGO_ENABLED=0

RUN apk add --no-cache ca-certificates git

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN go build -trimpath -ldflags="-s -w" -o /server ./cmd/server

FROM alpine:latest AS runtime

RUN apk add --no-cache ca-certificates tzdata

WORKDIR /app
COPY --from=builder /server /app/server

ENV PORT=8080
# Provide DATABASE_URL, CORS_ALLOWED_ORIGIN, FIREBASE_PROJECT_ID, FIREBASE_CREDENTIALS_JSON, GEMINI_API_KEY at runtime
ENV DATABASE_URL=""

EXPOSE 8080

CMD ["/app/server"]
