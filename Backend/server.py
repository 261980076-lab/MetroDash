"""Metro Dash private score service. No third-party dependencies."""
import argparse
from contextlib import contextmanager
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import sqlite3
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DB = Path(__file__).with_name("scores.sqlite3")


@contextmanager
def database():
    db = sqlite3.connect(DB, timeout=8)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def init_db():
    with database() as db:
        db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS players (
                player_id INTEGER PRIMARY KEY, guest_hash TEXT UNIQUE NOT NULL);
            CREATE TABLE IF NOT EXISTS runs (
                player_id INTEGER NOT NULL REFERENCES players(player_id),
                event TEXT NOT NULL, metres INTEGER NOT NULL, coins INTEGER NOT NULL,
                difficulty INTEGER NOT NULL, score INTEGER NOT NULL, created INTEGER NOT NULL,
                PRIMARY KEY (player_id, event));
            CREATE INDEX IF NOT EXISTS per_player_best ON runs(player_id,score DESC);
        """)


def score_run(entry):
    if not isinstance(entry, dict) or set(entry) != {'id', 'metres', 'coins', 'difficulty'}:
        raise ValueError()
    if not isinstance(entry['id'],str) or not re.fullmatch('[a-f0-9]{32}',entry['id']):
        raise ValueError()
    m, c, d = entry['metres'], entry['coins'], entry['difficulty']
    if any(type(k) is not int for k in (m, c, d)):
        raise ValueError()
    if not 0 <= m <= 10000000 or not 0 <= c <= (m+10)*6 or c%10 or d not in (0,1,2):
        raise ValueError()
    return m*(2+d)//2 + c


class Handler(BaseHTTPRequestHandler):
    server_version = 'MetroDash'
    def respond(self, status, data, mime='application/json'):
        if mime == 'application/json':
            data = json.dumps(data, separators=(',',':')).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass  # A client can close the tab after the transaction commits.

    def player(self, db):
        secret = self.headers.get('X-Metro-Guest','')
        if not re.fullmatch('[a-f0-9]{64}', secret):
            self.respond(401, {'error':'guest key required'})
            return None
        key = hashlib.sha256(secret.encode()).hexdigest()
        db.execute('INSERT OR IGNORE INTO players(guest_hash) VALUES (?)',(key,))
        return db.execute('SELECT player_id FROM players WHERE guest_hash=?',(key,)).fetchone()[0]

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ('/', '/MetroDash.html'):
            file = ROOT/'Build'/'MetroDash.html'
            if not file.is_file():
                return self.respond(404, {'error':'build missing'})
            return self.respond(200,file.read_bytes(),'text/html; charset=utf-8')
        if path == '/api/health':
            return self.respond(200, {'ok':True})
        if path not in ('/api/leaderboard','/api/profile'):
            return self.respond(404, {'error':'not found'})
        with database() as db:
            pid = self.player(db)
            if pid is None:
                return
            if path == '/api/profile':
                stats = dict(db.execute('''SELECT count(*) AS runs,coalesce(max(score),0) AS best,
                    coalesce(max(metres),0) AS distance,coalesce(sum(coins),0) AS collected
                    FROM runs WHERE player_id=?''',(pid,)).fetchone())
                stats['recent']=[dict(r) for r in db.execute('''SELECT metres,coins,difficulty,score,created
                    FROM runs WHERE player_id=? ORDER BY created DESC,rowid DESC LIMIT 20''',(pid,))]
                return self.respond(200,stats)
            rows = db.execute('''WITH best AS (SELECT player_id,MAX(score) AS score FROM runs GROUP BY player_id),
                ranked AS (SELECT player_id,score,ROW_NUMBER() OVER (ORDER BY score DESC,player_id) AS place FROM best)
                SELECT * FROM ranked WHERE place<=5 OR player_id=? ORDER BY place''',(pid,)).fetchall()
            return self.respond(200,{'scores':[r['score'] for r in rows[:5]],
                'mine':next((r['place'] for r in rows if r['player_id']==pid),0)})

    do_HEAD=do_GET

    def do_POST(self):
        if urlsplit(self.path).path != '/api/runs':
            return self.respond(404,{'error':'not found'})
        try:
            size = int(self.headers.get('Content-Length','-1'))
            if self.headers.get_content_type() != 'application/json' or not 0 < size <= 1024:
                raise ValueError()
            entry = json.loads(self.rfile.read(size))
            score = score_run(entry)
        except (ValueError,TypeError,RecursionError):
            return self.respond(400,{'error':'invalid run'})
        with database() as db:
            pid = self.player(db)
            if pid is None:
                return
            saved = db.execute('INSERT OR IGNORE INTO runs VALUES (?,?,?,?,?,?,?)',
                (pid,entry['id'],entry['metres'],entry['coins'],entry['difficulty'],score,int(time.time())))
            fresh = saved.rowcount == 1
            stored = db.execute('SELECT score FROM runs WHERE player_id=? AND event=?',(pid,entry['id'])).fetchone()[0]
        self.respond(201 if fresh else 200,{'saved':fresh,'score':stored})


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=3000)
    options=parser.parse_args()
    init_db()
    print('Metro Dash on http://%s:%d' % (options.host,options.port), flush=True)
    ThreadingHTTPServer((options.host,options.port), Handler).serve_forever()
