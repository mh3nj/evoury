"""Unit tests for Kaelovun's NDJSON CLI bridge (`cli_json.py`)."""

import io
import json
import unittest

import cli_json


class TestCliJson(unittest.TestCase):
    def test_sanitize_archive_name_strips_illegal_chars(self):
        self.assertEqual(cli_json.sanitize_archive_name('Bad/Name:Here*'), 'Bad_Name_Here_')
        self.assertEqual(cli_json.sanitize_archive_name('   ', 'Fallback'), 'Fallback')

    def test_emit_event_writes_valid_ndjson(self):
        buf = io.StringIO()
        rec = cli_json.emit_event('stage', 'job-1', stream=buf, stage='Discover', pct=10)
        parsed = json.loads(buf.getvalue().strip())
        self.assertEqual(parsed['event'], 'stage')
        self.assertEqual(parsed['jobId'], 'job-1')
        self.assertEqual(parsed['pct'], 10)
        self.assertEqual(rec['stage'], 'Discover')

    def test_interactive_naming_handoff_confirm_and_skip(self):
        out_buf = io.StringIO()
        in_ok = io.StringIO(json.dumps({'action': 'name', 'jobId': 'j1', 'value': 'Client:Final*'}) + '\n')
        name = cli_json.request_interactive_name(
            'j1', 'raw.psd', 'Default', 'raw.avif', [], out_stream=out_buf, in_stream=in_ok
        )
        self.assertEqual(name, 'Client_Final_')
        emitted = json.loads(out_buf.getvalue().strip())
        self.assertEqual(emitted['event'], 'awaiting_name')

        in_skip = io.StringIO(json.dumps({'action': 'skip', 'jobId': 'j2'}) + '\n')
        self.assertIsNone(
            cli_json.request_interactive_name(
                'j2', 'raw.psd', 'Default', None, [], out_stream=io.StringIO(), in_stream=in_skip
            )
        )

    def test_health_check_emits_health_and_summary(self):
        out_buf = io.StringIO()
        rc = cli_json.run_health_check(
            'h1', 'adobe', True, True, out_stream=out_buf
        )
        self.assertEqual(rc, 0)
        lines = [json.loads(line) for line in out_buf.getvalue().strip().splitlines()]
        self.assertEqual(lines[0]['event'], 'health')
        self.assertEqual(lines[1]['event'], 'summary')
        self.assertTrue(lines[0]['checks'][1]['ok'])


if __name__ == '__main__':
    unittest.main()
