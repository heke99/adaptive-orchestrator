FROM python:3.12-slim
RUN pip install --no-cache-dir uv
WORKDIR /app
COPY services/optimizer/pyproject.toml services/optimizer/uv.lock* ./
RUN uv sync --frozen --no-dev
COPY services/optimizer/optimizer optimizer
EXPOSE 8100
CMD ["uv", "run", "uvicorn", "optimizer.main:app", "--host", "0.0.0.0", "--port", "8100"]
