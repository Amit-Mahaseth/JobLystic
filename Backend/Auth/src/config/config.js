import {config as dotenvConfig} from 'dotenv'

dotenvConfig()

const _Config={
    MONGO_URI:process.env.MONGO_URI,
    JWT_SECRET:process.env.JWT_SECRET,
    GOOGLE_CLIENT_ID:process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET:process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_CALLBACK_URL:process.env.GOOGLE_CALLBACK_URL,
    FRONTEND_URL:(process.env.FRONTEND_URL || (process.env.NODE_ENV === 'production'
        ? 'https://joblystic.onrender.com'
        : 'http://localhost:5173')).replace(/\/+$/, ''),
    EMAIL_USER:process.env.EMAIL_USER,
    GOOGLE_REFRESH_TOKEN:process.env.GOOGLE_REFRESH_TOKEN,
    RABBITMQ_URI:process.env.RABBITMQ_URI,
    COOKIE_SECURE:process.env.NODE_ENV === 'production'
        ? process.env.COOKIE_SECURE !== 'false'
        : false,
    COOKIE_SAME_SITE:process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax'),

    
}

export default _Config
