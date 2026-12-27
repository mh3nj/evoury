# Affinity engine setup

Use the unified **Affinity** app (Canva era, with `Affinity.exe` and a `Settings > MCP Server` toggle) instead of Photoshop or Illustrator to open PSD, AI, and EPS files, along with native `.afphoto`, `.afdesign`, and `.afpub` files.

Classic Affinity V2 (separate Photo, Designer, and Publisher apps) has no scripting API and cannot drive the pipeline. The steps below apply to the unified app only.

---

## 1. Enable the scripting server

1. Open Affinity.
2. Go to **Settings > MCP Server** and turn it **on**.
3. Enable the **FileSystem** permission. The automation scripts need it.
4. Keep Affinity open, or let Kaelovun launch it. Either works. Kaelovun never quits an Affinity instance that you opened yourself.

## 2. Switch the engine

1. Launch Kaelovun.
2. Click **Settings > Engine > Affinity**.
3. Click **Test Affinity connection** and confirm that the result reads `reachable`.
4. Click **Save**. The status bar reads `Ready (Affinity)`.

No restart or `config.py` edit is needed. The choice is stored in machine-local `data/settings.json`, which is ignored by git.

## 3. How each stage works under Affinity

Verified against Affinity 3.2.1 on Windows:

| # | Stage | Adobe | Affinity |
|---|-------|-------|----------|
| 1 | Open | COM `Open()` | `Affinity.exe <file>` launch |
| 2 | Export PNG | ExtendScript render | MCP `render_spread` of the live canvas (JPEG, max 1024px) |
| 3 | Convert AVIF | same | same (a 1024px source is enough for naming and thumbnails) |
| 4 | Name prompt | same | same |
| 5 | Hide layers | ExtendScript | SDK `selectAll()` and `hideSelection()`; artwork hides and the locked background stays |
| 6 | Save | COM `Save()` | No for PSD imports. Saving fails with `SAVE_TO_TEMPORARY_ARCHIVE_ERROR`, and the job continues with the original bytes |
| 7 | Close tab | COM `Close(2)` | No. `close()` throws `NOT_IMPLEMENTED` in 3.2.1 (Canva's own SDK tests note "waiting for close to be fixed"), so tabs accumulate |
| 8-11 | Rename, Archive, Verify, Cleanup | same | same |

Connection details worth recording:

- The MCP server is **IPv6-loopback-only**: `http://[::1]:6767`. Connections to `127.0.0.1:6767` are refused. This is an Affinity setting, not a firewall or VPN problem.
- There is **no `/mcp` endpoint**. Streamable HTTP returns 404. The client uses legacy SSE: `GET /sse`, then the session endpoint, `initialize`, preamble, and tools. All of this is handled automatically.
- The server requires the **`preamble` doc read** before `execute_script` works. Kaelovun sends it automatically.
- `render_spread` needs the open document's **`sessionUuid`** (from `doc.sessionUuid`) and a zero-based `spread_index`.
- Verify with `Get-NetTCPConnection -LocalPort 6767`. It should show `::1 LISTENING` owned by Affinity.

---

## Known limitations

- **Tabs accumulate in your instance.** Nothing can close documents in 3.2.1. If Kaelovun launched Affinity itself, it restarts the app every `AFFINITY_RESTART_EVERY` files (default 10) to clear them. Relaunching comes back clean without recovery prompts. If you opened Affinity yourself, Kaelovun never quits it: split large batches and close tabs by hand. The queue-end log reports how many tabs were left behind.
- **Archives hold the original bytes.** Hide runs in memory, but PSD imports cannot save back, so the archive contains the file as it was, with layers visible. For `.afphoto` and `.afdesign`, saves may succeed; check the log.
- **Renders are capped at 1024px.** Affinity limits `render_spread`. This is fine for naming and AVIF previews, but it is not a full-resolution export.
- **Adobe file fidelity.** Affinity opens PSD and AI files with an approximation. Exotic effects, smart objects, and artboards may rasterize or shift. Check the preview before confirming the name, because the previewed version is what gets archived.
- **MCP must stay on.** If Affinity is closed or the server is off, startup warns and Affinity jobs fail with a message that explains the problem. Adobe jobs are unaffected.
- **One document at a time.** The controller closes the previous document before opening the next.

---

## Hardening the scripts for your exact build

The SDK reference lives inside the running Affinity build. To pin the scripts to its exact API:

1. Point an MCP inspector at `http://[::1]:6767/sse`.
2. Call `read_sdk_documentation_topic` for the documents and layers topics, then note the exact save, close, and visibility calls.
3. Update the strategy lists in `scripts/affinity_pipeline.js` (`aoSave`, `aoClose`, `aoHideVisibleLayers`).
4. Rebuild the executable. Scripts ship inside it, so always build from `Kaelovun.spec`.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `MCP server not reachable` at startup | Run `Get-NetTCPConnection -LocalPort 6767` and confirm it shows `::1 LISTENING`. If not, open Affinity and enable Settings > MCP Server. A VPN is not the cause because loopback bypasses it. |
| `NOT_ALLOWED` in the log | Enable the FileSystem permission under MCP Server settings. |
| `Affinity document timeout` | The file may need conversion on open. Open it once manually first. |
| Preview looks different from Adobe's | Expected. Affinity's PSD and AI import is an approximation. |
| `Affinity hide-layers unsupported` warning | Cosmetic. The archive keeps its layers. See the hardening section above. |
