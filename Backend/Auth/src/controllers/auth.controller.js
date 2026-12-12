import AuthModel from '../models/auth.models.js'
import bcrypt from 'bcrypt'
import JWT from 'jsonwebtoken'
import Config from '../config/config.js'
import crypto from 'crypto';
import { PublishToQueue } from '../brokers/rabbitmq.js'
import sendEmail from '../utils/email.js'
import { CreateAiAccessToken } from '../utils/aiAccessToken.js'

const authCookieOptions = {
  httpOnly: true,
  secure: Config.COOKIE_SECURE,
  sameSite: Config.COOKIE_SAME_SITE,
  path: '/'
}

const LEGACY_DEFAULT_PROFILE_IMAGE = 'https://www.vecteezy.com/free-vector/default-profile-picture'

/**
 * Registers a new user with email and hashed password, issues a JWT auth cookie.
 *
 * @param {import('express').Request} req - Express request with email, password, and Fullname in body.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON response with registration status and created user.
 */
export async function RegisterUser(req, res) {
  try {
    const { email, password } = req.body
    const { firstname, lastname } = req.body.Fullname

    const isUserExist = await AuthModel.findOne({ email })
    if (isUserExist) {
      return res.status(401).json({
        msg: "Email is Already Registered"
      })
    }
    const newuser = await AuthModel.create({
      email,
      password: await bcrypt.hash(password, 10),
      Fullname: {
        firstname,
        lastname
      }
    })
    const token = JWT.sign({
      id: newuser._id,
      email,
      Fullname: { firstname, lastname },
      profileImage: newuser.profileImage
    }, Config.JWT_SECRET)

    await PublishToQueue('user_registered', {
      email: newuser.email,
      Fullname: newuser.Fullname
    })
    res.cookie("token", token, authCookieOptions)
    return res.status(201).json({
      msg: "User Register Successfully",
      aiAccessToken: CreateAiAccessToken(newuser),
      user: {
        id: newuser._id,
        email: newuser.email,
        Fullname: newuser.Fullname,
        profileImage: newuser.profileImage
      }
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({
      msg: "Internal server error",
      error: err
    })
  }
}

/**
 * Authenticates user credentials, generates a signed JWT, and sets an HTTP-only auth cookie.
 *
 * @param {import('express').Request} req - Express request with email and password in body.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON response with authentication status and user details.
 */
export async function LoginUser(req, res) {
  try {
    const { email, password } = req.body

    const isUserValid = await AuthModel.findOne({ email })
    if (!isUserValid) {
      return res.status(400).json({
        msg: "Password is inValid"
      })
    }
    const IsPasswordValid = await bcrypt.compare(password, isUserValid.password)
    if (!IsPasswordValid) {
      return res.status(400).json({
        msg: "Password is Invalid"
      })
    }

    const token = JWT.sign({
      id: isUserValid._id,
      email,
      Fullname: {
        firstname: isUserValid.Fullname.firstname,
        lastname: isUserValid.Fullname.lastname
      },
      profileImage: isUserValid.profileImage
    }, Config.JWT_SECRET)

    await PublishToQueue('user_logged_in', {
      email: isUserValid.email,
      Fullname: isUserValid.Fullname
    })
    res.cookie('token', token, authCookieOptions)

    return res.status(200).json({
      msg: "User Logged in Successfully",
      aiAccessToken: CreateAiAccessToken(isUserValid),
      user: {
        id: isUserValid._id,
        email: isUserValid.email,
        Fullname: isUserValid.Fullname,
        profileImage: isUserValid.profileImage
      }
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({
      msg: 'Internel server error',
      error: err
    })
  }
}

/**
 * Logs out the authenticated user by clearing the JWT token cookie.
 *
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON response confirming logout.
 */
export async function LogoutUser(req, res) {
  try {
    res.clearCookie("token", authCookieOptions)
    return res.status(200).json({
      msg: "Logout Successfully"
    })
  } catch (err) {
    return res.status(500).json({
      msg: "internal server error",
      error: err
    })
  }
}

/**
 * Handles Google OAuth callback, finds or provisions a user, sets a JWT cookie, and redirects to client.
 *
 * @param {import('express').Request} req - Express request containing Passport user profile.
 * @param {import('express').Response} res - Express response redirecting to frontend or returning error.
 * @returns {Promise<import('express').Response|void>} Redirects to frontend or returns error response.
 */
export async function GoogleAuthCallback(req, res) {
  try {
    const user = req.user
    const frontendUrl = (Config.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '')

    if (!user.emails?.[0]?.value) {
      return res.status(400).json({
        msg: "Google Account Did not Provide an Email Address"
      })
    }
    if (!user.id) {
      return res.status(400).json({
        msg: "Google Account Did not Provide an ID"
      })
    }

    const isUserExist = await AuthModel.findOne({
      $or: [
        { email: user.emails[0].value },
        { googleid: user.id }
      ]
    })

    if (isUserExist) {
      const googleProfileImage = user.photos?.[0]?.value
      if (
        googleProfileImage
        && (!isUserExist.profileImage || isUserExist.profileImage === LEGACY_DEFAULT_PROFILE_IMAGE)
      ) {
        isUserExist.profileImage = googleProfileImage
        await isUserExist.save()
      }

      const token = JWT.sign({
        id: isUserExist._id,
        email: isUserExist.email,
        Fullname: {
          firstname: isUserExist.Fullname.firstname,
          lastname: isUserExist.Fullname.lastname
        },
        profileImage: isUserExist.profileImage
      }, Config.JWT_SECRET, {
        expiresIn: '1d'
      })

      res.cookie("token", token, {
        ...authCookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
      })
      await PublishToQueue('user_logged_in', {
        email: isUserExist.email,
        Fullname: isUserExist.Fullname
      })
      return res.redirect(`${frontendUrl}/#ai_token=${encodeURIComponent(CreateAiAccessToken(isUserExist))}`)
    }

    const newUser = await AuthModel.create({
      googleid: user.id,
      email: user.emails[0].value,
      Fullname: {
        firstname: user.name.givenName,
        lastname: user.name.familyName
      },
      profileImage: user.photos?.[0]?.value
    })

    const token = JWT.sign({
      id: newUser._id,
      email: newUser.email,
      Fullname: {
        firstname: newUser.Fullname.firstname,
        lastname: newUser.Fullname.lastname
      },
      profileImage: newUser.profileImage
    }, Config.JWT_SECRET, {
      expiresIn: '1d'
    })

    res.cookie("token", token, {
      ...authCookieOptions,
      maxAge: 24 * 60 * 60 * 1000,
    })

    await PublishToQueue('user_registered', {
      email: newUser.email,
      Fullname: newUser.Fullname
    })
    return res.redirect(`${frontendUrl}/#ai_token=${encodeURIComponent(CreateAiAccessToken(newUser))}`)
  } catch (err) {
    console.error(err)
    return res.status(500).json({
      msg: "Internal Server Error",
      error: err
    })
  }
}

/**
 * Fetches the currently authenticated user's profile using decoded token identity.
 *
 * @param {import('express').Request} req - Express request with decoded user token.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON response containing user profile.
 */
export async function GetMe(req, res) {
  try {
    const user = await AuthModel.findOne({ email: req.user.email })
    if (!user) {
      return res.status(400).json({
        msg: "User Not Found"
      })
    }

    return res.status(200).json({
      msg: "User Fetched Successfully",
      aiAccessToken: CreateAiAccessToken(user),
      user: {
        id: user._id,
        email: user.email,
        Fullname: user.Fullname,
        profileImage: user.profileImage
      }
    })
  } catch (err) {
    return res.status(500).json({
      msg: "Internal Server Error",
      error: err.error
    })
  }
}

export function GetAiSession(req, res) {
  return res.status(200).json({
    user: {
      id: req.user.id,
      email: req.user.email,
      Fullname: req.user.Fullname,
      profileImage: req.user.profileImage
    }
  })
}

/**
 * Updates profile details (name, password, profile image) for an authenticated user.
 *
 * @param {import('express').Request} req - Express request with update fields and cookies.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response|void>} Sets updated token cookie or returns error JSON.
 */
export async function UpdateUser(req, res) {
  try {
    const { password, profileImage, Fullname } = req.body
    const update = {}

    if (Fullname?.firstname) {
      update['Fullname.firstname'] = Fullname.firstname.trim()
    }
    if (Fullname?.lastname) {
      update['Fullname.lastname'] = Fullname.lastname.trim()
    }
    if (password) {
      update.password = await bcrypt.hash(password, 10)
    }
    if (profileImage) {
      update.profileImage = profileImage
    }

    if (!Object.keys(update).length) {
      return res.status(400).json({ msg: "Provide at least one profile field to update" })
    }

    const user = await AuthModel.findByIdAndUpdate(req.user.id, update, {
      new: true,
      runValidators: true
    })
    if (!user) {
      return res.status(404).json({ msg: "User Not Found" })
    }

    const token = JWT.sign({
      id: user._id,
      email: user.email,
      Fullname: user.Fullname,
      profileImage: user.profileImage
    }, Config.JWT_SECRET)

    res.cookie("token", token, authCookieOptions)
    return res.status(200).json({
      msg: "Profile updated successfully",
      aiAccessToken: CreateAiAccessToken(user),
      user: {
        id: user._id,
        email: user.email,
        Fullname: user.Fullname,
        profileImage: user.profileImage
      }
    })
  } catch (err) {
    return res.status(500).json({
      msg: "Internal Server Error",
      error: err.message
    })
  }
}

/**
 * Initiates password recovery by creating a hashed 6-digit OTP and emailing it to the user.
 *
 * @param {import('express').Request} req - Express request containing target email in body.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON status of OTP dispatch.
 */
export async function ForgetPassword(req, res) {
  const { email } = req.body
  try {
    const user = await AuthModel.findOne({ email })
    if (!user) {
      return res.status(404).json({
        msg: "There is no Account with this email"
      })
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const Otphash = await bcrypt.hash(otp, 10)
    user.resetPasswordOTP = Otphash
    user.resetPasswordOTPExpires = Date.now() + 10 * 60 * 1000
    await user.save()

    await sendEmail(
      user.email,
      "JobLystic password reset code",
      `Your JobLystic password reset code is ${otp}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#18181b">
        <h1 style="color:#6d28d9;margin-bottom:8px">JobLystic</h1>
        <h2>Password reset code</h2>
        <p>Use this code to reset your JobLystic password:</p>
        <p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#6d28d9">${otp}</p>
        <p>This code expires in 10 minutes. If you did not request a password reset, you can ignore this email.</p>
        <p style="color:#71717a;font-size:13px">JobLystic — build your career with confidence.</p>
      </div>`,
    )
    return res.status(200).json({
      msg: "Otp Sent to email"
    })
  } catch (err) {
    return res.status(500).json({
      msg: "Internal server Error",
      error: err.message
    })
  }
}

/**
 * Verifies that the supplied reset OTP matches the hashed OTP and has not expired.
 *
 * @param {import('express').Request} req - Express request containing email and OTP.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON confirmation of OTP validity.
 */
export async function VerifyOtp(req, res) {
  const { email, otp } = req.body
  try {
    const user = await AuthModel.findOne({ email })

    if (!user || !user.resetPasswordOTP || !user.resetPasswordOTPExpires) {
      return res.status(400).json({
        msg: "invalid or expire token"
      })
    }
    const isOtpValid = await bcrypt.compare(otp, user.resetPasswordOTP)

    if (!isOtpValid) {
      return res.status(401).json({
        msg: "Invalid Otp"
      })
    }

    if (user.resetPasswordOTPExpires.getTime() < Date.now()) {
      return res.status(400).json({
        msg: "Otp Expired"
      })
    }
    return res.status(200).json({
      msg: "Otp Verified successfully"
    })
  } catch (err) {
    return res.status(500).json({
      msg: "Internal server Error",
      error: err.message
    })
  }
}

/**
 * Resets user password to the newly provided password and clears active OTP tokens.
 *
 * @param {import('express').Request} req - Express request containing email and newpassword.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<import('express').Response>} JSON confirmation of password update.
 */
export async function ResetPassword(req, res) {
  const { email, otp, newpassword } = req.body
  try {
    const user = await AuthModel.findOne({ email })
    if (!user || !user.resetPasswordOTP || !user.resetPasswordOTPExpires) {
      return res.status(401).json({
        msg: "invalid or expire token"
      })
    }

    const isOtpValid = await bcrypt.compare(otp, user.resetPasswordOTP)
    if (!isOtpValid) {
      return res.status(401).json({
        msg: "Invalid Otp"
      })
    }

    if (user.resetPasswordOTPExpires.getTime() < Date.now()) {
      return res.status(400).json({
        msg: "Otp Expired"
      })
    }

    const newpasswordHash = await bcrypt.hash(newpassword, 10)
    user.password = newpasswordHash
    user.resetPasswordOTP = undefined
    user.resetPasswordOTPExpires = undefined
    await user.save()

    return res.status(200).json({
      msg: "Password Reset Successfully"
    })
  } catch (err) {
    return res.status(500).json({
      msg: "Internal Server Error",
      error: err.message
    })
  }
}