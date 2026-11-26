# Reactive architecture proposal

This document describes the target architecture. The README and handoff track the current local implementation and verification.
## Host integration

Keep the host app's router, entry points, identity, data, and rendering conventions under its control. A small adapter resolves content only for opted-in routes, screens, or named slots. Existing routes take precedence. A registration collision is an actionable error. Public reads can use a last-known-good release or a host-provided fallback when Reactive is unavailable.

A proposed CLI scans for supported frameworks and shows a change preview. It scaffolds a standalone dashboard and service configuration, prints or applies explicitly selected adapter changes, and tracks generated files for review. It can be rerun without duplicating integration points. Removal reverses owned changes and preserves user edits and data. Unknown setups get a manual integration guide through the adapter contract.

## Content and navigation

Use stable page and section IDs, locale-ready slugs, typed block references and props, and immutable published revisions. Each registered component exposes a versioned settings schema, editor label, defaults, and platform renderers. Store references and validated settings in content. Provide an approved host component registry so editors can reuse existing components in selected slots. Use an authenticated read path for previews and public or host-authorized reads for published content based on the surface's access configuration.

Publishing atomically advances the active revision and checks the draft version to prevent overwriting another editor's changes. Restore creates a new revision from a prior snapshot. Include navigation menus, internal route references, labels, and ordering. Hosts explicitly opt in to consuming a menu. Resolve unknown links and missing blocks via adapter fallbacks.

The web adapter maps page metadata to the framework's server-rendered title, description, canonical URL, and social fields. The native adapter maps supported fields to screen titles and navigation or deep-link metadata. Shared content and settings can drive separate renderers. Components can use platform-specific entry points or a shared primitive layer. An optional conversion tool could later generate reviewable diffs for a supported subset and report unsupported APIs. [Next.js metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) · [React Native platform-specific code](https://reactnative.dev/docs/platform-specific-code)

## Admin and identity

The standalone web dashboard serves both web and mobile projects. Generate navigation for Pages, Menus, Extensions, Users, and Activity. For an existing project, setup can suggest compatible identity integrations it recognizes. The maintainer connects the integration and explicitly maps existing roles or permissions to Reactive project capabilities. If the host provides sign-in but has no suitable roles, reuse its identities and let Reactive manage project role assignments. If the existing project has no identity system, provision Reactive-managed sign-in and roles. New projects always provision Reactive-managed sign-in and roles. If an existing identity system is detected but needs manual integration, surface that during setup so the maintainer can choose how to proceed. Use an explicit first-admin setup for Reactive-managed roles. The API enforces the resulting permissions and audits privileged changes.

## Datastore adapters

Start production with PostgreSQL and allow maintainers to configure a dedicated database or an existing PostgreSQL instance with separated Reactive tables. Keep database-specific queries and migrations in the adapter. Define the storage contract around the operations Reactive needs, including atomic publication, revision checks, and consistent extension state updates. Future adapters should pass the same contract tests using their engine's equivalent guarantees, so more hosts can run Reactive on the database engine they already operate.

## Extension contract

Each version declares a stable ID, SDK compatibility range, supported targets, renderer entry points, dependencies, requested capabilities, and configuration schema. Start with block contributions. Add admin panels, integration hooks, and server jobs only after their lifecycle and permission model have been validated. Reject extensions with missing dependencies, cycles, incompatible versions, or namespace conflicts before activation.

Install code through the maintainer's build and deploy workflow. Activate registered compatible versions through the dashboard. Validate configuration first and update activation state atomically where supported. Scope Reactive-managed data and capabilities by extension. Treat in-process packages as trusted code with the host process's privileges. Host untrusted extensions only after a separate isolation model is designed and verified.

## Failure recovery

- Load enabled renderers at their extension point. Guard module loading and isolate render failures per block with predictable fallbacks. Handle action and service failures at their own boundaries. React render boundaries cover a limited set of failures. [React error boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- Keep a core-only dashboard and a host-controlled recovery setting that starts without loading extension entry points. If an extension prevents a build or startup, recover through safe startup where available or redeploy the last known-good build. Include a mobile recovery path that can disable behavior in a shipped build once the client receives the activation state. A compiled native dependency is removed in a future build.
- Disable new contributions, block new extension work, and unregister its routes and hooks as supported. Preserve extension settings and references. Show affected content and dependent extensions before normal deactivation. Emergency deactivation can also disable dependents. Offline clients may retain cached activation until reconnecting, so document cache and fallback behavior per adapter.
- Keep upgrade migrations versioned and transactional where possible. Separate deactivation from data deletion. Use backups or explicit restore procedures for irreversible migrations. Activation rollback cannot reverse external side effects already performed by a extension.

## Zero source edit integration

Zero source edits is the installation target for supported existing hosts. The manual slot in the current fixture proves the renderer contract. A separate Next.js discovery adapter can scan App Router page files and inventory URLs and dynamic patterns before any runtime integration. Interpret route groups and private folders using adapter rules. Mark dynamic parameter instances as unknown unless a host data integration can enumerate them. Inventory API routes and parallel or intercepted route conventions separately where needed so the Pages screen shows accurate public paths. Discovery does not make a protected route public.

Discovery and editing are separate capabilities. A route inventory can include source-owned pages whose sections must be inferred or whose content comes from a CMS, database, or runtime data. Connect supported content backends through their APIs. For existing React-owned sections, prototype framework-supported build instrumentation through separate configuration or generated files. Require a stable section identity and a schema that the adapter can safely edit. Show the reason a page or section is read-only when there is no verified editing path. Arbitrary React code cannot be assumed to map safely to an editable content model.

For managed content, persist page and section references, schemas, and revisions in Reactive. Support text, typed component fields, and asset references first. Keep editor uploads and asset metadata under an asset adapter with preview access rules. Preserve the original host render as the fallback and apply published data only at verified integration points. Test removal and rollback in the same existing host fixture.

## Extension-owned database resources

Implement this with the PostgreSQL adapter before offering database-backed extension cleanup. Give each extension a workspace-scoped resource namespace tied to its stable ID and a scoped database role. Route extension migrations through a Reactive service that records the schema, table, or other database object's stable identity, owning extension and project, migration version, and lifecycle state. Commit ownership records and DDL in the same transaction where the engine supports it. Record host tables as references and preserve their ownership.

On deactivate, stop dispatching new extension work and retain its data. On uninstall, revoke access and classify owned resources as retained or eligible for cleanup after checking dependencies and ownership. Show a keep-data choice and allow an authorized administrator to review the deletion plan. Check ownership and dependencies again at deletion time, inside a transaction, with restrictive deletion semantics. Treat unknown and shared ownership as blockers. Keep the resource registry outside extension schemas so cleanup is auditable and retryable after the package is removed.

On reinstall, recover retained resources only for the same project and verified extension identity. Resume using the recorded migration version and update the registry after a successful migration. Scope write credentials so objects created outside the managed schema cannot be attributed by name alone. Apply equivalent ownership and deletion guarantees in future datastore adapters.
