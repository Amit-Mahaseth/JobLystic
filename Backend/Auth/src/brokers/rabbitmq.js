import amqp from 'amqplib'
import Config from '../config/config.js'

let connection
let channel
let connectionPromise

/**
 * Establishes a connection to the RabbitMQ broker and opens an AMQP channel.
 *
 * @returns {Promise<void>}
 */
export async function ConnectToRabbitMQ() {
  if (channel) return
  if (connectionPromise) return connectionPromise

  const pendingConnection = (async () => {
    if (!connection) {
      const activeConnection = await amqp.connect(Config.RABBITMQ_URI)
      connection = activeConnection

      activeConnection.on('error', (error) => {
        console.error('RabbitMQ connection error:', error.message)
      })

      activeConnection.on('close', () => {
        if (connection !== activeConnection) return
        connection = null
        channel = null
        console.error('RabbitMQ connection closed.')
      })
    }

    const activeConnection = connection
    const activeChannel = await activeConnection.createChannel()
    channel = activeChannel

    activeChannel.on('error', (error) => {
      console.error('RabbitMQ channel error:', error.message)
      if (channel === activeChannel) channel = null
    })

    activeChannel.on('close', () => {
      if (channel === activeChannel) channel = null
    })
  })()

  connectionPromise = pendingConnection
  try {
    await pendingConnection
  } finally {
    if (connectionPromise === pendingConnection) connectionPromise = null
  }
}

/**
 * Publishes a JSON serializable message to a named durable RabbitMQ queue.
 *
 * @param {string} queueName - Name of the target queue.
 * @param {Object} message - Payload to publish to the queue.
 * @returns {Promise<void>}
 */
export async function PublishToQueue(queueName, message) {
  if (!channel) {
    await ConnectToRabbitMQ()
  }
  const activeChannel = channel
  await activeChannel.assertQueue(queueName, { durable: true })
  activeChannel.sendToQueue(
    queueName,
    Buffer.from(JSON.stringify(message)),
    { persistent: true }
  )
}

/**
 * Subscribes to messages on a durable RabbitMQ queue and invokes a callback with the parsed JSON payload.
 *
 * @param {string} queueName - Name of the queue to consume from.
 * @param {function(Object): Promise<void>|void} callback - Handler called when a message is received.
 * @returns {Promise<void>}
 */
export async function SubsCribeToQueue(queueName, callback) {
  if (!channel) {
    await ConnectToRabbitMQ()
  }
  channel.assertQueue(queueName, { durable: true })
  channel.consume(queueName, (msg) => {
    callback(JSON.parse(msg.content.toString()))
    channel.ack(msg)
  })
}