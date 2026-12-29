import { createService } from './service'
import { roomPort } from '../src/core/protocol'

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || roomPort)
const origins = process.env.ALLOWED_ORIGINS?.split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const server = createService({ host, port, origins })
try {
  const bind = await server.listen()
  console.log('风港行动 · 联机房间已就绪 ws://' + host + ':' + bind + '/rooms')
  const close = async () => {
    await server.stop()
    process.exitCode = 0
  }
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
} catch (err) {
  await server.stop()
  throw err
}
