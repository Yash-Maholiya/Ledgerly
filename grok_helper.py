"""Run with Python 3.10+ on the same computer as Ledgerly. Ctrl+C stops it."""
import getpass
import http.client
import json
import os
import secrets
from http.server import BaseHTTPRequestHandler, HTTPServer

ORIGIN = 'https://yash-maholiya.github.io'
HOST = '127.0.0.1'
PORT = 4181

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def allowed(self):
        return (self.path == '/scan' and self.headers.get('Host') == f'{HOST}:{PORT}'
                and self.headers.get('Origin') == ORIGIN)

    def reply(self, code, data=b''):
        self.send_response(code)
        if self.allowed():
            self.send_header('Access-Control-Allow-Origin', ORIGIN)
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204 if self.allowed() else 403)

    def do_POST(self):
        if not self.allowed() or not secrets.compare_digest(
                self.headers.get('Authorization','').encode(), ('Bearer '+self.server.pin).encode()):
            return self.reply(403)
        try:
            size = int(self.headers.get('Content-Length',0))
            if not 0 < size <= 10_000_000:
                return self.reply(413)
            req = json.loads(self.rfile.read(size))
            image, prompt = req['input'][0]['content']
            url, text = image['image_url'], prompt['text']
            if not url.startswith('data:image/jpeg;base64,') or not isinstance(text,str) or len(text)>3000:
                return self.reply(400)
        except (ValueError, IndexError, TypeError, KeyError, AttributeError):
            return self.reply(400)
        body = {'model':'grok-4.7','store':False,'input':[{'role':'user','content':[
            {'type':'input_image','image_url':url,'detail':'high'},
            {'type':'input_text','text':text}]}]}
        conn = http.client.HTTPSConnection('api.grok.com',timeout=150)
        try:
            conn.request('POST','/v1/responses',json.dumps(body),{
                'Authorization':'Bearer '+self.server.key,'Content-Type':'application/json'})
            response = conn.getresponse()
            print('Grok response status', response.status)
            self.reply(response.status if 200 <= response.status < 300 or response.status >= 400 else 502,
                       response.read() if response.status == 200 else b'')
        except (OSError,http.client.HTTPException):
            self.reply(502)
        finally:
            conn.close()

if __name__ == '__main__':
    with HTTPServer((HOST,PORT), Handler) as server:
        server.key = os.environ.get('XAI_API_KEY') or getpass.getpass('Grok API key (hidden): ').strip()
        if not server.key:
            raise SystemExit('A key is required.')
        server.pin = secrets.token_hex(8)
        print('Open',ORIGIN+'/Ledgerly/','and select Scan > Grok AI > Private laptop helper.')
        print('Pairing code:',server.pin,'  Keep this window open. Press Ctrl+C to stop.')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
