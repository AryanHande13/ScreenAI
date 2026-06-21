import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { LocalUser } from './LocalDB.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const MongooseUser = mongoose.model('User', userSchema);

// Dynamically select DB Engine
const useLocalDb = 
  !process.env.MONGO_URI || 
  process.env.MONGO_URI.includes('cluster.mongodb.net') || 
  process.env.MONGO_URI === 'local';

const User = useLocalDb ? LocalUser : MongooseUser;
export default User;
