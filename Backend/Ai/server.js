
/**
 * Server entrypoint for the AI Microservice.
 * Connects to MongoDB and starts Express HTTP server on port 3002.
 */

import app from './src/app.js'
import ConnenctToDB from './src/db/db.js'
import { createServer } from 'node:http'
import { initializeSocket } from './src/socket/Socket.js'

const server = createServer(app)

initializeSocket(server)

try {
  await ConnenctToDB()

  const port = process.env.PORT || 3002
  server.listen(port, () => {
    console.log(`Server running on port ${port}`)
  })
} catch (error) {
  console.error('MongoDB connection failed:', error.message)
  process.exit(1)
}
