# fauxfetus

An experimental music collective website created in service of a small, incestuous group of young artists located in the Northwestern suburbs of Philadelphia in the early 2000s.

This project has seen many iterations. It's current form is a static site generated entirely from MP3 metadata and served by Sveltekit.

[https://fauxfetus.net]

## Packages

- The [generator](./packages/data-generator/) package generates the site data from the MP3 files

## Development

### Server

The development server runs with

```
pnpm dev
```

Or you can build, and run a preview server with

```
pnpm preview
```

### Data generation

If you change any audio, ensure you regenerate the data files with

```
pnpm data:generate
```

### Code guardrails

Run code checks with

```
pnpm check
```

And lint with

```
pnpm lint
```

Format the entire codebase with

```
pnpm format
```

## Deployment

### Test in production

Push everything to the server: quality checks, a data freshness gate (skips the
ffmpeg validation sweep when audio is unchanged), build, and sync — no git state
is touched.

```
pnpm deploy
```

### Release new version

You'll need to update the `CHANGELOG.md` before running

```
pnpm release [patch|minor|major]
```
