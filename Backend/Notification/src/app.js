import express from 'express'

/**
 * Express application instance for the Notification worker service.
 */
const app = express()

app.get(['/','/health'], (_req, res) => {
  res.status(200).json({ status: 'ok' })
})

export default app