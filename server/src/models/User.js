
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  passwordResetTokenHash: {
    type: String,
    default: null,
    select: false
  },
  passwordResetExpires: {
    type: Date,
    default: null,
    select: false
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
    isDeactivated: {
    type: Boolean,
    default: false
  },
  deactivatedAt: {
    type: Date,
    default: null
  },
  avatarColor: {
    type: String,
    default: '#5b6ee1'
  },
  avatarUrl: {
    type: String,
    default: '',
    trim: true,
    maxlength: 1000
  },
  title: {
    type: String,
    default: 'Workspace member',
    trim: true,
    maxlength: 100
  },
  bio: {
    type: String,
    default: '',
    trim: true,
    maxlength: 500
  },
  location: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120
  },
  website: {
    type: String,
    default: '',
    trim: true,
    maxlength: 250
  }
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
