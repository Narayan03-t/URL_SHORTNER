import User from "../models/user.model.js";
import { ConflictError } from "../utils/errorHandler.js";

export const findUserByEmail = async (email) => {
  return await User.findOne({ email: email.toLowerCase() });
};

export const findUserByEmailWithPassword = async (email) => {
  return await User.findOne({ email: email.toLowerCase() }).select("+password");
};

export const findUserById = async (id) => {
  return await User.findById(id);
};

export const createUser = async (name, email, password) => {
  try {
    const newUser = new User({ name, email: email.toLowerCase(), password });
    await newUser.save();
    return newUser;
  } catch (err) {
    if (err.code === 11000) {
      throw new ConflictError("An account with this email already exists", "USER_EXISTS");
    }
    throw err;
  }
};
