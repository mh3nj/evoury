# Security Policy

<<<<<<< HEAD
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
=======
## Reporting a Vulnerability

If you discover a security vulnerability within Evoury, please send an email to security@evoury.app. All security vulnerabilities will be promptly addressed.

**Please do not report security vulnerabilities through public GitHub issues.**

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Security Update Process

When a security vulnerability is reported:

1. **Acknowledgment**: We will acknowledge receipt of your vulnerability report within 48 hours.

2. **Assessment**: Our security team will assess the vulnerability and determine its impact.

3. **Fix Development**: We will develop a fix for the vulnerability.

4. **Testing**: The fix will be thoroughly tested to ensure it resolves the issue without introducing new problems.

5. **Release**: A security update will be released as soon as possible.

6. **Disclosure**: We will publicly disclose the vulnerability after the fix has been released.

## Security Measures

### Application Security

- **Input Validation**: All user inputs are validated and sanitized
- **SQL Injection Prevention**: Parameterized queries are used throughout
- **File System Security**: Proper file permission checks and sandboxing
- **Memory Safety**: Rust's memory safety guarantees prevent common vulnerabilities

### Data Security

- **Local Storage**: All data is stored locally on the user's machine
- **No Cloud Dependencies**: Evoury works entirely offline
- **Encryption**: Sensitive data is encrypted at rest
- **Secure Deletion**: File deletion follows secure deletion practices

### Build Security

- **Dependency Auditing**: Regular audits of dependencies for vulnerabilities
- **Reproducible Builds**: Ensuring build integrity
- **Code Signing**: Released binaries are code-signed

## Best Practices for Users

1. **Keep Updated**: Always use the latest version of Evoury
2. **Download from Official Sources**: Only download from official releases
3. **Report Issues**: If you find a security issue, report it responsibly
4. **Review Permissions**: Be mindful of file system permissions

## Bug Bounty Program

We are considering implementing a bug bounty program in the future. Stay tuned for updates.

## Contact

For security-related inquiries, please contact:
- Email: security@evoury.app
- PGP Key: [Link to PGP key] (coming soon)

---

*This policy is subject to change. Last updated: September 2026*
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
