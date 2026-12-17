import { nanoid } from "nanoid";
import jsonwebtoken from "jsonwebtoken";
import { getConfig, getJwtSecret } from "../config/config.js";

export const generateNanoId = (length = 7) => {
  return nanoid(length);
};

export const signToken = (payload) => {
  const { jwtExpiresIn } = getConfig();
  return jsonwebtoken.sign(payload, getJwtSecret(), { expiresIn: jwtExpiresIn });
};

export const verifyToken = (token) => {
  const decoded = jsonwebtoken.verify(token, getJwtSecret());
  return decoded.id;
};

export const formatShortUrlOutput = (shortCode) => {
  const { appUrl } = getConfig();
  return `${appUrl}/${shortCode}`;
};
