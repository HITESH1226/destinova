#!/usr/bin/env bash
set -o errexit

if command -v npm >/dev/null 2>&1 && [ -f "../frontend/package.json" ]; then
  npm --prefix ../frontend ci
  npm --prefix ../frontend run build
fi

pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate
