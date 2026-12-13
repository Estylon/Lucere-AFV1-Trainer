"""Start the program: the local server, then the interface in its own window.

  python -m backend.app [port]
"""
import os, shutil, socket, subprocess, sys, threading, webbrowser
from pathlib import Path

from . import server


def free_port(preferred):
    for port in (preferred, 0):
        try:
            with socket.socket() as s:
                s.bind(('127.0.0.1', port))
                return s.getsockname()[1]
        except OSError:
            continue


def open_window(url):
    """Edge in app mode gives a plain window without tabs or address bar; any browser is the fallback."""
    candidates = [shutil.which('msedge'),
                  Path(os.environ.get('ProgramFiles(x86)', '')) / 'Microsoft/Edge/Application/msedge.exe',
                  Path(os.environ.get('ProgramFiles', '')) / 'Microsoft/Edge/Application/msedge.exe']
    for exe in candidates:
        if exe and Path(exe).is_file():
            subprocess.Popen([str(exe), f'--app={url}', '--window-size=1320,900'])
            return
    webbrowser.open(url)


def main():
    port = free_port(int(sys.argv[1]) if len(sys.argv) > 1 else 49980)
    httpd = server.serve(port)
    url = f'http://127.0.0.1:{port}'
    print(f'Lucere AFV1 Trainer at {url}', flush=True)
    print('Keep this window open: closing it stops the program. A training that is still running is found again the next time you start it.', flush=True)
    if os.environ.get('LUCERE_NO_WINDOW') != '1':
        threading.Timer(0.5, open_window, [url]).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
