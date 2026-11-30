/**
 * Server entrypoint for the Notification Microservice worker.
 * Connects to RabbitMQ, starts queue consumers, and starts Express HTTP server on port 3001.
 */
import app from './src/app.js'
import { ConnectToRabbitMQ } from './src/brokers/rabbitmq.js'
import StartListener from './src/brokers/listener.js'

try {
  await ConnectToRabbitMQ()
  await StartListener()

  const port = process.env.PORT || 3001
  app.listen(port, () => {
    console.log(`Notification service listening on port ${port}`)
  })
} catch (error) {
  console.error('Notification service startup failed:', error)
  process.exit(1)
}
