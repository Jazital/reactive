# Reactive product plan

## Requirements from Nelson

- Build Reactive as open source, with the convenience of WordPress for React.js and React Native.
- Let developers build and distribute third-party extensions, and let app teams install, activate, and safely deactivate them.
- Automatically provision an admin dashboard with basic authentication, navigation, and tools to manage pages, sections, components, titles, and metadata.
- Support adoption in existing projects while preserving their existing behavior.
- Aim for broad React compatibility. Explore web-to-native and native-to-web conversion, potentially as an optional extension.

## Who uses Reactive

- App maintainers install the integration, select which surfaces Reactive can manage, connect identity, and deploy extensions.
- Editors compose pages from approved components, manage navigation and metadata, preview drafts, publish, and restore earlier revisions.
- Administrators grant access, manage extension activation, and recover the app from extension failures.
- Extension authors ship reusable blocks and other extensions against a documented SDK and compatibility contract.

## Proposed first release

Prove the workflow in an existing Next.js App Router app and an existing Expo Router app. Both consume published content through adapters and use the same standalone web dashboard. A project can enable either adapter independently. Start with a small block catalog, one host-owned component exposed to editors, and one installable sample extension. Installation happens in the developer's normal dependency and deployment workflow. The dashboard manages activation of compatible code already included in the deployment.

Provide route and slot registration, page and section editing, typed component settings, titles and metadata, managed menus, draft preview, publishing, revision restore, admin and editor roles, activation history, and an emergency recovery path.

Expand support by publishing an adapter contract and compatibility matrix. Track framework versions, routing, rendering, metadata, deployment, and mobile build behavior per verified integration. Generic React DOM and custom React Native integrations are candidates after the first two adapters. A public marketplace, click-to-install arbitrary code, hosted service, and automated UI conversion are later candidates.

## Release acceptance

1. Integrate each adapter into a fixture with existing authentication, routes, navigation, and styled screens. Existing behaviors still pass before activation, after activation, and after removing the integration.
2. Scaffold the dashboard and show that an administrator can sign in. Verify that an editor can publish content and cannot change roles or activate extensions. Enforce both rules in the API.
3. Compose a page from core, host, and extension blocks. Preview a draft, publish it, confirm web metadata and native screen title, then restore a previous revision. Verify that unpublished content stays out of public responses.
4. Activate a compatible sample extension, exercise its extension, disable it, and verify that dependent content displays a predictable fallback. Re-enable and confirm its saved configuration is recovered. Exercise a throwing block and emergency startup with extensions disabled.
5. Verify route collisions, stale publish requests, offline mobile behavior, and rejection of incompatible extension versions. Document which activation and recovery operations require a new deployment.
6. Give an outside developer enough documentation to build, validate, and integrate an extension using public SDK interfaces.

## Product possibilities

This is a living list. Refine these ideas and add new ones as we discuss Reactive. Record decisions about release scope in the handoff.

- **Editorial control for existing apps.** Manage selected landing pages, help centers, onboarding steps, and in-app announcements. Editors assemble sections from the app's approved components, update navigation and metadata, preview drafts, and restore earlier revisions.
- **Shared content across web and mobile.** Publish a product announcement or support article once and render it as a web page and a native screen. Apps can choose different layouts, navigation, and calls to action while sharing the same content.
- **Reusable features through extensions.** Start with blocks such as FAQs, banners, and galleries. Later extensions could add forms, analytics integrations, translation workflows, or experimentation through documented capabilities and extension points.
- **A reusable toolkit for teams and agencies.** Share brand components, editorial presets, and private extensions across projects. Add project templates, multi-project administration, or approval workflows when demand warrants them.
- **An open ecosystem.** Publish an SDK that lets developers distribute extensions independently. A discovery registry could eventually show supported platforms, compatibility, and release history.
- **Developer tooling.** Explore an optional conversion extension that generates reviewable web or native renderers for supported patterns. Teams could use it to port selected components and keep platform-specific behavior where needed.

The first release should prove one complete loop. Add a managed section to an existing Next.js app, let an editor publish a change, render a extension block, and disable that extension from the dashboard with a working fallback. The dashboard, SDK, and adapter can then support broader uses as each is validated.

## Existing app setup, page editing, and extensions

- Existing projects must keep their application source intact. Reactive setup may add a dependency, write its own configuration or generated files, or run a separate dashboard. Show any setup changes before applying them. Provide a discovery mode that needs no runtime integration.
- The Pages screen should automatically inventory supported framework routes. Show static paths, parameterized route patterns, and which pages or sections are editable. Preserve route ownership and access rules.
- For editable pages, manage sections, text, approved components, asset references, titles, and metadata in Reactive. Include draft preview, publishing, and revision restore. Keep edits in Reactive storage so editors do not need to patch source files.
- Each installed extension has its own activation state and dashboard controls. Show dependency and page impact before disabling. Keep settings for reactivation and provide fallbacks for affected content.

Acceptance starts with a Next.js fixture. Discover and list its existing pages without editing source. Publish a change to a supported section through the dashboard, prove adjacent host content and access rules stay intact, and verify that disabling one extension leaves an independent extension active.
