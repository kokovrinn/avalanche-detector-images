PYTHON ?= .venv/bin/python
UV ?= uv
NPM ?= npm

.PHONY: install data train evaluate export artifacts examples web-install web-dev web-build test web-test check clean

install:
	$(UV) venv --python 3.12 .venv
	$(UV) pip install --python $(PYTHON) -e ".[train,dev]"

data:
	$(PYTHON) scripts/download_data.py

train:
	$(PYTHON) scripts/train.py

evaluate:
	$(PYTHON) scripts/evaluate.py

export:
	$(PYTHON) scripts/export_onnx.py

artifacts:
	$(PYTHON) scripts/build_artifacts.py

examples:
	$(PYTHON) scripts/extract_examples.py

brand:
	$(PYTHON) scripts/generate_brand_assets.py

map:
	$(PYTHON) scripts/generate_world_map.py

web-install:
	cd web && $(NPM) install

web-dev:
	cd web && $(NPM) run dev

web-build:
	cd web && $(NPM) run build

test:
	$(PYTHON) -m pytest

web-test:
	cd web && $(NPM) test

check: test web-test

clean:
	rm -rf .pytest_cache .ruff_cache web/dist web/test-results
