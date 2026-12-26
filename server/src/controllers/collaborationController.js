
import { WorkspaceMessage } from '../models/WorkspaceMessage.js';
import { User } from '../models/User.js';
import { requireText } from '../utils/validation.js';
import { createNotifications } from '../services/notificationService.js';
import cloudinary from '../config/cloudinary.js';

const mentionPattern = /@([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;

function extractMentionEmails(body) {
  return [...new Set(
    [...String(body).matchAll(mentionPattern)]
      .map(match => match[1].toLowerCase())
  )];
}

function uploadImage(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'taskflow/chat-attachments',
        resource_type: 'image',
        transformation: [
          { width: 1600, height: 1600, crop: 'limit' },
          { quality: 'auto' },
          { fetch_format: 'auto' }
        ]
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(file.buffer);
  });
}

async function deleteUploadedImages(images) {
  await Promise.allSettled(
    images.map(image =>
      cloudinary.uploader.destroy(image.publicId)
    )
  );
}

export async function listMessages(req, res) {
  const messages = await WorkspaceMessage.find({
    workspace: req.workspace._id
  })
    .populate('author', 'name email')
    .populate('mentions', 'name email')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({
    messages: messages.reverse()
  });
}

export async function createMessage(req, res) {
  const body = String(req.body?.body || '').trim();
  const files = req.files || [];

  if (body.length > 5000) {
    return res.status(400).json({
      message: 'Message cannot exceed 5000 characters.'
    });
  }

  if (!body && files.length === 0) {
    return res.status(400).json({
      message: 'Write a message or attach at least one image.'
    });
  }

  if (files.length > 5) {
    return res.status(400).json({
      message: 'You can attach a maximum of 5 images per message.'
    });
  }

  if (
    files.length &&
    (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    )
  ) {
    return res.status(500).json({
      message: 'Image storage is not configured on the server.'
    });
  }

  const uploadedImages = [];
  let messageSaved = false;

  try {
    for (const file of files) {
      const result = await uploadImage(file);

      uploadedImages.push({
        url: result.secure_url,
        publicId: result.public_id,
        name: file.originalname,
        mimeType: file.mimetype,
        size: file.size
      });
    }

    const emails = extractMentionEmails(body);

    const memberIds = req.workspace.members.map(
      member => member.user
    );

    const mentionedUsers = emails.length
      ? await User.find({
          email: { $in: emails },
          _id: { $in: memberIds }
        }).select('_id name email')
      : [];

    const message = await WorkspaceMessage.create({
      workspace: req.workspace._id,
      author: req.user._id,
      body,
      attachments: uploadedImages,
      mentions: mentionedUsers.map(user => user._id)
    });

    // From this point, the message and its attachments belong together.
    messageSaved = true;

    const recipients = mentionedUsers.filter(
      user => String(user._id) !== String(req.user._id)
    );

    if (recipients.length) {
      try {
        await createNotifications({
          userIds: recipients.map(user => user._id),
          workspaceId: req.workspace._id,
          message: `${req.user.name || 'A teammate'} mentioned you in workspace chat.`,
          link: '/collaboration',
          excludeUserIds: [req.user._id]
        });
      } catch (notificationError) {
        console.error(
          'Chat notification failed:',
          notificationError.message
        );
      }
    }

    const populatedMessage = await WorkspaceMessage.findOne({
      _id: message._id,
      workspace: req.workspace._id
    })
      .populate('author', 'name email')
      .populate('mentions', 'name email');

    return res.status(201).json({
      message: populatedMessage || message
    });
  } catch (error) {
    // Never delete images after the message has been saved.
    if (!messageSaved) {
      await deleteUploadedImages(uploadedImages);
    }

    console.error(
      'Workspace message creation failed:',
      error.message
    );

    return res.status(500).json({
      message: messageSaved
        ? 'Your message was saved, but could not be fully loaded. Refresh the conversation.'
        : 'Could not send your message. Please try again.'
    });
  }
}
