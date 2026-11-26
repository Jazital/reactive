# Reactive

Reactive is an open-source project that gives React web and React Native apps a WordPress-style extension ecosystem and admin dashboard. Teams can adopt it in an existing app one route, screen, or section at a time.

## Project documents

- [Product plan](docs/product.md) captures the original requirements, proposed release scope, and acceptance criteria.
- [Architecture](docs/architecture.md) covers host integration, content, dashboard, extension lifecycle, and recovery.
- [Roadmap and agent handoff](docs/handoff.md) records current status, candidate decisions, and the next implementation milestone.

## Run the Next.js example

Use Node.js 22 and npm. From the workspace root, run:

```sh
npm ci
npm test
npm run dev
```

Open http://localhost:3000 for the app and http://localhost:3000/reactive for the dashboard. Both use the same local server. The host's announcement fallback is visible by default. Restart with `REACTIVE_ENABLED=1` to render a validated host announcement through Reactive. In PowerShell, set it with `$env:REACTIVE_ENABLED = '1'` before starting the server. Set `REACTIVE_BLOCK_TYPE` to `unknown.block` to exercise the fallback with Reactive enabled.

The example's About and Account routes are owned by the host. Account uses a fixture-only cookie gate. The [handoff](docs/handoff.md#implemented-managed-slot) documents the slot contract and the next milestone.

Reactive is licensed under [Apache-2.0](LICENSE).

## Try the local dashboard

Run `npm run dev` and open http://localhost:3000/reactive. Pages discovers the example's App Router files directly. To serve the production build locally, run `npm run build` followed by `npm start`.

For another existing Next.js App Router project with dependencies already installed, run:

```sh
npm run dev -- --project "/path/to/your/project"
```

Under **Extensions**, install **Route Summary**, then activate it. Return to **Pages** to see the summary. Deactivate the extension to remove the summary while keeping it installed. An inactive extension can be activated again or uninstalled. Uninstall keeps the extension files available for reinstall. Select **Delete** afterward to remove the listing and delete the stored files when no other project uses or retains them. Activation state is kept per project in the Reactive workspace under `.reactive/dashboard`.

The dashboard is a local prototype bound to loopback. It discovers pages in read-only mode, installs extensions from ZIP files or the bundled catalog, and has no production sign-in. The integrated launcher reserves the /reactive URL namespace. For discovery only, or if the host already uses that namespace, run `npm run dashboard -- --project "/path/to/your/project"` and open http://127.0.0.1:3100. Run one dashboard process per workspace.

If the default port is denied or already in use, Reactive selects a free local port and prints the app and dashboard URLs. To request a particular port, use `npm run dev -- --port 3001`.

### Install an extension ZIP

Under Extensions, select a ZIP up to 50 MB and click **Install extension**. The archive must contain a single extension project with its manifest at the project root, optionally inside one enclosing ZIP folder. Reactive extracts it into `extensions/<id>/` and installs it inactive. To create a sample ZIP in Git Bash on Windows:

```bash
powershell.exe -NoProfile -Command "Compress-Archive -Path 'examples/pages-notice-extension/*' -DestinationPath 'studio-notice.zip' -Force"
```

Activate Studio Notice, then open Pages to see its contribution. Deactivate it before uninstalling. After uninstalling, choose **Install** to reuse the stored package or **Delete** to remove it. You can upload the ZIP again after deletion if the package folder was removed. You can also place a valid extension folder under `extensions/`, up to three directory levels deep, and Reactive will list it automatically.

Declarative entries support `pages-notice`. Executable entries can contribute a Pages panel or own the Pages filter. Panels render independently and the filter has one active owner per project. Duplicate IDs are blocked. Remote registry installation remains future work.

Optional extension metadata includes `version` (for example `1.2.0`), `author` (a name or an object with `name` and optional `url`), `license` (for example `Apache-2.0`), `homepage`, and `repository`. The Extensions listing shows these fields when present. Links use HTTP or HTTPS.

### Extension manifest and entry

Each extension project has exactly one top-level JSON file with `"type": "reactive-extension"`. The recommended filename is `reactive-extension.json`. Reactive ignores ordinary JSON files during manifest selection and rejects an ambiguous project with multiple marked manifests. A ZIP must contain only one marked manifest.

Set `"manifestVersion": 1` and include an `id`, `name`, `description`, and `entry`. The entry is a project-relative path using forward slashes. A JSON entry declares a `contribution` object. An executable entry is an `.mjs` file with a declared hook.

#### Manifest as the entry

Use the manifest's own filename as `entry` and define the contribution alongside the metadata. For a file named `reactive-extension.json`:

```json
{
  "type": "reactive-extension",
  "manifestVersion": 1,
  "id": "studio-notice",
  "name": "Studio Notice",
  "description": "Shows a reminder on the Pages screen.",
  "entry": "reactive-extension.json",
  "contribution": {
    "type": "pages-notice",
    "text": "Review the studio pages before publishing an announcement."
  }
}
```

#### Separate entry file

For the same extension, set `"entry": "entry.json"` in the manifest and move the contribution into `entry.json`:

```json
{
  "contribution": {
    "type": "pages-notice",
    "text": "Review the studio pages before publishing an announcement."
  }
}
```

Only the manifest carries the type marker. See the working [Studio Notice manifest](examples/pages-notice-extension/reactive-extension.json) and [entry file](examples/pages-notice-extension/entry.json).

To migrate an older extension, add the type marker, manifest version, and entry path. Keep the contribution inline if the manifest points to itself, or move it to the separate entry file.

Route Summary counts source files discovered under the host's Next.js `app/` or `src/app/` directory. Bracketed segments such as `[slug]` count as dynamic route patterns. With the extension active, use its Pages controls to search by URL or source filename and filter static paths or dynamic patterns. Counts describe discovered routes and patterns rather than instances of dynamic URLs.

#### Executable extension entry

The [Route Summary package](packages/dashboard/catalog/route-summary/reactive-extension.json) declares `"entry": "entry.mjs"` and `"hooks": ["pages.filter"]`. Its [entry module](packages/dashboard/catalog/route-summary/entry.mjs) owns the search, route counts, filter, and field definitions. Reactive calls the default export with page records and query values scoped to the extension ID. Supported hooks are `pages.panel` and the exclusive `pages.filter`. Output uses structured data for the dashboard to render. Deactivation removes the contribution and uninstall makes the package available for reinstall or deletion.

Executable entries run in a worker with a timeout. Workers execute trusted local code with the Reactive process's operating-system access. Only activate executable extensions from a source you trust.
