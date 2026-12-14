"""Start the program: the local server, then the interface in its own window.

  python -m backend.app [port] [--remote]

--remote (or LUCERE_REMOTE=1): listen on every network address of the machine, for a cloud machine or another
computer of yours, and let in only who has the key in the address printed at the start.
"""
import os, secrets, shutil, socket, subprocess, sys, threading, webbrowser
from pathlib import Path

from . import server


def free_port(preferred, host='127.0.0.1'):
    for port in (preferred, 0):
        try:
            with socket.socket() as s:
                s.bind((host, port))
                return s.getsockname()[1]
        except OSError:
            continue


def open_window(url):
    """Edge, Chrome or Chromium in app mode give a plain window without tabs or address bar; any browser is the fallback."""
    if os.name == 'nt':
        candidates = [shutil.which('msedge'),
                      Path(os.environ.get('ProgramFiles(x86)', '')) / 'Microsoft/Edge/Application/msedge.exe',
                      Path(os.environ.get('ProgramFiles', '')) / 'Microsoft/Edge/Application/msedge.exe']
        own = {}
    else:
        if not (os.environ.get('DISPLAY') or os.environ.get('WAYLAND_DISPLAY')):
            # a server reached over SSH: there is no screen to open a window on
            if '?key=' in url:
                return                                  # remote access: how to get in was printed at the start
            print('No screen here: open the address above in a browser. From another computer, first run\n'
                  f'  ssh -L {url.rsplit(":", 1)[1]}:127.0.0.1:{url.rsplit(":", 1)[1]} <user>@<this machine>\n'
                  'there, then open the same address in its browser, written exactly like that.\n'
                  'For a cloud machine reached through an address of the provider, start with --remote instead.', flush=True)
            return
        candidates = [shutil.which(name) for name in ('microsoft-edge', 'microsoft-edge-stable', 'google-chrome',
                                                      'google-chrome-stable', 'chromium', 'chromium-browser')]
        # its own session and no output: Ctrl+C in the terminal must not close the browser, nor its messages fill it
        own = dict(start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for exe in candidates:
        if exe and Path(exe).is_file():
            subprocess.Popen([str(exe), f'--app={url}', '--window-size=1320,900'], **own)
            return
    if not webbrowser.open(url):
        print('No browser could be opened: open the address above yourself.', flush=True)


def main():
    numbers = [a for a in sys.argv[1:] if a.isdigit()]
    remote = '--remote' in sys.argv[1:] or os.environ.get('LUCERE_REMOTE') == '1'
    host = '0.0.0.0' if remote else '127.0.0.1'
    port = free_port(int(numbers[0]) if numbers else 49980, host)
    key = secrets.token_urlsafe(18) if remote else None
    httpd = server.serve(port, host, key)
    url = f'http://127.0.0.1:{port}' + (f'/?key={key}' if remote else '')
    print(f'Lucere AFV1 Trainer at {url}', flush=True)
    if remote:
        print(f'Remote access is on: the program listens on every network address of this machine, port {port}.\n'
              f'From another computer open  http://<address of this machine>:{port}/?key={key}\n'
              f'or the address your provider gives for port {port}, with  /?key={key}  at the end.\n'
              'Whoever has the key can use the program, so keep the address to yourself; the key changes at every start.\n'
              'Over plain http the key is not encrypted on the way: prefer an https address or an SSH tunnel.', flush=True)
    print('Keep this window open: closing it stops the program. A training that is still running is found again the next time you start it.', flush=True)
    if os.environ.get('LUCERE_NO_WINDOW') != '1':
        threading.Timer(0.5, open_window, [url]).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
