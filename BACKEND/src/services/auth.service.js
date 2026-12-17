import {
  createUser,
  findUserByEmail,
  findUserByEmailWithPassword,
} from "../dao/user.dao.js";
import { ConflictError, UnauthorizedError } from "../utils/errorHandler.js";
import { signToken } from "../utils/helper.js";
import { validateLoginInput, validateRegisterInput } from "../utils/validators.js";

export const registerUser = async (rawName, rawEmail, rawPassword) => {
  const { name, email, password } = validateRegisterInput({
    name: rawName,
    email: rawEmail,
    password: rawPassword,
  });

  const existing = await findUserByEmail(email);
  if (existing) {
    throw new ConflictError("An account with this email already exists", "USER_EXISTS");
  }

  const newUser = await createUser(name, email, password);
  const token = signToken({ id: newUser._id });
  return { token, user: newUser };
};

export const loginUser = async (rawEmail, rawPassword) => {
  const { email, password } = validateLoginInput({
    email: rawEmail,
    password: rawPassword,
  });

  const user = await findUserByEmailWithPassword(email);
  if (!user) {
    throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
  }

  const token = signToken({ id: user._id });
  return { token, user };
};
