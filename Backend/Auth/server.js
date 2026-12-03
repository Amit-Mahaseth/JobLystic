/**
 * Server entrypoint for the Auth Microservice.
 * Connects to MongoDB Atlas and RabbitMQ, then starts Express HTTP server on port 3000.
 */
import dns from 'dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])

import app from './src/app.js'
import ConnectToDB from './src/db/db.js'
import { ConnectToRabbitMQ } from './src/brokers/rabbitmq.js'

try {
  await ConnectToDB()
} catch (error) {
  console.error('MongoDB connection failed:', error.message)
  process.exit(1)
}

try {
  await ConnectToRabbitMQ()
} catch (error) {
  console.error('RabbitMQ connection failed:', error.message)
  process.exit(1)
}

app.listen(process.env.PORT || 3000)
