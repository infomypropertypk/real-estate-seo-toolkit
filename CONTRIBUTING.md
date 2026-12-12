# Contributing

Thank you for helping improve the Real Estate SEO Toolkit. Corrections, clearer explanations,
new examples and tool improvements are all welcome.

## Ground rules

- Keep advice accurate and current. Link to primary sources (search engine documentation,
  sitemaps.org, schema.org) when you state how a search engine behaves.
- Do not promise rankings, traffic or guaranteed indexing.
- Write in plain, natural English. Avoid marketing language and emojis.
- Use `example.com` and placeholder phone numbers in examples. Do not add real personal data.

## Structured data

- Use only real schema.org types and properties, and only on types where schema.org defines
  them. Check each one at https://schema.org/.
- If you add a new type or property, add it to the allow-lists in `tests/schema.test.js` and
  mention in your pull request how you checked it.
- Every file in `schema/` and every ```json block in `docs/` and `examples/` must be complete,
  valid JSON-LD with `"@context": "https://schema.org"`. Use ```text or ```js for partial
  snippets.
- Markup must describe content that is visible on the page.

## Code

- Node.js 20 or later, ES modules, and no runtime dependencies unless there is a strong reason.
- Add or update tests in `tests/` for every change. Tests use `node:test` and local fixtures;
  they must not call public websites.
- Run the full suite before opening a pull request:

```bash
npm test
```

## Pull requests

1. Fork the repository and create a branch.
2. Make your change with tests or documentation updates.
3. Run `npm test` and make sure it passes.
4. Open a pull request that explains what changed and why.

## Licensing of contributions

By contributing, you agree that code contributions are licensed under the MIT License and
documentation contributions under CC BY 4.0, as described in the [README](README.md#license).

## Reporting issues

Open an issue with the command you ran, the output, and (for tool bugs) a minimal HTML or XML
sample that reproduces the problem.
