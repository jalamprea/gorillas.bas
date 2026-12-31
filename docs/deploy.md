# Deploy to Cloudflare Workers

Every push to `main` that passes the checks is published as static files. It is off until these steps are done once.

1. In Cloudflare, create an API token with the **Edit Cloudflare Workers** template.
2. In GitHub, open **Settings → Secrets and variables → Actions** and add:

   | Type     | Name                    | Value                      |
   | -------- | ----------------------- | -------------------------- |
   | Secret   | `CLOUDFLARE_API_TOKEN`  | The token from step 1      |
   | Secret   | `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID |
   | Variable | `CLOUDFLARE_DEPLOY`     | `true`                     |

3. Push to `main`, or run the last CI workflow again. The log of the `deploy` job shows the public URL.

To publish from your computer instead: `npm run build && npx wrangler@4 deploy`.

The configuration lives in `wrangler.jsonc`. There is no server code yet, and static requests are free.
