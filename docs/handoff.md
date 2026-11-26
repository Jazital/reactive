# Reactive roadmap and agent handoff

Updated 2026-11-26. The first Next.js integration is implemented. Apache-2.0 is included. The copyright holder for the release notice remains open.

## How to continue

Read the product plan for requirements and the architecture proposal for boundaries. This handoff tracks decisions and next work. After each discussion, add dated decisions, rationale, unresolved questions, and any change to the next task. Link implemented work and verification results here as they become available.

Surface questions that require Nelson's input in the chat, including questions already recorded in these documents.

Maintain the [product possibilities](product.md#product-possibilities) as a living list. Refine existing ideas and add new ones as they come up.

## Decision log

| Date | Status | Decision or direction |
| --- | --- | --- |
| 2026-11-26 | User requirement | Reactive is open source and supports extensions and editorial management for React web and React Native. |
| 2026-11-26 | User requirement | Existing apps should be able to adopt Reactive without disrupting their current behavior. Problematic extensions need a safe deactivation path. |
| 2026-11-26 | User option | Automated web and native conversion can be a extension. |
| 2026-11-26 | Proposed | Use an opt-in adapter model, shared content schemas, and one standalone web dashboard. |
| 2026-11-26 | Agreed | Use Next.js App Router as the first web integration. |
| 2026-11-26 | Agreed | Use Apache-2.0 for Reactive core and SDK. |
| 2026-11-26 | Agreed | Start with PostgreSQL. Design for additional datastore adapters so hosts can eventually use their existing database engines. |
| 2026-11-26 | Agreed | Reuse configured host identity and roles in existing apps where available. Provision Reactive-managed identity and roles for new apps or existing apps without identity. |
| 2026-11-26 | Proposed | Use Expo Router for the first native integration. Ship extensions through the host build initially and manage activation at runtime. |

## Roadmap

Next.js App Router is the first web test host because it exercises Reactive's adapter boundaries around existing routing, server-rendered content and metadata, and interactive blocks. The adapter would own framework-specific details. A plain React app built with Vite is an alternative first fixture if the priority is validating the portable SDK and managed slots with fewer framework-specific decisions. The server-rendered integration would still need a separate fixture.

1. Define the repository and package boundaries, then build a thin web integration. Use an existing host fixture and prove that one opted-in slot can load a core block and fall back cleanly. Record the first compatibility matrix rows.
2. Add the admin and content service. Scaffold admin authentication, one editable page, private draft preview, validated publishing, revision restore, and metadata. Demonstrate publishing into the existing host.
3. Prove extension lifecycle with a block SDK, sample extension, failing-extension fixture, compatibility checks, saved settings, deactivation, and core-only recovery.
4. Add the Expo adapter and prove the same published page on web and native. Verify deep links, offline behavior, and shipped-build activation limits.
5. Harden the release with role tests, concurrent publish tests, migration and recovery drills, contributor documentation, and a sample extension author walkthrough. Before publishing, add the agreed license, confirm the copyright holder, and decide package names and support policy.
6. Expand adapter coverage and evaluate the optional conversion extension, additional extension points, and a discovery registry.

## Decisions still open

- Copyright holder for the release notice, contribution policy, and project or npm namespace ownership.
- Self-hosting target, next database engines to support, first host identity integrations, and the first-admin bootstrap mechanism.
- Minimum supported framework versions and which generic React setups enter the compatibility matrix next.
- Which untrusted extension classes need isolated execution, and whether discovery alone or a curated registry comes first.
- Desired conversion scope and who owns a generated renderer after edits.

## First implementation milestone

Start with the existing-host fixture and one managed slot. Write down the adapter and block types before introducing persistence. Demonstrate that a registered host component renders with validated props and that an unknown block and a disabled integration both render the host fallback. Confirm that the existing route, authentication, and navigation still behave as before. Then record the adapter API, run commands, and verification results here.

## Licensing, storage, and sign-in decisions

- **License.** Apache-2.0 for Reactive core and SDK, with independent extension authors choosing terms for their own code subject to applicable dependency licenses. MIT is a shorter permissive option. Apache-2.0 includes an explicit contributor patent grant and more detailed redistribution terms. [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0.html) · [MIT License](https://opensource.org/license/mit)
- **Datastore.** PostgreSQL as the first production datastore. Keep Reactive records logically separate from host application tables. Store revisions, role assignments, activation state, and audit records in the Reactive service. Use a transaction to advance the published revision and write its audit entry together. Begin the first managed-slot fixture with in-memory data. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- **Authentication.** Reuse host identity and explicitly mapped roles where available. Provision Reactive-managed identity for new projects and for existing projects without an identity system. OpenID Connect remains a candidate for host identity integration. The first integration and bootstrap mechanism remain open. [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)

## Implemented managed slot

The npm workspace includes a framework-independent core and a Next.js App Router example. The lockfile records the tested dependency versions. Next.js 16.4.6 and React 19.3.1 are the first fixture versions. Broader support remains to be verified.

`resolveSlot({ enabled, blocks, content })` accepts a host-owned registry keyed by block type. Each block supplies a parser that returns validated props or throws, and a renderer that receives the parsed props. The resolver returns a deferred renderer on success and a status for disabled, missing, unknown, or invalid content. The Next.js example chooses the original host fallback for each of those states. The fixture Account route simulates a pre-existing session gate using a configured cookie value.

Run `npm ci`, `npm test`, and `npm run build` from the root. Local examples and environment settings are in the README.

The next milestone is a draft and publish flow for one page. Define the storage contract, then implement PostgreSQL persistence and wire preview and published reads to the Next.js adapter. The dashboard, production authentication, extension lifecycle, and native adapter remain future milestones.

Verification passed for the core tests and the production build. Local HTTP smoke checks passed with Reactive disabled, with a registered block enabled, and with an unknown block. Each scenario returned the expected announcement or fallback and preserved host navigation, the About route, and both states of the fixture Account gate.

## Latest requirements

Nelson requires existing projects to adopt Reactive without edits to their application source. Each extension must have individual activate and deactivate controls. Reactive should discover existing pages, list them in the dashboard, and let editors manage supported sections, content, and assets. See the [product acceptance criteria](product.md#existing-app-setup-page-editing-and-extensions) and [zero source edit design](architecture.md#zero-source-edit-integration).

The current demo still uses a manual slot. Revise the next implementation milestone to deliver a read-only Next.js route inventory in Pages, then validate one zero-source-edit content integration before promising broader editing support. Continue with draft, preview, publish, asset management, and per-extension activation as the next dashboard capabilities.

## Local dashboard and extension lifecycle

Implemented a separate Node dashboard at `http://127.0.0.1:3100` with `npm run dashboard`. Pass `--project` after npm's argument separator to scan an external Next.js App Router project without changing its source. Discovery supports standard page extensions, root or src app directories, route groups, and dynamic patterns. It skips private folders, parallel slots, and intercepted branches for this inventory. Pages are read-only.

Route Summary is the first bundled dashboard extension. Its install, activate, and deactivate transitions persist in the local workspace per project. Its contribution is visible only while active. The dashboard has loopback and request-origin protections and is intended for one local operator. Production identity, fetching and installing external packages, permission and dependency management, and changes to host rendering are future work.

Verified with three core and discovery tests and local HTTP checks covering install, activation, restart persistence, deactivation, rejection of cross-origin mutation, and unchanged host source. Next, prove an editable content integration without source edits and implement draft, preview, and publish. Extend installation to vetted external packages through the host's build and deploy workflow once the extension contract is ready.

## Shared local server

Nelson requested one launch for the host and dashboard. The root dev and start scripts now use the Next.js custom-server API to serve the app and Reactive dashboard on one loopback port. The /reactive namespace is reserved for dashboard requests. Host source remains intact. The independent scanner is still available for discovery without launching a host. Custom hosting and production dashboard sign-in remain open. [Next.js custom server](https://nextjs.org/docs/app/guides/custom-server)

The launcher binds its shared port before preparing Next.js. If the default port is denied or occupied, it binds to an OS-assigned loopback port and reports both URLs. Explicit port requests fail with a startup message if unavailable.

The bundled extension lifecycle also supports uninstall. Deactivate the extension first, then uninstall it to remove its project registration. It remains available in the catalog and reinstalls inactive.

After changes that require a restart, restart the running Reactive app and verify it is serving the updated version.

Extensions now uses compact rows and smaller controls. The local project installer reads a declarative manifest, copies regular project files into Reactive's extensions directory, and installs inactive. Activation is per host project. The bundled extension uses the same storage and legacy installations are migrated on startup. The last uninstall removes the managed copy. See the README for the importable Studio Notice example.

ZIP upload replaces local folder path entry. The dashboard discovers valid manifests one to three levels below extensions, blocks duplicate IDs, and prevents multiple active providers of the Route Summary contribution. Notices render independently as escaped text. Future executable extensions will need a separate isolation design and declared exclusive capabilities before activation.

Extension format version 1 identifies a manifest by its type marker, independently of its JSON filename, and loads the declarative contribution from a project-relative JSON entry. The entry may be the manifest itself. Multiple marked manifests are rejected. See the [authoring examples](../README.md#extension-manifest-and-entry). Bundled Route Summary and the Studio Notice example use this format. Older unmarked manifests require migration as described in the README.

Route Summary 0.2.0 adds route and source search plus static/dynamic type filtering to the Pages inventory. The extension uses namespaced query parameters and filters apply only with an active provider. The counts come from Next.js App Router source discovery.

Route Summary 0.3.0 runs its own JavaScript entry inside its installed extension folder. Core registers scoped hooks, validates the dashboard output and falls back when the worker fails. The Pages filter hook remains exclusive. Executable entries require trust in the package source. PostgreSQL resource tracking and uninstall data cleanup are specified in the architecture and remain to be implemented with the datastore.

Uninstall now retains the extension package and offers Install or Delete. Delete removes the project listing and deletes the package folder when no other project has an installation or retained copy. The builtin source stays in the repository and a project-level dismissal keeps its card hidden after deletion.
