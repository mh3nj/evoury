# -*- mode: python ; coding: utf-8 -*-
# Kaelovun v2.0.0 PyInstaller build spec.
#
# Builds BOTH executables from the same sources:
#   1. dist/Kaelovun/Kaelovun.exe      one-dir GUI (classic desktop app)
#   2. dist/kaelovun-cli.exe           one-file headless CLI sidecar (spawned by Evoury)
#
# Build: python -m PyInstaller Kaelovun.spec --noconfirm --clean
# (to build only the sidecar: python -m PyInstaller Kaelovun.spec --noconfirm --clean
#  still builds both; the CLI lands at dist/kaelovun-cli.exe)

import os

try:  # optional drag & drop support ships its own Tk extension files
    from PyInstaller.utils.hooks import collect_data_files
    _dnd_datas = collect_data_files('tkinterdnd2')
except Exception:
    _dnd_datas = []

# Optional: drop 7z.exe (+ 7z.dll) into vendor/7z/ to ship 7-Zip inside the app.
_vendor_7z = [('vendor/7z', 'vendor/7z')] if os.path.isdir('vendor/7z') else []

_shared_datas = [
    ('scripts', 'scripts'),
    ('assets/icons', 'assets/icons'),
    ('assets/themes', 'assets/themes'),
] + _dnd_datas + _vendor_7z

_shared_hidden = [
    'encodings',
    'codecs',
    'charset_normalizer',
    'PIL',
    'PIL._tkinter_finder',
    'pillow_avif',
    'win32com',
    'win32com.client',
    'win32com.client.gencache',
    'win32com.client.genpy',
    'win32com.client.makepy',
    'win32com.client.dynamic',
    'pywintypes',
    'pythoncom',
    'pipeline.asset_package',
    'pipeline.job',
    'pipeline.scanner',
    'pipeline.jobqueue',
    'pipeline.convert',
    'pipeline.processor',
    'files.archive',
    'files.archive_backends',
    'files.archive_prefs',
    'files.archive_extraction',
    'files.manifest',
    'files.workspace',
    'files.sidecar',
    'files.storage',
    'files.preview',
    'files.cleanup',
    'files.session',
    'files.app_settings',
    'files.name_history',
    'files.filename',
    'files.naming',
    'adobe.photoshop',
    'adobe.illustrator',
    'adobe.indesign',
    'adobe.com_thread',
    'adobe.jsx_bridge',
    'adobe.recovery',
    'affinity.affinity',
    'affinity.mcp_client',
    'affinity.popups',
    'requirements_check',
    'cli',
    'cli_json',
    'cli_session',
    'patoolib',
    'send2trash',
]

# 1. Classic GUI build (one-dir: dist/Kaelovun/Kaelovun.exe)
a_gui = Analysis(
    ['main.py'],
    pathex=[],
    binaries=[],
    datas=_shared_datas,
    hiddenimports=_shared_hidden + [
        'tkinter', '_tkinter', 'ui.app', 'ui.themes', 'ui.settings_dialog',
        'ui.convert_dialog', 'ui.summary_dialog', 'ui.archive_settings',
        'tkinterdnd2',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz_gui = PYZ(a_gui.pure)
exe_gui = EXE(
    pyz_gui,
    a_gui.scripts,
    [],
    exclude_binaries=True,
    name='Kaelovun',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='assets/icons/kaelovun.ico',
)
coll_gui = COLLECT(
    exe_gui,
    a_gui.binaries,
    a_gui.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name='Kaelovun',
)

# 2. Headless CLI sidecar (one-file: dist/kaelovun-cli.exe)
a_cli = Analysis(
    ['cli.py'],
    pathex=[],
    binaries=[],
    datas=_shared_datas,
    hiddenimports=_shared_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['tkinter', '_tkinter', 'tkinterdnd2', 'ui'],
    noarchive=False,
    optimize=0,
)
pyz_cli = PYZ(a_cli.pure)
exe_cli = EXE(
    pyz_cli,
    a_cli.scripts,
    a_cli.binaries,
    a_cli.datas,
    [],
    name='kaelovun-cli',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='assets/icons/kaelovun.ico',
)
