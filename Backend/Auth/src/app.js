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
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="google-site-verification" content="w2EQppQUtWYfeQXzCNCt5d2VZdOAGv7Y1KqbxBK8MWM" />
        <meta name="description" content="Official authentication service for JobLystic." />
        <title>JobLystic Authentication Service</title>
        <style>
          :root { color-scheme: light; font-family: Arial, sans-serif; color: #24213a; background: #f7f6fb; }
          body { box-sizing: border-box; display: grid; min-height: 100vh; margin: 0; padding: 24px; place-items: center; }
          main { box-sizing: border-box; width: min(100%, 560px); padding: 36px; border: 1px solid #e4e1ee; border-radius: 16px; background: #fff; }
          .eyebrow { color: #5b3df5; font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
          h1 { margin: 12px 0; font-size: clamp(26px, 5vw, 36px); }
          p { color: #5e5a78; line-height: 1.6; }
          a { display: inline-flex; margin-top: 12px; padding: 12px 18px; border-radius: 8px; color: #fff; background: #5b3df5; font-weight: 700; text-decoration: none; }
          a:focus-visible { outline: 3px solid #a99bff; outline-offset: 3px; }
          @media (max-width: 480px) { main { padding: 24px; } }
        </style>
      </head>
      <body>
        <main>
          <p class="eyebrow">Official JobLystic service</p>
          <h1>JobLystic account authentication</h1>
          <p>This service securely handles sign-in and account authentication for JobLystic.</p>
          <p>Google sign-in is handled by Google. This service does not provide software downloads.</p>
          <a href="https://joblystic.onrender.com/">Visit the official JobLystic app</a>
        </main>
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