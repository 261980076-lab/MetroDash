"""Run from the project root using Python 3.10+ with Playwright and Chromium."""
from pathlib import Path
from http.server import ThreadingHTTPServer
import json, threading, tempfile, sys, os
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('Backend').resolve()))
import server

out=Path('Build/Checks')
out.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(dir='Build') as folder, sync_playwright() as pw:
 server.DB=Path(folder)/'isolated.sqlite3'
 server.init_db()
 class Quiet(server.Handler):
  def log_message(self,*_): pass
 service=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
 threading.Thread(target=service.serve_forever,daemon=True).start()
 root='http://127.0.0.1:%s/' % service.server_port
 def call(url,key='1'*64,data=None):
  req=Request(root+'api/'+url,data=json.dumps(data).encode() if data is not None else None,
    headers={'X-Metro-Guest':key,'Content-Type':'application/json'})
  try:
   with urlopen(req) as res: return res.status,json.load(res)
  except HTTPError as e: return e.code,None
 run={'id':'1'*32,'metres':400,'coins':100,'difficulty':1}
 assert call('runs',data=run)==(201,{'saved':True,'score':700})
 assert call('runs',data=run)==(200,{'saved':False,'score':700})
 assert call('profile')[1]['runs']==1
 assert call('profile',key='')[0]==401
 assert call('runs',data=dict(run,coins=-50))[0]==400
 assert call('runs',data=dict(run,score=9800))[0]==400
 assert call('runs',key='2'*64,data=dict(run,difficulty=2))[1]['score']==900
 assert call('leaderboard')[1]=={'mine':2,'scores':[900,700]}
 print('Score validation, guest separation, ordering and retry passed')
 b=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl' if '--cpu' in sys.argv else '--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':960,'height':540})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(root,wait_until='domcontentloaded')
 p.wait_for_function("!document.querySelector('#status')",timeout=30000)
 p.wait_for_function('board && board.scores[0]===900')
 p.screenshot(path=str(out/'home.png'))
 if '--cpu' in sys.argv: assert p.evaluate('!gl')
 print('Rendering with', p.evaluate("gl?'WebGL':'CPU'"))
 assert p.evaluate('game.wallet')==500
 p.mouse.click(237,399)
 p.wait_for_function('game.mode===1')
 p.keyboard.press('ArrowRight');p.wait_for_function('game.runnerX>3')
 p.keyboard.press('p');assert p.evaluate('game.mode')==2
 p.keyboard.press('p');p.keyboard.press('ArrowUp');p.wait_for_function('game.foot>0')
 p.keyboard.press('ArrowDown');p.wait_for_function('game.slide>0')
 p.keyboard.press('ArrowLeft');p.wait_for_function('game.mode===3',timeout=45000)
 p.wait_for_function('pending.length===0 && board.mine>0 && game.deadTime>.4',timeout=30000)
 print('Real animation, Play, lane, pause, jump, slide, collision and score sync passed')
 p.keyboard.press('Enter');assert p.evaluate('game.mode')==1
 p.keyboard.press('Escape');p.mouse.click(480,403);assert p.evaluate('game.mode')==0
 p.mouse.click(372,399);assert p.evaluate('game.mode')==4
 p.mouse.click(381,249);assert p.evaluate('game.previewAvatar')==1
 p.mouse.click(271,310);assert p.evaluate('game.mode===4 && game.avatar===0')
 p.screenshot(path=str(out/'nova.png'))
 p.evaluate('game.wallet=1000')
 p.mouse.click(271,310)
 assert p.evaluate('game.mode===0 && game.avatar===1 && game.wallet===0')
 p.reload(wait_until='domcontentloaded')
 p.wait_for_function("!document.querySelector('#status')")
 assert p.evaluate('game.wallet===0 && game.avatar===1 && game.characters===3')
 p.mouse.click(67,34);p.wait_for_function('game.mode===8 && board!==null')
 p.screenshot(path=str(out/'top.png'))
 print('Retry, pause exit, insufficient funds, purchase, save and leaderboard passed')
 p.keyboard.press('Escape')
 p.set_viewport_size({'width':390,'height':844})
 p.wait_for_function('game.height>850')
 p.evaluate('game.avatar=0;game.Home()')
 p.wait_for_timeout(500)
 p.screenshot(path=str(out/'mobile.png'))
 p.mouse.click(155,729)
 p.wait_for_function('game.mode===1')
 p.mouse.move(100,444);p.mouse.down();p.mouse.move(260,445);p.mouse.up()
 p.wait_for_function('game.runnerX>3')
 p.keyboard.press('Escape');p.evaluate('game.Home()')
 print('Portrait menu and right swipe passed')
 p.wait_for_function('pending.length===0 && !syncing',timeout=30000)
 offline=b.new_page(viewport={'width':760,'height':560})
 offline.on('pageerror',lambda e: errors.append(str(e)))
 offline.set_content(Path('Build/MetroDash.html').read_text())
 offline.wait_for_function("!document.querySelector('#status') && game.wallet===500 && !hosted")
 offline.keyboard.press('Enter')
 offline.wait_for_function('game.distance>2')
 offline.keyboard.press('Escape')
 assert offline.evaluate('game.mode===2 && (!gl || gl.getError()===0)')
 print('Standalone HTML with no server passed')
 assert not errors, errors
 b.close()
 service.shutdown()
