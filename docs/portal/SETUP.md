# Setting up the booking form: what you do by hand

The "Book a free demo" form on `/contact` (docs/PLAN.md, Phase 8) needs four accounts' worth of setup that only you can do: Cloudflare Turnstile (the spam check), the portal's Supabase project (where requests are stored), Resend (the email to the academy), and Vercel (the settings and one firewall rule). Allow about 45 minutes.

**Until all of this is done, nothing breaks.** The form simply stays closed. `/contact` keeps its WhatsApp line or its "not open yet" line, and `npm run check:launch` lists it as a launch blocker.

**Keep secrets out of everything except the place they belong.** Three values below are secrets: the Turnstile *secret key*, the website's *submit secret*, and the Resend *API key*. Paste each straight from where it is shown into Vercel. Never put one in a file, a chat, an email, a screenshot or a commit. If one ever leaks, make a new one (see "Changing a secret" at the end).

---

## 1. Cloudflare Turnstile: the invisible spam check

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) (a free account is enough; you don't need to move the domain to Cloudflare).
2. In the left menu, open **Turnstile**, then click **Add widget**.
3. Fill in:
   - **Widget name:** `Magical Minds website`
   - **Hostname management → Add hostnames:** the website's production domain only, e.g. `yourdomain.in` and `www.yourdomain.in` (both, if both open the site). Don't add `vercel.app` or `localhost`: previews and your laptop use Cloudflare's test keys instead.
   - **Widget mode:** **Invisible**.
   - **Pre-clearance:** No.
4. Click **Create**. Cloudflare shows a **Site key** (starts with `0x`) and a **Secret key**.
5. Keep that page open: the site key goes to `TURNSTILE_SITE_KEY` and the secret key to `TURNSTILE_SECRET_KEY` in step 5. You can see both again later under Turnstile → the widget → **Settings**.

> The site checks that each token was made for this form (`book_demo`) on the hostname the request came to. A Production deployment on a hostname you didn't add here fails the check, so add every production hostname.

---

## 2. The website's submit secret (on your own computer)

The portal's database accepts requests only from the website. The website proves it with a secret that only Vercel knows; the database keeps only a fingerprint of it (a SHA-256 hash), so even someone who can read the database can't use it.

Open a terminal and run these lines **one at a time**:

```bash
SECRET="$(openssl rand -base64 32)"
```

```bash
printf '%s' "$SECRET" | sha256sum
```

(On a Mac, use `printf '%s' "$SECRET" | shasum -a 256` instead.) It prints 64 letters and digits, then a `-`. **That is the hash.** Copy the 64 characters, without the `-`, for step 3.

```bash
printf '%s\n' "$SECRET"
```

**That is the secret** (44 characters, may contain `+`, `/` and `=`). Copy it for step 5 (`DEMO_SUBMIT_SECRET`). Then close the terminal, or run `unset SECRET`.

Do steps 3 and 5 with the same pair. If you lose the secret before it is in Vercel, just make a new pair.

---

## 3. Supabase: the table and the function, in the portal's project

1. Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and open the **portal's** project (the one `abacus-portal` uses).
2. Open **SQL Editor** (left menu) → **New query**.
3. **Store the hash in Vault.** Paste this line, replace `<the-64-character-hash>` with the hash from step 2 (keep the quotes), and click **Run**:

   ```sql
   select vault.create_secret('<the-64-character-hash>', 'demo_submit_secret_sha256',
     'SHA-256 (hex) of the website''s DEMO_SUBMIT_SECRET, checked by submit_demo_request');
   ```

   Then clear the editor (the hash is not a secret, but there is no need to keep it in the query history).
4. **Run the file.** Copy the whole of [`docs/portal/demo-requests.sql`](demo-requests.sql) into a new query and click **Run**. "Success. No rows returned" is right. (In the portal repo, also save it as `supabase/migrations/<timestamp>_demo_requests.sql`, like the portal's other files.)
5. **Check it.** At the end of the SQL file is a "Checks to run after this file" block. Run at least these two:
   - the `has_function_privilege` line: expect `true`, `false`, `false`;
   - the "wrong secret" line: expect `ERROR: not allowed` (code 42501), and no new row.
6. **Copy two values for step 5:**
   - **Project URL:** Settings → General shows the project reference; the URL is `https://<project-ref>.supabase.co` (no slash at the end). → `SUPABASE_URL`
   - **Publishable key:** Settings → **API Keys** → the key that starts with `sb_publishable_`. → `SUPABASE_PUBLISHABLE_KEY`

   **Never** copy the key that starts with `sb_secret_`: it can read every student's data. The website refuses to start with it.
7. Also confirm the project's **region** (Settings → General) for the privacy notice's reviewer.

**The portal page.** The end of the SQL file describes the "Demo requests" admin page (`/admin/demo-requests`: list, mark contacted, close, delete). That's portal work. Until it exists, you can read requests in Supabase under **Table Editor → demo_requests**.

---

## 4. Resend: the email to the academy

Each new request sends one short email to the academy: the parent's first name, the child's age band, the best time, and a link to the portal page. It **never** includes the phone number (D38).

1. Sign up at [resend.com](https://resend.com) **with the address that should receive the emails** (the academy's).
2. Open **API Keys** → **Create API Key**:
   - **Name:** `Magical Minds website`
   - **Permission:** **Sending access**
   - **Domain:** All domains
3. Click **Add**. The key (starts with `re_`) is shown **once**: copy it straight into Vercel in step 5 (`RESEND_API_KEY`).
4. **The sender, for now:** until you add your own domain, Resend can only send from `onboarding@resend.dev`, and only to the address you signed up with. That's fine here, because that address is the recipient. So:
   - `DEMO_NOTIFY_TO` = the address you signed up with;
   - `DEMO_NOTIFY_FROM` = `Magical Minds <onboarding@resend.dev>`.
5. **Later, when the domain exists:** Resend → **Domains** → **Add Domain** → add the DNS records it lists (SPF and DKIM) at your domain's DNS provider → wait for **Verified** → change `DEMO_NOTIFY_FROM` to e.g. `Magical Minds <demo@yourdomain>` and redeploy.

---

## 5. Vercel: the settings

In [vercel.com](https://vercel.com), open the website's project → **Settings** → **Environment Variables**. For each row below: click **Add New** (or **Add Environment Variable**), type the **Key**, paste the **Value**, tick only the environments named, switch **Sensitive** on where the table says so, and click **Save**.

*Sensitive* means nobody can read the value again in the dashboard, you included (you can only replace it). Vercel offers it for Production and Preview, not Development.

### Production

| Key | Value | Sensitive |
|---|---|---|
| `TURNSTILE_SITE_KEY` | The site key from step 1 (`0x…`) | No (it's in the page anyway) |
| `TURNSTILE_SECRET_KEY` | The secret key from step 1 | **Yes** |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` from step 3 | No |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` from step 3 | No |
| `DEMO_SUBMIT_SECRET` | The secret from step 2 | **Yes** |
| `RESEND_API_KEY` | `re_…` from step 4 | **Yes** |
| `DEMO_NOTIFY_TO` | The academy's address from step 4 | No (switch it on if you'd rather hide it) |
| `DEMO_NOTIFY_FROM` | `Magical Minds <onboarding@resend.dev>` for now | No |

Production refuses to build with a missing, partial or test value: the build log then lists every problem and points to this file.

### Preview

| Key | Value | Sensitive |
|---|---|---|
| `TURNSTILE_SITE_KEY` | `1x00000000000000000000BB` (Cloudflare's always-pass invisible test key) | No |
| `TURNSTILE_SECRET_KEY` | `1x0000000000000000000000000000000AA` (Cloudflare's always-pass test secret) | No (it's public) |

Leave the other six **unset for Preview**. A preview then runs the form as a *dry run* (D42): it checks everything, stores nothing, sends nothing, and says "Preview: nothing was sent".

**A preview shows the form only while `/privacy` shows there.** Until the privacy notice is published, that means also setting `PLACEHOLDER_CONTENT` = `show` for **Preview** (not Production). It shows every unpublished section with its PLACEHOLDER badge, which is what previews are for.

### Development

Nothing. Your laptop reads `.env.local` (copy the Turnstile test keys from `.env.example`). A local run keeps requests in `.next/demo-requests.local.jsonl` and emails in `.next/demo-outbox.local.jsonl`, and calls nothing.

### Then redeploy

New values apply only to new deployments: **Deployments** → the latest Production deployment → **⋯** → **Redeploy**. The form opens on Production only when `/privacy` is also published (docs/PLAN.md, D32): until then `/contact` keeps its slot, by design.

The same with the command line, if you prefer: `npx vercel env add TURNSTILE_SECRET_KEY production --sensitive`, and so on for each row. It asks for the value, so the value never lands in your shell history.

---

## 6. Vercel: the firewall rule (rate limit)

One rule stops a single address from sending many requests (D40). The database's own limits (one request per phone per 24 hours, 30 an hour in all, 5 an hour of those sent without JavaScript) stay in place either way.

The rule covers **every POST, on any path**, not only `/contact`: the form's action can be posted to any page's address, and the site has nothing else that takes a POST, so a visitor never meets the limit by browsing.

1. The project → **Firewall** → **Configure** (or **Edit Rules**) → **+ New Rule**.
2. **Name:** `Booking form rate limit`.
3. **If:** `Method` **equals** `POST` (no other condition).
4. **Then:** **Rate Limit**: **Fixed window**, **600 seconds**, **10 requests**, keyed by **IP Address**. When it's exceeded: **Deny** (Vercel answers 429).
5. **Save**, then **Review Changes** → **Publish**.

If your plan doesn't offer rate limiting, skip this and note it for Phase 10 (D46, the Vercel plan decision).

---

## 7. Check it works

These need the form on the page (Phase 8c). Do them on a preview first, then once on Production at launch.

Before the first preview with the form, set the two **Preview** values in step 5 (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, Cloudflare's test pair) and `PLACEHOLDER_CONTENT` = `show` for Preview, leave the other six unset for Preview, then push. Without them the preview shows 7c's closed slot instead of the form.

1. **A preview, with JavaScript (the dry run).** Open the preview's `/contact#book-demo` with DevTools open (Console and Network tabs).
   - Before you click into the form, the Network tab shows nothing from `challenges.cloudflare.com`; the first click or Tab into it loads `api.js` from there.
   - Fill in the form with test details and send it. Expect "Thank you, …!" and "Preview: nothing was sent". Nothing appears in Supabase, and no email arrives.
   - The Console shows no "Content Security Policy" error, before or after sending.
2. **A preview, without JavaScript.** This proves the form works on Vercel for a parent whose browser doesn't run scripts (proved locally in 8b and 8c; Vercel's handling of it is the one thing a laptop can't show). In Chrome, open DevTools → press `Ctrl+Shift+P` (`Cmd+Shift+P` on a Mac) → type **Disable JavaScript** → Enter → reload `/contact` → fill in and send.
   - Expect the same thank-you, with "Preview: nothing was sent", still on `/contact` (the address bar shows `/contact`, not an error page and not `/_next/…`).
   - In the Network tab, click the `contact` request whose method is `POST`: its status is `200`, its `Content-Type` is `text/html`, and its `Cache-Control` holds `no-store`. That last one matters: a parent's answer must never be cached by Vercel or the browser. Then open `/contact` again from the address bar (not Reload, which offers to send the form again): it shows the empty form, not the thank-you.
   - Also send it once with a wrong phone (`12345`): the page comes back with the box at the top saying what to fix, your typed values still in place.
   - Then turn JavaScript back on the same way (**Enable JavaScript**).
3. **The real path, before launch (optional but recommended).** A preview uses Cloudflare's test keys, which pass everyone, so a preview wired to the real database would take a request from anyone who has its address. Do this only while the project's **Deployment Protection** is on (Settings → Deployment Protection → Vercel Authentication, the default: only people signed in to your Vercel team can open a preview), and keep it short:
   - On Vercel, add the six Production-only values also for **Preview**, scoped to one branch (Vercel lets you pick a branch for Preview values), push that branch, and send the form on its preview with your own number:
     - one row appears in `demo_requests` (with `verified` true; false if you sent it without JavaScript);
     - one email arrives, with no phone number in it;
     - sending again with the same number within a day adds no row and no email.
   - Straight after: delete those Preview values, delete the test row (Table Editor → `demo_requests`), and redeploy the branch or delete it.
4. **The headers** are still right on the deployment: `npm run check:headers -- <the deployment's URL> --target=preview` for a preview, `--target=production` for Production. A protected preview needs the bypass secret first: docs/PLAN.md, "8a as built", "Checking a deployment".
5. **At launch:** `npm run check:launch` passes only when `/contact` shows the form, the privacy notice and terms are published (not drafts), and a direct contact channel is listed.

---

## Changing a secret

- **Turnstile secret key:** Cloudflare → Turnstile → the widget → **Rotate secret key**. Paste the new one over `TURNSTILE_SECRET_KEY` (Production), then redeploy.
- **The submit secret:** make a new pair (step 2), update Vault with the `vault.update_secret` line in the SQL file's by-hand section, paste the new secret over `DEMO_SUBMIT_SECRET`, then redeploy. Requests sent between the two steps fail and ask the parent to try again.
- **Resend API key:** create a new key, paste it over `RESEND_API_KEY`, redeploy, then delete the old key in Resend.

## Every setting, in one list

| Key | Secret? | Production | Preview | Where it's read |
|---|---|---|---|---|
| `TURNSTILE_SITE_KEY` | No (public by design) | Real (`0x…`) | Test key | Rendered into `/contact` |
| `TURNSTILE_SECRET_KEY` | **Yes**, Sensitive | Real | Test secret | The server's check with Cloudflare |
| `SUPABASE_URL` | No (server-only) | Set | Unset | The server's call to `submit_demo_request` |
| `SUPABASE_PUBLISHABLE_KEY` | No (server-only) | Set | Unset | Same call (`apikey` header) |
| `DEMO_SUBMIT_SECRET` | **Yes**, Sensitive | Set | Unset | Same call; Vault keeps its hash |
| `RESEND_API_KEY` | **Yes**, Sensitive | Set | Unset | The email |
| `DEMO_NOTIFY_TO` | No (server-only; personal) | Set | Unset | The email's recipient |
| `DEMO_NOTIFY_FROM` | No (server-only) | Set | Unset | The email's sender |
| `PLACEHOLDER_CONTENT` | No | **Never** | `show` until `/privacy` is published | Shows unpublished content |

None of them is `NEXT_PUBLIC_`, and `npm run check:secrets` proves on every gate that none of the secret ones reaches a file the browser downloads.
