# Session 5 · Block 01 · Trace a click from the dashboard to n8n and back

**Live:** https://abrilmesa-fashion-returns.vercel.app/agents/ (Test connection button)

## Flow
1. **Browser:** the button POSTs `{project}` to this app's server route `api/fashion-n8n.js`.
2. **Server route:** creates a unique `request_id`. It reads the webhook URL and the header secret from Vercel server env vars (`N8N_HELLO_URL`, `N8N_HELLO_SECRET`), then POSTs `{project, request_id, sent_at}` with header `X-Fashion-Key`. The browser never sees the URL or the secret.
3. **n8n workflow** ([`n8n/hello-world.workflow.json`](../../n8n/hello-world.workflow.json), no credentials inside):
   - **Webhook** (POST, Header Auth, respond via node);
   - **Basic LLM Chain** with prompt *"Greet the project by its supplied name in one short sentence."*, using the Groq Chat Model `openai/gpt-oss-20b` (same provider as week 4);
   - **Respond to Webhook** returns `{message, project, request_id}`.
4. **Back on the page:** the route checks that `message` exists and shows the greeting, the `request_id`, and whether n8n echoed the same ID. Clear errors are shown for a wrong secret (401/403), an unpublished workflow (404), a timeout, or a missing field.

## Checks
- Manual test URL: greeting returned.
- Production URL with the secret: 200. Without the header: **403**.
- Deployed button, two different names, two separate executions:

| Click | Greeting | request_id | n8n execution |
|---|---|---|---|
| Fashion Returns | Welcome to Fashion Returns! | `56493ae1-…05c3` | #7 · 18:16:06 |
| Spring Returns Audit | Welcome to Spring Returns Audit! | `3f08fe73-c020-471f-84f9-aa9b0b3ec604` | #8 · 18:16:07 |

**Matching value:** the `request_id` shown under the greeting in the app is the same one in `body.request_id` of execution #8.

## Screenshots
1. `01-app-greeting.png`: deployed app, greeting and request_id for both clicks.
2. `02-n8n-execution-8.png`: execution #8, webhook body (project + request_id) as input and the LLM output text. Headers are collapsed and the webhook URL is hidden.
3. `03-n8n-executions-list.png`: execution list, #8 succeeded at 18:16:07.
4. `04-n8n-respond-to-webhook.png`: execution #8, Respond to Webhook node. Final output sent back to the app: message "Welcome to Spring Returns Audit!", project and request_id 3f08fe73-c020-471f-84f9-aa9b0b3ec604.

No keys, secrets or webhook URLs in this repo or the screenshots.
