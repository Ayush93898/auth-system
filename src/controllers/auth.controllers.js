import userModel from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import sessionModel from "../models/session.model.js";
import crypto from "crypto";
import { sendEmail } from "../services/email.service.js";
import { generateOTP, getOtpHTML } from "../utils/utils.js";
import otpModel from "../models/otp.model.js";

// register controller
export const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // validate fields
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // check if user already exists
    const existingUser = await userModel.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          existingUser.email === email
            ? "Email already registered"
            : "Username already taken",
      });
    }

    // hash password
    const hashPassword = await bcrypt.hash(password, 10);

    // create user
    const user = await userModel.create({
      username,
      email,
      password: hashPassword,
    });

    // as user is registered, so have to generate the otp
    const otp = generateOTP();
    const html = getOtpHTML(otp, username);

    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    await otpModel.create({
      email,
      user: user._id,
      otpHash,
    });

    // send email
    await sendEmail(email, "OTP Verification", `Your OTP code is ${otp}`, html);

    // send response
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.username,
        email: user.email,
        verified: user.verified,
      },
    });
  } catch (error) {
    console.error("Register error:", error.message);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. validate fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // 2. check if user exists
    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // check user is verified or not
    if (!user.verified) {
      return res.status(401).json({
        message: "Email not verified",
      });
    }

    // 3. compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password", // same message — don't reveal which field is wrong
      });
    }

    // 4. generate refresh token
    const refreshToken = jwt.sign(
      { id: user._id, email: user.email },
      config.JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );

    // 5. hash refresh token using crypto
    const refreshTokenHash = crypto
      .createHmac("sha256", config.JWT_SECRET)
      .update(refreshToken)
      .digest("hex");

    // 6. save session in DB
    const session = await sessionModel.create({
      user: user._id,
      refreshTokenHash,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      revoked: false,
    });

    // 7. generate access token
    const accessToken = jwt.sign(
      { id: user._id, sessionId: session._id },
      config.JWT_SECRET,
      { expiresIn: "15m" },
    );

    // 8. set refresh token in cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // 9. send response
    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        message: "token not found",
      });
    }

    const decoded = jwt.verify(token, config.JWT_SECRET);
    // console.log(decoded)
    const user = await userModel.findById(decoded.id).select("-password");
    // console.log(user)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    // jwt.verify throws if token is invalid/expired
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({
        message: "Refresh token not found",
      });
    }

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET);

    const refreshTokenHash = crypto
      .createHmac("sha256", config.JWT_SECRET)
      .update(refreshToken)
      .digest("hex");

    const session = await sessionModel.findOne({
      refreshTokenHash,
      revoked: false,
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "Invalid session",
      });
    }

    // generate both access and refresh token(as 7 days ke lia pada rahega , still got a chance for manipulation)
    const accessToken = jwt.sign({ id: decoded.id }, config.JWT_SECRET, {
      expiresIn: "15m",
    });

    const newRefreshToken = jwt.sign({ id: decoded.id }, config.JWT_SECRET, {
      expiresIn: "7d",
    });

    const newRefreshTokenHash = crypto
      .createHmac("sha256", config.JWT_SECRET)
      .update(newRefreshToken)
      .digest("hex");

    session.refreshTokenHash = newRefreshTokenHash;
    session.updatedAt = Date.now();
    await session.save();

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true, // cleint side par js cookies ke ander jo bhi data hai wo un-readable hogya
      secure: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      message: "Access token refreshed successfully",
      accessToken,
    });
  } catch (error) {
    console.error("RefreshToken error:", error.message);
    res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token",
    });
  }
};

export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(400).json({
        message: "Refresh token not found",
      });
    }

    // rehash the refresh token using crypto
    const refreshTokenHash = crypto
      .createHmac("sha256", config.JWT_SECRET)
      .update(refreshToken)
      .digest("hex");

    // directly find and delete the session
    const session = await sessionModel.findOne({
      refreshTokenHash,
      revoked: false,
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "Invalid session",
      });
    }

    session.revoked = true;
    await session.save();

    // clear cookie
    res.clearCookie("refreshToken", {
      httpOnly: true,
      sameSite: "strict",
    });

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error.message);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const logoutAll = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(400).json({
        message: "Refresh token not found",
      });
    }

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET);
    await sessionModel.updateMany(
      { user: decoded.id, revoked: false },
      { revoked: true },
    );

    res.clearCookie("refreshToken", {
      httpOnly: true,
      sameSite: "strict",
    });
    res.status(200).json({
      success: true,
      message: "Logout from all devices successfully",
    });
  } catch (error) {
    console.error("Logout error:", error.message);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { otp, email } = req.body;
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

    const isOtpExistInDb = await otpModel.findOne({ email, otpHash });
    if (!isOtpExistInDb) {
      return res.status(400).json({
        message: "Invalid OTP",
      });
    }

    const user = await userModel.findByIdAndUpdate(isOtpExistInDb.user, {
      verified: true,
    });
    await otpModel.deleteMany({
      user: isOtpExistInDb.user,
    });

    return res.status(200).json({
      message: "Email verified successfully",
      user: {
        username: user.username,
        email: user.email,
        verified: user.verified,
      },
    });
  } catch (error) {
    console.error("Logout error:", error.message);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
