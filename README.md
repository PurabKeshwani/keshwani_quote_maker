# Keshwani Computers Quote Maker

Open **Open Quote Maker.cmd** on Windows. Keep the server window running while using the app. The production site runs at [127.0.0.1 on port 4174](http://127.0.0.1:4174). Chrome and Edge can install the app from the address bar. Use the same address each time because each origin has a separate local cache.

## First use

1. Choose **Sign in to sync → Create account**. Confirm the email, return to the app and sign in with the same password. If the confirmation link opens a different address, return to the app after confirming.
2. Wait for **Synced** before removing the app or clearing browser data. Use the same account on the next installation. Each account has its own workspace. A new cloud workspace imports the current device's local work. Existing accounts open their own cloud data. Export unsynced guest work before switching to an existing account.
3. Set the shop phone, address, logo, terms and default charges in **Shop settings**. New quotes take the default charges. Saved quotations keep the settings they had when saved.
4. Review the original prices and sheet notes before issuing quotes. The 78 builds and parts catalogue came from the supplied HTML. The default build is Core i5 12th Gen. No Google Sheets connection is required. Old browser data under `kc_quote_desk_v1` imports once on the same origin. Browsers isolate file URLs and other domains. The original standalone HTML is retained.

## Counter workflow

- **Ctrl K** finds a build. Use arrows and Enter. Switch builds before saving to compare configurations while keeping customer details. Undo restores the previous configuration.
- **F3** selects customer name. **Alt R** goes to the first rate. Type to replace the selected value. Use **F2** to edit within it. Arrows, Tab and Enter move between cells. Paste spreadsheet columns in the order **Part description, Qty, Rate**. A quantity of 0 excludes the line from totals and printing.
- **F4** finds a catalogue part. **Ctrl Enter** inserts a row. **Ctrl Delete** removes it. **Ctrl Z** and **Ctrl Y** undo and redo. **F1** lists shortcuts. If a browser reserves a key, use the labelled control or install the app.
- **Ctrl S** saves to History. **Ctrl P** saves before opening Print, even if the print dialog is later cancelled. **Alt P** opens the A4 preview, Copy text and WhatsApp. Choose Save as PDF in the print dialog for a PDF. Turn off browser headers and footers.
- **Ctrl Shift S** saves a personal configuration. Choose **Update my copy** to override a template in your workspace. Saving a customer quote leaves the template unchanged. **Alt N** creates a fresh quote. Use Duplicate on a saved quote for a new number.
- Offline edits queue in IndexedDB. Use one active editor per account. If another device changed the same workspace, the cloud control lets you download your edits before loading the current version. For selective recovery, compare the backup before re-entering changes. Settings → Import merges builds and history by ID and number and replaces the draft, settings and favourites. JSON backups contain customer details, so store them privately.

## Shop catalogue

Open [Manage](http://127.0.0.1:4174/manage) and enter the visible four-digit PIN. The server checks it and opens a two-hour session. Save changes before locking. The manager requires a connection. Quote Maker caches the shared catalogue after the first online visit, then checks for updates when the window regains focus or reconnects.

- **Builds** lets you edit, duplicate or remove shop builds. Choose **Copy to shop** on a personal build to share a separate copy. **Ctrl K** searches, **Alt N** creates an entry, **F4** finds a part, **Ctrl Enter** adds a row and **Ctrl S** saves.
- **AI icon** uses the build name, category and active part descriptions. Groq chooses equipment, finish and accent. The browser draws the SVG from validated shapes. Open **Icon** to adjust the design or download it with **Save SVG**. Editing a name resets the illustration to a local preview. Run **AI icon** again for the new name. Saved designs load with the build without further AI calls.
- **Paste Excel** accepts one build at a time up to 4,500 characters. Include a title and column headings where possible. Press **Ctrl Enter** to generate a draft and icon. Check descriptions, quantities, unit rates and the total against the pasted rows before saving. Only paste information you want sent to Groq. To skip AI, paste tab-separated description, quantity and rate cells directly into a description field.
- **Inventory** includes a **Missing prices** filter. The initial catalogue has 78 builds, 759 inventory entries and 25 categories. The 36 unpriced entries include CCTV accessories. Set their rates before quoting. Matching description and price link a build row to inventory when saved. Changing the linked price updates shop builds. Existing customer quotes retain their rates. Stock is optional and changes manually.
- **Categories** manages build and inventory groups. Move existing entries before deleting a category. The shared catalogue exposes names, prices, build contents, illustrations and categories to Quote Maker without sign-in. Stock and internal inventory notes require manager access. Personal work in guest mode stays on that device.

## Development

Use Node 24 and npm. Run `npm ci`, `npm run dev` for development, or `npm run build` followed by `npm start` for the production site. Rebuild after source changes. The installable, offline build is in `dist`. Serve that directory at the root of an HTTPS origin for hosted use and add that origin in Supabase Auth redirect settings. The dev server and preview have separate storage.

The Supabase URL and publishable key default to the supplied project. For another project, copy .env.example to .env.local and apply the SQL in supabase/migrations. Enable email/password login. The browser uses the publishable key only. Owner-based row policies isolate history and editable workspace data. The kc_commit function writes the workspace and changed quotes in one transaction, conditional on the previous revision.

For a new Supabase project, link the CLI and run `npx supabase db push`. The migrations include the initial catalogue and reviewed icon designs. The app reads the live database and its local cache. The original `src/data.json` is only seed and test input. Set `KC_MANAGER_PIN` and `KC_GROQ_KEY` in Supabase Edge Function secrets. Never put those secrets in browser environment variables. Run `npx supabase functions deploy kc-manager`. The function checks its own PIN and expiring session tokens with gateway JWT verification disabled in `supabase/config.toml`. A short shared PIN offers limited protection. Use account-based manager authorization before opening access to a wider audience.

The function uses Groq `openai/gpt-oss-20b` with JSON output. All manager AI actions share an application limit of two requests per minute and 35 per day. Provider limits also apply. Manual editing remains available.

Run `npm test` for catalogue and quotation tests. For browser tests, install Chromium with `npx playwright install chromium`, start the production preview, then run `npm run test:browser`. CHROME_PATH can point to an existing executable. TEST_EMAIL and TEST_PASSWORD enable a live restore check. Only use a disposable new account because the test writes fixture data. tests/rls.sql exercises authorization in a rolled-back transaction with an administrator connection.

For manager checks, supply `MANAGER_PIN` in the test environment and run `node tests/manage.mjs`. Opt in to two live Groq calls with `TEST_AI=1`. The separate `node --env-file=.env tests/live-manager.mjs` check creates temporary records in the configured project, checks visibility and linked prices, then removes the records.

## Design notes

Framed sheet (seed 1070036643) uses IBM Plex Sans, a pale green frame, a K mark and small PC illustrations to make the build list easy to scan. The main question is how much this configuration costs. The selected build price, editable lines and running total share one calculation. History answers which quotation to reopen. Preview shows what the customer receives. The narrow-screen view asks the user to switch to desktop. The only shadow is on an open dialog.
