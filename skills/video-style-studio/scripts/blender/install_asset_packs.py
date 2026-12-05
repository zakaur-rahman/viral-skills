"""Install MakeHuman asset packs (CC0 zips) into MPFB's user data, then list what is available.
Run: blender -b -P install_asset_packs.py -- <zip-or-folder> [more zips...]
Packs: https://static.makehumancommunity.org/assets/assetpacks/index.html (use the *_cc0.zip ones).
"""
import os, sys, glob
from bl_ext.blender_org.mpfb.services.assetservice import AssetService
from bl_ext.blender_org.mpfb.services.locationservice import LocationService

paths = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
zips = []
for p in paths:
    zips += sorted(glob.glob(os.path.join(p, '*.zip'))) if os.path.isdir(p) else [p]
target = LocationService.get_user_data()
for z in zips:
    err = AssetService.check_asset_pack_zip(z)
    if err and err not in ('STRUCTURE', 'MACOS'):
        print(f'[vss] skipped {os.path.basename(z)}: {err}'); continue
    err = AssetService.fix_and_extract_asset_pack_zip(z, target)
    print(f'[vss] {"installed" if not err else "FAILED (" + err + ")"}: {os.path.basename(z)}')
AssetService.update_all_asset_lists()
for kind in ('skins', 'clothes', 'hair', 'eyebrows', 'eyelashes', 'eyes'):
    files = AssetService.list_mhmat_assets(kind) if kind == 'skins' else AssetService.list_mhclo_assets(kind)
    names = sorted({os.path.splitext(os.path.basename(str(f)))[0] for f in files})
    print(f'[vss] {kind} ({len(names)}): {", ".join(names[:40])}{" ..." if len(names) > 40 else ""}')
