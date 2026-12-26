
import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  publicId: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true,
    maxlength: 255
  },
  mimeType: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true,
    min: 1
  }
}, { _id: true });

const workspaceMessageSchema = new mongoose.Schema({
  workspace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true,
    index: true
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  body: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: ''
  },
  attachments: {
    type: [attachmentSchema],
    default: []
  },
  mentions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }]
}, { timestamps: true });

workspaceMessageSchema.index({ workspace: 1, createdAt: -1 });

export const WorkspaceMessage = mongoose.model(
  'WorkspaceMessage',
  workspaceMessageSchema
);
