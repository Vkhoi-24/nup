// Trạm giả lập chạy trên máy để thử kết nối: một trạm Nostr và một trạm MQTT tối giản.
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { WebSocketServer, createWebSocketStream } from 'ws'
const aedes = createRequire(import.meta.url)('aedes')()
const h = createServer(); new WebSocketServer({ server: h, handleProtocols: () => 'mqtt' }).on('connection', ws => aedes.handle(createWebSocketStream(ws))); h.listen(8201)
let n = 0; aedes.on('publish', (p, c) => { if (c) n++ })
const subs = new Map(), hit = (e, f) => (!f.kinds || f.kinds.includes(e.kind)) && Object.keys(f).filter(k => k[0] === '#').every(k => e.tags.some(t => t[0] === k[1] && f[k].includes(t[1])))
new WebSocketServer({ port: 8202 }).on('connection', ws => {
  subs.set(ws, new Map())
  ws.on('close', () => subs.delete(ws))
  ws.on('message', d => {
    const [k, a, ...r] = JSON.parse(d)
    if (k === 'REQ') { subs.get(ws).set(a, r); ws.send(JSON.stringify(['EOSE', a])) }
    else if (k === 'CLOSE') subs.get(ws).delete(a)
    else if (k === 'EVENT') { ws.send(JSON.stringify(['OK', a.id, true, ''])); for (const [w, m] of subs) for (const [id, fs] of m) if (fs.some(f => hit(a, f))) w.send(JSON.stringify(['EVENT', id, a])) }
  })
})
createServer((q, r) => { r.setHeader('access-control-allow-origin', '*'); r.end(String(n)) }).listen(8203)
console.log('sẵn sàng')
