# Kaelovun (formerly Asset Organizer) audit and fixes, batch 5

This note records an audit of the original flat source tree. File paths refer to the layout at that time.

The review read the actual code end to end before changing anything. It found six issues, all of which were fixed.

## EPS was not wired into the pipeline

PSD, AI, and EPS were the three formats that mattered most. PSD and AI worked, but EPS did not. `scanner.py` never looked for `.eps` files because its check was `if extension in (".psd", ".ai"):`. Even when an EPS file was present, every routing point in `processor.py` recognized only `.psd` or `.ai`: open, export preview, hide layers, save, close, and error-recovery restart. Each would have raised `RuntimeError("Unsupported asset")`.

The fix is low risk. Illustrator opens, exports, and saves EPS through the same COM calls and ExtendScript as AI, and `illustrator.py` has no format-specific logic. EPS now follows the same path at all six routing points. One caveat remains: Illustrator's `Save()` call on an EPS file can prompt for EPS export options depending on version and settings, unlike the silent AI save. Watch the first EPS job through the queue.

## Session data was saved but never read

`SessionManager.save()` wrote a full `session.json` after every job, and `SessionManager.load()` read it back, but `load()` was never called anywhere in the codebase. The state was write-only.

`failed_jobs()` was added to read the last session, find entries that never reached `"done"`, and return those whose source file still exists on disk. A job is renamed only after it succeeds, so an incomplete job's source remains at its original path. A **Resume Failed** button next to Select Folder re-queues those jobs from scratch. This matches the pipeline's existing rule of rendering fresh from Adobe instead of resuming mid-step.

## A narrow data-loss window in error handling

`processor.py`'s `handle_error()` called `session.save([job])`, which saved only that job rather than the full list. The worker loop in `queue.py` saved the full list in its `finally` block right after. In normal operation the second save overwrote the first, so the error corrected itself. If the app was killed between the two writes, `session.json` would contain only the failed job and every other job record would be lost. The redundant partial save was removed. The full-list save already ran immediately afterward.

## Startup blocked on a missing app

`requirements_check.py` refused to start the app when WinRAR, Photoshop, or Illustrator was missing. That blocked users who only wanted to process PSD files, or whose Illustrator path moved after an update. Now only the archiver needed for the chosen output is a hard requirement. A missing Photoshop or Illustrator installation logs a warning through the real logger instead of `print()`. This required moving logger setup ahead of the requirement check in `main.py`.

## The disk-space wait could not be stopped

`storage.py`'s `require_space()` looped on `time.sleep(10)` until free space reached the threshold. `queue.stop()` set `running = False`, but the loop never checked it, so stopping the queue while it waited on disk space had no effect until space became available. A `should_continue` callback wired to `queue.running` is now polled on each iteration, and stopping the queue stops the wait.

## One unused configuration value

`AVIF_SPEED` was defined in `config.py` but never passed to either `image.save()` call. Quality was configurable and speed was not. It is now passed to both the full preview and thumbnail encodes.
