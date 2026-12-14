FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# System deps (Pillow + WeasyPrint)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libjpeg62-turbo-dev \
    zlib1g-dev \
    libffi-dev \
    shared-mime-info \
    fonts-liberation \
    texlive-xetex \
    texlive-latex-extra \
    texlive-fonts-recommended \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

COPY . /app/

# Default bind port (override with APP_PORT). Backend defaults to 3000; the
# frontend is the public component and defaults to 8000.
ENV APP_HOST=0.0.0.0 \
    APP_PORT=3000 \
    DJANGO_SETTINGS_MODULE=portfolio.settings.prod

CMD ["sh", "-lc", "set -e; python manage.py migrate; python manage.py collectstatic --noinput; (python manage.py warm_cv || true) & if [ \"${RUN_SCHEDULER:-1}\" != 0 ]; then python manage.py run_scheduler & fi; exec gunicorn portfolio.wsgi:application --bind ${APP_HOST}:${APP_PORT}"]
