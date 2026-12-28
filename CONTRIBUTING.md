# Contributing to Trajectories

Thank you for your interest in contributing to **Trajectories**!

## Development Setup

Trajectories uses **zero external runtime dependencies** and runs on standard Python 3.8+.

1. Clone the repository:
   ```bash
   git clone https://github.com/jeromemassot/Synthetic-People-Trajectories.git
   cd Synthetic-People-Trajectories
   ```

2. Start the local development server:
   ```bash
   python backend/server.py
   ```
   Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in your browser.

## Running Tests

Run the full unit and integration test suite using `unittest` (no extra packages required) or `pytest`:

```bash
python -m unittest discover -s backend/tests -v
```

All 49 tests must pass before submitting a pull request. CI automatically runs this suite on Python 3.8 and 3.12 via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Code Guidelines

- **Zero runtime dependencies**: Keep `backend/` strictly on the Python Standard Library unless there is a compelling, discussed reason otherwise.
- **No hardcoded local paths or secrets**: Use `Path(__file__).resolve()` for relative paths, and never commit personal credentials, tokens, or large generated datasets.
- **Keep docs in sync**: If you change algorithms, data generation behavior, or endpoints, update [`README.md`](README.md) or the relevant document in [`documentation/`](documentation/).
- **Small, focused PRs**: Keep pull requests scoped to a single fix or feature, with tests covering new behavior or bug fixes.

## Pull Request Process

1. Fork the repository and create a feature or fix branch from `main`.
2. Make your changes and verify all tests pass locally.
3. Use clear, topic-focused commit messages (e.g., `fix(resolution): ...`, `feat(generator): ...`, `docs: ...`).
4. Open a pull request against `main` describing the motivation, changes, and test verification.

## License

By contributing, you agree that your contributions will be licensed under the [Apache License 2.0](LICENSE).
