follow these coding guidelines:

- be thoughtful and careful about naming things so that the code is expressive and easy to read.
- favor short functions and methods with one purpose
- make code readable so that only very short comments are needed, and mostly comment the why
- avoid brittle tests that are tied to implementation specifics
- clean abstractions with clear seperation of concers, but dont abstract before its needed
- Never put secrets, keys or tokens in code, tests or commits. Read them from environment variables, and keep `.env` in `.gitignore`.
- Never log secrets or personal data.
- Never delete, skip or loosen a test to make it pass. Tell me instead.
- Never swallow errors. Handle an error where something can be done about it; otherwise let it surface with a message saying what failed and why.
- Validate input at the boundaries (API handlers, CLI arguments, file reads) and trust it inside.