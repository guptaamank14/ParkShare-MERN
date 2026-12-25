import bcrypt from "bcryptjs";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

const publicUser = (user) => ({
  id: String(user._id ?? user.id),
  name: user.name,
  email: user.email,
  role: user.role,
});

export const register = async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "user",
    });

    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "Email is already registered." });
    }
    return res.status(500).json({ message: "Unable to register user." });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const userQuery = User.findOne({ email: email.trim().toLowerCase() });
    const user = await userQuery.select("+passwordHash");
    const validPassword =
      user && (await bcrypt.compare(password, user.passwordHash));

    if (!validPassword) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = generateToken(user);
    return res.status(200).json({ user: publicUser(user), token });
  } catch {
    return res.status(500).json({ message: "Unable to log in." });
  }
};

export const getMe = (req, res) =>
  res.status(200).json({ user: publicUser(req.user) });
