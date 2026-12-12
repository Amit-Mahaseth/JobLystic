import express from 'express'
import cookieParser from 'cookie-parser'
import AuthRoutes from '../src/routes/auth.routes.js'
import passport from 'passport'
import { Strategy as GoogleStrategy } from 'passport-google-oauth20'
import config from '../src/config/config.js'
import cors from 'cors'

/**
 * Express application instance for the Auth microservice.
 * Configured with body parsers, cookie parser, CORS, Passport Google OAuth strategy, and auth routes.
 */
const app = express()

app.use(cookieParser())
app.use(express.json({ limit: '3mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true)
      return
    }

    const allowedOrigins = new Set([
      config.FRONTEND_URL,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'https://joblystic.onrender.com',
    ].filter(Boolean).map((value) => value.replace(/\/+$/, '')))

    callback(null, allowedOrigins.has(origin.replace(/\/+$/, '')))
  },
  credentials: true
}))
app.use(passport.initialize())
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="google-site-verification" content="w2EQppQUtWYfeQXzCNCt5d2VZdOAGv7Y1KqbxBK8MWM" />
        <title>JobLystic Auth Service</title>
      </head>
      <body>
        <h1>JobLystic Authentication Service</h1>
      </body>
    </html>
  `)
})

app.use('/api/auth', AuthRoutes)

passport.use(new GoogleStrategy({
  clientID: config.GOOGLE_CLIENT_ID,
  clientSecret: config.GOOGLE_CLIENT_SECRET,
  callbackURL: config.GOOGLE_CALLBACK_URL,
}, (accessToken, refreshToken, profile, done) => {
  return done(null, profile);

}));

export default app