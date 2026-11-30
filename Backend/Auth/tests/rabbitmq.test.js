import { EventEmitter } from 'node:events'
import { expect, jest, test } from '@jest/globals'

const connections = []
const channels = []

const createConnection = () => {
  const connection = new EventEmitter()
  connection.createChannel = jest.fn(async () => {
    const channel = new EventEmitter()
    channel.assertQueue = jest.fn().mockResolvedValue(undefined)
    channel.sendToQueue = jest.fn().mockReturnValue(true)
    channels.push(channel)
    return channel
  })
  connections.push(connection)
  return connection
}

const connect = jest.fn(async () => createConnection())

await jest.unstable_mockModule('amqplib', () => ({
  default: { connect },
}))
await jest.unstable_mockModule('../src/config/config.js', () => ({
  default: { RABBITMQ_URI: 'amqps://rabbitmq.test' },
}))

const { ConnectToRabbitMQ, PublishToQueue } = await import('../src/brokers/rabbitmq.js')

test('recovers from RabbitMQ connection resets before the next publish', async () => {
  const errorLogger = jest.spyOn(console, 'error').mockImplementation(() => {})

  try {
    await ConnectToRabbitMQ()
    connections[0].emit('error', Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }))
    channels[0].emit('error', Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }))
    connections[0].emit('close')

    await PublishToQueue('user_registered', { email: 'person@example.com' })

    expect(connect).toHaveBeenCalledTimes(2)
    expect(channels[1].sendToQueue).toHaveBeenCalledWith(
      'user_registered',
      expect.any(Buffer),
      { persistent: true },
    )
  } finally {
    errorLogger.mockRestore()
  }
})
