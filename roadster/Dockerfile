FROM python:3.13-alpine
RUN apk add --no-cache tzdata ca-certificates
WORKDIR /app
COPY app/ .
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
CMD ["python", "server.py"]
