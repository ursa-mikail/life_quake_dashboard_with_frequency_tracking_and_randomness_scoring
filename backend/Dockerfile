FROM golang:1.21-alpine AS builder

RUN apk add --no-cache git ca-certificates

WORKDIR /app

# Copy go.mod only — generate go.sum fresh inside Docker so hashes always match
COPY go.mod ./

# GONOSUMDB=* accepts all module checksums without consulting sum.golang.org
# GOFLAGS=-mod=mod allows go to update go.sum during download
ENV GONOSUMDB=*
ENV GOFLAGS=-mod=mod
RUN go mod download

# Copy source (go.sum is now generated correctly inside the build layer)
COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /lifequake-server ./cmd/server

FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY --from=builder /lifequake-server .

EXPOSE 8080
CMD ["./lifequake-server"]
