# typedoc-plugin-no-secrets

A [TypeDoc](https://typedoc.org) plugin that stops API keys, tokens and private keys from being published in your docs.

TypeDoc shows the value of every exported constant and default parameter, plus your comments, examples and readme. A key in any of those ends up on a public page and in its search index. With this plugin, TypeDoc stops before it writes anything and tells you where the key is:

```
[error] GitHub token in Client.connect.token (client.ts:14): ghp_********
[error] Secret in signingKey (auth.ts:3) and 2 other places: ********
[error] Slack token in the readme: xoxb-********
[error] Your docs would have shown these. Take them out of the code, and revoke them if the code was ever shared.
```

The key itself is never printed, so it doesn't end up in your CI log either.

## Use

```sh
npm install --save-dev typedoc-plugin-no-secrets
```

```json
{
  "plugin": ["typedoc-plugin-no-secrets"]
}
```

It works with TypeDoc 0.27 and 0.28, with every theme, and with JSON output, documents and packages.

## Options

| Option | Default | |
| --- | --- | --- |
| `secretsFound` | `"stop"` | `"mask"` publishes the docs with `********` in place of each secret, and warns. |
| `secretsAllowed` | `[]` | Texts that look like a secret and are not, such as a Google Maps key that is meant to be public. |

## What it finds

- Keys and tokens of AWS, GitHub, GitLab, npm, PyPI, RubyGems, Docker Hub, Google, OpenAI, Anthropic, Hugging Face, Groq, xAI, Perplexity, Replicate, Stripe, Square, Shopify, Slack, Discord, Telegram, Twilio, SendGrid, Mailgun, Mailchimp, DigitalOcean, Databricks, Supabase, Airtable, Notion, Linear, Figma, Atlassian, Grafana, Sentry and New Relic, and other keys that start with `sk-`
- Private keys, JSON Web Tokens that still work, bearer tokens and passwords in URLs
- Values that look random and sit under a name like `apiKey`, `clientSecret` or `DB_PASSWORD`

It looks at names, values, types, comments, examples, included code, documents, the readme and the files they link to. Placeholders such as `sk-...`, `your-api-key` and `AKIAIOSFODNN7EXAMPLE` are left alone. On 41,653 readmes and type definitions of public npm packages it objected to four: two private keys, a token and a password written into examples.

## What it doesn't do

- It only looks at what TypeDoc publishes. A key in code that isn't documented stays unseen, so use a scanner such as [gitleaks](https://github.com/gitleaks/gitleaks) on your repository too.
- It doesn't recognise a password that is an ordinary word.

Made by [Nodecode](https://nodecode.ai). MIT license.
