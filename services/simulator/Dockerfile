FROM python:3.12-slim
RUN pip install --no-cache-dir uv
WORKDIR /app
COPY services/optimizer/pyproject.toml services/optimizer/uv.lock* ./
RUN uv sync --frozen --no-dev
COPY services/simulator/simulator simulator
EXPOSE 8200
CMD ["uv", "run", "uvicorn", "simulator.main:app", "--host", "0.0.0.0", "--port", "8200"]
