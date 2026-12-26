"""assets/*.bin を文字(base64)の .txt にする。.bin のままだと、リンク公開した相手に配信されない。
使い方: python pack_bin.py <web/assets>   書き出し(export_world/people/vehicles)のあと必ず実行する"""
import sys, glob, base64, os
for f in glob.glob(sys.argv[1] + '/*.bin'): open(f[:-4] + '.txt', 'wb').write(base64.b64encode(open(f, 'rb').read())); os.remove(f); print(os.path.basename(f))
