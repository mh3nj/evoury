# Security Policy

## Supported Versions

Security fixes are provided for the latest 2.0.x release. Older releases are not maintained.

## Reporting a Vulnerability

Do not open a public issue for a security vulnerability. Report it privately by email to hi@mh3n.com or through GitHub private vulnerability reporting for this repository.

Include the affected version and component, steps to reproduce the issue, the impact, and any logs or proof-of-concept details that help us confirm it. Remove credentials and private user data from reports and attachments.

You can expect an initial response within five business days. We will confirm the report, investigate, and agree on disclosure timing with you before publishing a fix.

## Scope

In scope:

- The Evoury desktop application and Tauri host in `src-tauri/`
- The Rust workspace crates in `crates/`
- The Kaelovun sidecar, CLI, and desktop plugin in `plugins/kaelovun/`
- The Node CLI in `cli/` and MCP server in `mcp/`
- The web preview server and local AI proxy in `server.ts`

Out of scope:

- Vulnerabilities in third-party applications such as Adobe Photoshop, Illustrator, Affinity, WinRAR, or 7-Zip
- Issues that require a compromised local machine, administrator access, or physical access
- Social engineering or denial-of-service attacks against local user files or cloud provider accounts
