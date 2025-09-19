# Publishing to npm

This guide explains how to publish the ToggleCraft JavaScript SDK to npm.

## Prerequisites

1. **npm account**: You need an npm account with access to the `@togglecraft` organization
2. **Authentication**: Login to npm:
   ```bash
   npm login --scope=@togglecraft
   ```

## Publishing Process

### 1. Pre-publish Checklist

- [ ] All tests pass: `npm test`
- [ ] No linting errors: `npm run lint`
- [ ] README is up to date
- [ ] CHANGELOG is updated (if applicable)
- [ ] Version number is appropriate

### 2. Version Bump

Choose the appropriate version bump:

```bash
# Patch release (0.1.0 -> 0.1.1)
npm version patch

# Minor release (0.1.0 -> 0.2.0)
npm version minor

# Major release (0.1.0 -> 1.0.0)
npm version major

# Specific version
npm version 1.0.0

# Pre-release versions
npm version prerelease --preid=beta
# Results in: 0.1.0-beta.0
```

### 3. Publish to npm

```bash
# Publish with public access (required for scoped packages)
npm publish --access public

# Dry run (see what would be published without actually publishing)
npm publish --dry-run
```

### 4. Verify Publication

1. Check npm registry:
   ```bash
   npm view @togglecraft/js-sdk
   ```

2. Test installation in a new project:
   ```bash
   npm install @togglecraft/js-sdk
   ```

## Version Tags

You can publish different versions with tags:

```bash
# Publish as 'latest' (default)
npm publish --access public

# Publish as 'beta'
npm publish --tag beta --access public

# Publish as 'next'
npm publish --tag next --access public
```

Users can then install specific tags:
```bash
npm install @togglecraft/js-sdk@beta
```

## What Gets Published

The `.npmignore` file controls what gets published. The package includes:
- `src/` - All source files
- `README.md` - Documentation
- `LICENSE` - License file
- `package.json` - Package metadata

Excluded files:
- `tests/` - Test files
- `examples/` - Example code
- `.github/` - GitHub workflows
- Development config files
- `node_modules/`
- `package-lock.json`

## Automated Hooks

The `package.json` includes these automated hooks:

- **prepublishOnly**: Runs before publish to ensure tests pass and code is linted
- **version**: Runs after version bump to fix linting and stage changes
- **postversion**: Pushes commits and tags to git

## First-time Setup

If this is the first time publishing:

1. Ensure you have access to the `@togglecraft` organization on npm
2. Set up 2FA if required by the organization
3. Run `npm login --scope=@togglecraft`
4. Consider doing a dry run first: `npm publish --dry-run`

## Troubleshooting

### "402 Payment Required"
- Ensure you're using `--access public` for scoped packages

### "403 Forbidden"
- Check you're logged in: `npm whoami`
- Verify organization access: `npm team ls @togglecraft`

### "E404 Not Found"
- The organization might not exist or you don't have access
- Contact the organization owner for access

## Unpublishing

⚠️ **Use with extreme caution!**

```bash
# Unpublish a specific version (within 72 hours)
npm unpublish @togglecraft/js-sdk@0.1.0

# Deprecate instead of unpublish (recommended)
npm deprecate @togglecraft/js-sdk@0.1.0 "Use version 0.2.0 instead"
```