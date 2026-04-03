import userModel from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import sessionModel from "../models/session.model.js";
import crypto from "crypto";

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

    // generate jwt
    const refreshToken = jwt.sign(
      { id: user._id, email: user.email },
      config.JWT_SECRET,
      { expiresIn: "7d" },
    );

    const hashRefreshToken = crypto
      .createHmac("sha256", config.JWT_SECRET)
      .update(refreshToken)
      .digest("hex");

    const session = await sessionModel.create({
      user: user._id,
      refreshTokenHash: hashRefreshToken,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });

    const accessToken = jwt.sign(
      { id: user._id, sessionId: session._id },
      config.JWT_SECRET,
      { expiresIn: "15m" },
    );

    // save refresh token in ccokies
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true, // cleint side par js cookies ke ander jo bhi data hai wo un-readable hogya
      secure: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // send response
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      token: accessToken,
      user: {
        id: user._id,
        name: user.username,
        email: user.email,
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
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({
      message: "Refresh token not found",
    });
  }

  const decoded = jwt.verify(refreshToken, config.JWT_SECRET);
  // generate both access and refresh token(as 7 days ke lia pada rahega , still got a chance for manipulation)
  const accessToken = jwt.sign({ id: decoded.id }, config.JWT_SECRET, {
    expiresIn: "15m",
  });

  const newRefreshToken = jwt.sign({ id: decoded.id }, config.JWT_SECRET, {
    expiresIn: "7d",
  });

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true, // cleint side par js cookies ke ander jo bhi data hai wo un-readable hogya
    secure: true,
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  res.status(200).json({
    message: "Access token refreshes successfully",
    accessToken,
  });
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
    const session = await sessionModel.findOneAndDelete({ refreshTokenHash });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "Invalid session",
      });
    }
    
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
